#!/usr/bin/env python3
"""
Bundle Python runtime and dependencies for Electron app distribution.

This script creates a standalone Python distribution using the official
Windows Embeddable Package, ensuring a "just works" experience without
requiring system Python.
"""

import os
import sys
import shutil
import subprocess
import platform
import urllib.request
import zipfile
from pathlib import Path

# Configuration
PYTHON_VERSION = "3.11.9"
PYTHON_EMBED_URL = f"https://www.python.org/ftp/python/{PYTHON_VERSION}/python-{PYTHON_VERSION}-embed-amd64.zip"
GET_PIP_URL = "https://bootstrap.pypa.io/get-pip.py"

# Colors for terminal output
class Colors:
    GREEN = '\033[92m'
    YELLOW = '\033[93m'
    RED = '\033[91m'
    CYAN = '\033[96m'
    BOLD = '\033[1m'
    END = '\033[0m'

def print_step(step, total, message):
    print(f"{Colors.CYAN}[{step}/{total}]{Colors.END} {message}")

def print_success(message):
    print(f"{Colors.GREEN}[OK] {message}{Colors.END}")

def print_error(message):
    print(f"{Colors.RED}[ERROR] {message}{Colors.END}")

def print_warning(message):
    print(f"{Colors.YELLOW}[WARN] {message}{Colors.END}")

def download_file(url, target_path):
    """Download a file with progress indicator."""
    print(f"  Downloading {url}...")
    try:
        with urllib.request.urlopen(url) as response, open(target_path, 'wb') as out_file:
            shutil.copyfileobj(response, out_file)
        return True
    except Exception as e:
        print_error(f"Download failed: {e}")
        return False

def setup_windows_runtime(output_dir):
    """Set up the embeddable Python runtime for Windows."""
    
    # 1. Download Embeddable Zip
    zip_path = output_dir.parent / "python-embed.zip"
    if not download_file(PYTHON_EMBED_URL, zip_path):
        return False

    # 2. Extract
    print("  Extracting Python runtime...")
    with zipfile.ZipFile(zip_path, 'r') as zip_ref:
        zip_ref.extractall(output_dir)
    
    # Clean up zip
    zip_path.unlink()

    # 3. Enable 'site' package (import site)
    # The _pth file defaults to `import site` being commented out.
    # We need to uncomment it to allow pip and other packages to work.
    pth_files = list(output_dir.glob("python*._pth"))
    if not pth_files:
        print_error("Could not find ._pth file to configure python path.")
        return False
    
    pth_file = pth_files[0]
    content = pth_file.read_text()
    # Uncomment 'import site'
    content = content.replace("#import site", "import site")
    # Add current directory to path just in case
    if "import site" not in content:
         content += "\nimport site\n"
         
    pth_file.write_text(content)
    print_success("Configured python path backend")

    return True

def install_pip_and_deps(python_exe, output_dir):
    """Install pip and project dependencies."""
    
    # 1. Download get-pip.py
    get_pip_path = output_dir / "get-pip.py"
    if not download_file(GET_PIP_URL, get_pip_path):
        return False

    # 2. Install pip
    print("  Installing pip...")
    try:
        subprocess.run([str(python_exe), str(get_pip_path)], check=True, capture_output=True)
    except subprocess.CalledProcessError as e:
        print_error(f"Failed to install pip: {e.stderr.decode()}")
        return False
        
    cleanup_file(get_pip_path)

    # 3. Install requirements
    requirements_file = Path(__file__).parent.parent / "requirements.txt"
    pip_exe = output_dir / "Scripts" / "pip.exe"
    
    # If Scripts/pip.exe doesn't exist (can happen with embed), try python -m pip
    pip_cmd = [str(pip_exe)] if pip_exe.exists() else [str(python_exe), "-m", "pip"]

    print("  Installing dependencies from requirements.txt...")
    if requirements_file.exists():
        try:
             subprocess.run(pip_cmd + ["install", "--no-warn-script-location", "-r", str(requirements_file)], check=True)
        except subprocess.CalledProcessError as e:
             print_error(f"Failed to install requirements: {e}")
             return False
    else:
        print_warning("requirements.txt not found. Installing core deps.")
        core_deps = ["fastapi", "uvicorn[standard]", "PyGithub", "python-dotenv", "google-generativeai", "anthropic", "keyring"]
        subprocess.run(pip_cmd + ["install", "--no-warn-script-location"] + core_deps, check=True)

    print_success("Dependencies installed")
    return True

def cleanup_file(path):
    if path.exists():
        path.unlink()

def clean_runtime(output_dir):
    """Remove unnecessary files to save space."""
    print("  Cleaning up unused files...")
    
    patterns = [
        "*.pyc",
        "__pycache__",
        "doc",
        "tcl", 
        "tk",
        "idlelib", 
        "test",
        "distutils"
    ]
    
    # Simple size tracking
    initial_size = sum(f.stat().st_size for f in output_dir.rglob('*') if f.is_file())
    
    # Prune common bloat in site-packages if strictly minimizing
    # For now, we stick to standard cleanup
    for pattern in patterns:
        for p in output_dir.rglob(pattern):
             if p.is_dir():
                 shutil.rmtree(p, ignore_errors=True)
             elif p.is_file():
                 p.unlink()

    final_size = sum(f.stat().st_size for f in output_dir.rglob('*') if f.is_file())
    saved_mb = (initial_size - final_size) / (1024 * 1024)
    print_success(f"Reduced size by {saved_mb:.2f} MB")


def main():
    print(f"{Colors.CYAN}Starting Python Runtime Bundler...{Colors.END}")
    
    output_dir = Path(__file__).parent.parent / "python-runtime"
    
    # Clean previous build
    if output_dir.exists():
        shutil.rmtree(output_dir)
    output_dir.mkdir(exist_ok=True)

    # Platform checks
    if platform.system().lower() != 'windows':
        print_warning("This script currently optimizes for Windows Embeddable Python.")
        print("For macOS/Linux, it's recommended to use the standard system python or a venv copy.")
        # Fallback or exit? For now, let's warn but proceed with legacy method if needed,
        # but the request was specifically for the Windows Embeddable package.
        # We will exit for non-windows to avoid confusion, or implement the legacy copy as an 'else'.
        print_error("Aborting: Host is not Windows. Please run on Windows to bundle the Windows runtime.")
        sys.exit(1)

    # Step 1: Download & Extract Runtime
    print_step(1, 4, f"Setting up Python {PYTHON_VERSION} Embeddable Runtime...")
    if not setup_windows_runtime(output_dir):
        sys.exit(1)

    python_exe = output_dir / "python.exe"

    # Step 2: Install Pip & Dependencies
    print_step(2, 4, "Installing dependencies...")
    if not install_pip_and_deps(python_exe, output_dir):
        sys.exit(1)

    # Step 3: Cleanup
    print_step(3, 4, "Optimizing size...")
    clean_runtime(output_dir)

    # Step 4: Final checks
    print_step(4, 4, "Verifying build...")
    if (output_dir / "python.exe").exists():
        total_size = sum(f.stat().st_size for f in output_dir.rglob('*') if f.is_file()) / (1024*1024)
        print_success(f"Bundle complete! Size: {total_size:.2f} MB")
        print(f"Location: {output_dir}")
    else:
        print_error("Build failed: python.exe not found")
        sys.exit(1)

if __name__ == "__main__":
    main()

"""
Core configuration and secrets management for JD Automation System.

Handles loading environment variables and secure credential storage.
"""

import json
from pathlib import Path
from typing import Optional, Dict, Any
from dotenv import load_dotenv
import keyring
from loguru import logger
import os

# Load environment variables
load_dotenv()

class Config:
    """Central configuration management."""
    
    def __init__(self):
        self.base_dir = Path(__file__).parent.parent
        self.data_dir = self.base_dir / "data"
        self.logs_dir = self.base_dir / "logs"
        self.project_storage = Path(os.getenv("PROJECT_STORAGE_PATH", "./projects"))
        
        # User Config Path (Persistent across updates)
        self.user_config_dir = Path.home() / ".jd-automation"
        self.user_config_file = self.user_config_dir / "config.json"
        
        # Create directories
        self.data_dir.mkdir(exist_ok=True)
        self.logs_dir.mkdir(exist_ok=True)
        self.project_storage.mkdir(exist_ok=True)
        self.user_config_dir.mkdir(exist_ok=True)
        
        # Load user config
        self.user_settings = self._load_user_config()
        
        # API Keys (Priority: Keyring > Env)
        self.gemini_api_key = self._get_secret("GEMINI_API_KEY")
        self.github_token = self._get_secret("GITHUB_TOKEN")
        self.anthropic_api_key = self._get_secret("ANTHROPIC_API_KEY")
        
        # Preferences (Priority: User Config > Env)
        self.github_username = self.user_settings.get("github_username") or os.getenv("GITHUB_USERNAME", "")
        self.default_repo_visibility = self.user_settings.get("default_repo_visibility") or os.getenv("DEFAULT_REPO_VISIBILITY", "private")
        
        # LinkedIn
        self.enable_linkedin = str(self.user_settings.get("enable_linkedin", os.getenv("ENABLE_LINKEDIN_INTEGRATION", "false"))).lower() == "true"
        self.linkedin_client_id = self.user_settings.get("linkedin_client_id") or os.getenv("LINKEDIN_CLIENT_ID", "")
        self.linkedin_client_secret = self._get_secret("LINKEDIN_CLIENT_SECRET") if self.enable_linkedin else ""
        self.linkedin_access_token = self._get_secret("LINKEDIN_ACCESS_TOKEN") if self.enable_linkedin else ""
        
        # System Settings
        self.log_level = os.getenv("LOG_LEVEL", "INFO")
        self.claude_code_path = os.getenv("CLAUDE_CODE_PATH", "claude")
        self.code_execution_timeout = int(os.getenv("CODE_EXECUTION_TIMEOUT", "600"))
        
    def _load_user_config(self) -> Dict[str, Any]:
        """Load user settings from JSON file."""
        if self.user_config_file.exists():
            try:
                return json.loads(self.user_config_file.read_text())
            except Exception as e:
                logger.error(f"Failed to load config file: {e}")
        return {}

    def save_preference(self, key: str, value: Any):
        """Save a non-sensitive preference to file."""
        self.user_settings[key] = value
        try:
            self.user_config_file.write_text(json.dumps(self.user_settings, indent=2))
            # Update instance variable if applicable
            if hasattr(self, key):
                setattr(self, key, value)
        except Exception as e:
            logger.error(f"Failed to save preference {key}: {e}")

    def _get_secret(self, key: str) -> str:
        """Get secret from keyring or environment variable."""
        try:
            # Try keyring first
            secret = keyring.get_password("jd_automation", key)
            if secret:
                return secret
        except Exception as e:
            logger.debug(f"Keyring not available for {key}: {e}")
        
        # Fallback to environment variable
        return os.getenv(key, "")
    
    def set_secret(self, key: str, value: str):
        """Store secret in keyring."""
        try:
            keyring.set_password("jd_automation", key, value)
            logger.info(f"Stored {key} in keyring")
        except Exception as e:
            logger.warning(f"Could not store {key} in keyring: {e}")
    
    def validate(self) -> tuple[bool, list[str]]:
        """Validate that required configuration is present."""
        errors = []
        
        if not self.gemini_api_key:
            errors.append("GEMINI_API_KEY is required")
        
        if not self.github_token:
            errors.append("GITHUB_TOKEN is required")
            
        if not self.github_username:
            errors.append("GITHUB_USERNAME is required")
        
        if not self.anthropic_api_key:
            errors.append("ANTHROPIC_API_KEY is required")
        
        return len(errors) == 0, errors

# Global config instance
config = Config()

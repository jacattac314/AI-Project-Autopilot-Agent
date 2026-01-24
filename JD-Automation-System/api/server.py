"""
FastAPI server for JD Automation frontend.

Exposes GitHub, Gemini, and other services to the web UI.
"""

import os
import sys
import base64
from pathlib import Path
from datetime import datetime

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional, List
import uvicorn

from github import Github, GithubException

# Optional: Gemini import
try:
    import google.generativeai as genai
    GEMINI_AVAILABLE = True
except ImportError:
    GEMINI_AVAILABLE = False

app = FastAPI(title="JD Automation API", version="1.0.0")

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve static UI files
UI_DIR = Path(__file__).parent.parent / "ui"
if UI_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(UI_DIR)), name="static")


# ============ Request/Response Models ============

# ============ Request/Response Models ============

class SetupRequest(BaseModel):
    gemini_key: Optional[str] = None
    github_token: Optional[str] = None
    anthropic_key: Optional[str] = None
    github_username: Optional[str] = None
    default_visibility: Optional[str] = "private"

class SetupResponse(BaseModel):
    success: bool
    valid_keys: List[str]
    message: Optional[str] = None

class CreateRepoRequest(BaseModel):
    token: str
    name: str # ... rest of model

class CreateRepoResponse(BaseModel):
    success: bool
    name: str
    url: str
    clone_url: str
    full_name: str
    message: Optional[str] = None


class ValidateTokenRequest(BaseModel):
    token: str


class ValidateTokenResponse(BaseModel):
    valid: bool
    username: Optional[str] = None
    message: Optional[str] = None


class GenerateSpecRequest(BaseModel):
    gemini_key: str
    job_description: str
    project_title: str
    project_description: str
    skills: List[str]


class GenerateSpecResponse(BaseModel):
    success: bool
    specification: Optional[str] = None
    message: Optional[str] = None


class PushFilesRequest(BaseModel):
    token: str
    repo_full_name: str
    files: dict  # {"path": "content", ...}
    commit_message: str = "Initial commit from JD Automation"


class AnalyzeJDRequest(BaseModel):
    gemini_key: Optional[str] = None
    job_description: str



class AnalyzeJDResponse(BaseModel):
    skills: List[str]
    experience_level: str
    suggested_projects: Optional[List[dict]] = []
    
    class Config:
        json_schema_extra = {
            "example": {
                "skills": ["Python", "React"],
                "experience_level": "mid",
                "suggested_projects": [
                    {"title": "Project1", "description": "Desc", "technical_stack": "Tech"}
                ]
            }

        }

class ScaffoldProjectRequest(BaseModel):
    gemini_key: str
    project_title: str
    technical_stack: str
    specification: str  # The generated DESIGN.md to base the scaffold on

class ScaffoldProjectResponse(BaseModel):
    success: bool
    files: Optional[dict] = None  # path -> content
    message: Optional[str] = None



# ============ Endpoints ============

@app.post("/api/setup/validate-keys", response_model=SetupResponse)
async def validate_keys(request: SetupRequest):
    """Validate provided API keys."""
    valid_keys = []
    messages = []
    
    # Validate GitHub
    if request.github_token:
        try:
            g = Github(request.github_token)
            g.get_user().login
            valid_keys.append("github_token")
        except Exception as e:
            messages.append(f"GitHub: {e}")

    # Validate Gemini
    if request.gemini_key and GEMINI_AVAILABLE:
        try:
            genai.configure(api_key=request.gemini_key)
            model = genai.GenerativeModel('gemini-2.0-flash')
            model.generate_content("Hello")
            valid_keys.append("gemini_api_key")
        except Exception as e:
            messages.append(f"Gemini: {e}")

    # Validate Anthropic (Placeholder check)
    if request.anthropic_key:
         valid_keys.append("anthropic_api_key")

    return SetupResponse(
        success=len(messages) == 0, 
        valid_keys=valid_keys,
        message="; ".join(messages) if messages else "All keys valid"
    )

@app.post("/api/setup/save-config")
async def save_config(request: SetupRequest):
    """Save configuration to persistent storage."""
    from core.config import config
    
    if request.gemini_key:
        config.set_secret("GEMINI_API_KEY", request.gemini_key)
    
    if request.github_token:
        config.set_secret("GITHUB_TOKEN", request.github_token)
        
    if request.anthropic_key:
        config.set_secret("ANTHROPIC_API_KEY", request.anthropic_key)
        
    if request.github_username:
        config.save_preference("github_username", request.github_username)
        
    if request.default_visibility:
        config.save_preference("default_repo_visibility", request.default_visibility)
        
    return {"success": True}


@app.get("/")
async def root():
    """Serve the UI."""
    index_path = UI_DIR / "index.html"
    if index_path.exists():
        return FileResponse(index_path)
    return {"message": "JD Automation API", "docs": "/docs"}


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "ok",
        "gemini_available": GEMINI_AVAILABLE,
        "timestamp": datetime.now().isoformat()
    }


@app.post("/api/validate-token", response_model=ValidateTokenResponse)
async def validate_token(request: ValidateTokenRequest):
    """Validate GitHub token and return username."""
    try:
        client = Github(request.token)
        user = client.get_user()
        username = user.login
        return ValidateTokenResponse(valid=True, username=username)
    except GithubException as e:
        return ValidateTokenResponse(valid=False, message=str(e))
    except Exception as e:
        return ValidateTokenResponse(valid=False, message=str(e))


@app.post("/api/create-repo", response_model=CreateRepoResponse)
async def create_repo(request: CreateRepoRequest):
    """Create a new GitHub repository."""
    try:
        client = Github(request.token)
        user = client.get_user()

        # Sanitize repo name
        repo_name = sanitize_repo_name(request.name)

        # Check if repo exists and append number if needed
        base_name = repo_name
        counter = 1
        while repo_exists(user, repo_name):
            repo_name = f"{base_name}-{counter}"
            counter += 1

        # Create the repository
        repo = user.create_repo(
            name=repo_name,
            description=request.description or "",
            private=request.private,
            auto_init=True  # Initialize with README
        )

        return CreateRepoResponse(
            success=True,
            name=repo_name,
            url=repo.html_url,
            clone_url=repo.clone_url,
            full_name=repo.full_name
        )

    except GithubException as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/push-files")
async def push_files(request: PushFilesRequest):
    """Push files to an existing GitHub repository."""
    try:
        client = Github(request.token)
        repo = client.get_repo(request.repo_full_name)

        results = []
        for file_path, content in request.files.items():
            try:
                # Check if file exists
                try:
                    existing = repo.get_contents(file_path)
                    repo.update_file(
                        path=file_path,
                        message=request.commit_message,
                        content=content,
                        sha=existing.sha
                    )
                    results.append({"path": file_path, "action": "updated"})
                except:
                    repo.create_file(
                        path=file_path,
                        message=request.commit_message,
                        content=content
                    )
                    results.append({"path": file_path, "action": "created"})
            except Exception as e:
                results.append({"path": file_path, "action": "error", "error": str(e)})

        return {"success": True, "files": results}

    except GithubException as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/generate-spec", response_model=GenerateSpecResponse)
async def generate_specification(request: GenerateSpecRequest):
    """Generate project specification using Gemini AI."""
    if not GEMINI_AVAILABLE:
        return GenerateSpecResponse(
            success=False,
            message="Gemini library not installed. Run: pip install google-generativeai"
        )

    try:
        genai.configure(api_key=request.gemini_key)
        model = genai.GenerativeModel('gemini-2.0-flash')

        prompt = build_specification_prompt(
            request.job_description,
            request.project_title,
            request.project_description,
            request.skills
        )

        response = model.generate_content(prompt)
        specification = response.text

        return GenerateSpecResponse(success=True, specification=specification)

    except Exception as e:
        return GenerateSpecResponse(success=False, message=str(e))


@app.post("/api/analyze-jd", response_model=AnalyzeJDResponse)
async def analyze_job_description(request: AnalyzeJDRequest):
    """Analyze job description and extract skills."""
    jd = request.job_description.lower()

    # Tech keywords
    TECH_KEYWORDS = [
        "python", "javascript", "java", "c++", "c#", "go", "rust", "ruby", "php",
        "react", "angular", "vue", "node.js", "express", "django", "flask", "fastapi",
        "aws", "azure", "gcp", "docker", "kubernetes", "terraform",
        "sql", "postgresql", "mysql", "mongodb", "redis",
        "git", "ci/cd", "jenkins", "github actions",
        "machine learning", "deep learning", "ai", "nlp", "computer vision",
        "rest", "graphql", "microservices", "api",
        "agile", "scrum", "tdd", "unit testing", "typescript"
    ]

    skills = []
    for keyword in TECH_KEYWORDS:
        if keyword in jd:
            skills.append(proper_case(keyword))

    skills = sorted(list(set(skills)))

    skills = sorted(list(set(skills)))

    # Determine experience level
    if any(term in jd for term in ["senior", "lead", "principal", "staff"]):
        experience_level = "senior"
    elif any(term in jd for term in ["mid-level", "intermediate", "3-5 years"]):
        experience_level = "mid"
    elif any(term in jd for term in ["junior", "entry", "0-2 years"]):
        experience_level = "junior"
    else:
        experience_level = "mid"

    # Suggest projects (AI or Static)
    if GEMINI_AVAILABLE and request.gemini_key:
        try:
            suggested_projects = await suggest_projects_ai(request.gemini_key, jd, skills)
            print(f"[DEBUG] AI suggestions returned: {len(suggested_projects)} projects")
        except Exception as e:
            print(f"AI Suggestion failed: {e}")
            suggested_projects = suggest_projects_static(skills)
            print(f"[DEBUG] Static fallback returned: {len(suggested_projects)} projects")
    else:
        suggested_projects = suggest_projects_static(skills)
        print(f"[DEBUG] Using static suggestions (no Gemini key): {len(suggested_projects)} projects")
        print(f"[DEBUG] Projects: {suggested_projects}")

    return AnalyzeJDResponse(
        skills=skills,
        experience_level=experience_level,
        suggested_projects=suggested_projects
    )



@app.post("/api/scaffold-project", response_model=ScaffoldProjectResponse)
async def scaffold_project_endpoint(request: ScaffoldProjectRequest):
    """Generate starter files for the project."""
    if not GEMINI_AVAILABLE:
        return ScaffoldProjectResponse(
            success=False, 
            message="Gemini library not available."
        )

    try:
        genai.configure(api_key=request.gemini_key)
        model = genai.GenerativeModel('gemini-2.0-flash')
        
        prompt = f"""You are a senior DevOps engineer. Generate the initial file structure for this project.

Project: {request.project_title}
Stack: {request.technical_stack}

Specification Summary:
{request.specification[:2000]}

Return a JSON object where keys are file paths (e.g., "README.md", "src/main.py", "requirements.txt") and values are the file contents.
Create ONLY these 5 essential files:
1. README.md (Comprehensive, using the spec)
2. A dependency file (requirements.txt or package.json)
3. A main entry point file (app.py, index.js, or similar)
4. A configuration example (.env.example)
5. A .gitignore file

Make the code functional but minimal (Hello World / Skeleton level).
Return ONLY the JSON. No markdown blocks.
"""
        
        response = model.generate_content(prompt)
        text = response.text.strip()
        if text.startswith('```json'):
            text = text.replace('```json', '').replace('```', '')
        if text.startswith('```'): # Handle plain markdown block
            text = text.replace('```', '')
            
        import json
        files = json.loads(text)
        
        return ScaffoldProjectResponse(success=True, files=files)

    except Exception as e:
        print(f"Scaffold failed: {e}")
        return ScaffoldProjectResponse(success=False, message=str(e))


# ============ Helper Functions ============

def sanitize_repo_name(name: str) -> str:
    """Sanitize project name to valid GitHub repo name."""
    import re
    name = name.lower()
    name = re.sub(r'[^a-z0-9-]', '-', name)
    name = re.sub(r'-+', '-', name)
    name = name.strip('-')
    name = name[:100]
    return name or "generated-project"


def repo_exists(user, repo_name: str) -> bool:
    """Check if repository already exists."""
    try:
        user.get_repo(repo_name)
        return True
    except GithubException:
        return False


def proper_case(keyword: str) -> str:
    """Convert keyword to proper case."""
    casing = {
        "javascript": "JavaScript", "typescript": "TypeScript",
        "node.js": "Node.js", "postgresql": "PostgreSQL",
        "mysql": "MySQL", "mongodb": "MongoDB", "graphql": "GraphQL",
        "ci/cd": "CI/CD", "aws": "AWS", "gcp": "GCP",
        "api": "API", "nlp": "NLP", "ai": "AI", "tdd": "TDD"
    }
    return casing.get(keyword.lower(), keyword.title())


async def suggest_projects_ai(api_key: str, jd: str, skills: List[str]) -> List[dict]:
    """Generate 3 project ideas using Gemini."""
    import json
    genai.configure(api_key=api_key)
    model = genai.GenerativeModel('gemini-2.0-flash')
    
    prompt = f"""You are a tech career coach. Based on this job description and skills, suggest 3 impressive portfolio projects that would help a candidate get this job.
    
    Job Description Snippet:
    {jd[:1000]}...
    
    Skills: {', '.join(skills)}
    
    Return ONLY a JSON array with 3 objects. Each object must have:
    - "title": string (Catchy project name)
    - "description": string (1-2 sentences explaining what it is)
    - "technical_stack": string (Key technologies used)
    
    JSON Output:"""
    
    try:
        response = model.generate_content(prompt)
        text = response.text.strip()
        if text.startswith('```json'):
            text = text.replace('```json', '').replace('```', '')
        return json.loads(text)
    except Exception:
        return suggest_projects_static(skills)

def suggest_projects_static(skills: List[str]) -> List[dict]:
    """Suggest projects based on skills (Fallback)."""
    skills_lower = [s.lower() for s in skills]

    ml_count = sum(1 for s in skills_lower if s in ["python", "machine learning", "deep learning", "ai", "nlp"])
    cloud_count = sum(1 for s in skills_lower if s in ["aws", "azure", "gcp", "docker", "kubernetes"])
    
    defaults = [
        {"title": "Real-time Collaboration Platform", "description": "Full-stack web app with real-time features", "technical_stack": "React, Node.js, Socket.io"},
        {"title": "E-Commerce Microservices", "description": "Scalable backend with inventory and auth services", "technical_stack": "Python, Docker, K8s"},
        {"title": "Task Management System", "description": "Feature-rich project management tool", "technical_stack": "Vue, Firebase"}
    ]

    if ml_count >= 2:
        return [
            {"title": "Predictive Analytics Dashboard", "description": "ML-powered analytics platform for business insights", "technical_stack": "Python, Scikit-Learn, Streamlit"},
            {"title": "NLP Document Summarizer", "description": "AI tool to summarize long documents automatically", "technical_stack": "Python, HuggingFace, FastAPI"},
            {"title": "Customer Churn Predictor", "description": "Model to identify at-risk customers", "technical_stack": "XGBoost, Pandas, Flask"}
        ]
    elif cloud_count >= 2:
         return [
            {"title": "Multi-Cloud Infrastructure Manager", "description": "IaC solution for managing cloud resources", "technical_stack": "Terraform, AWS, Go"},
            {"title": "Serverless Image Processor", "description": "Event-driven pipeline for image manipulation", "technical_stack": "AWS Lambda, S3, Node.js"},
            {"title": "Kubernetes Cluster Monitor", "description": "Dashboard for visualizing cluster health", "technical_stack": "Prometheus, Grafana, React"}
        ]
    
    return defaults


def build_specification_prompt(jd: str, title: str, description: str, skills: List[str]) -> str:
    """Build prompt for Gemini specification generation."""
    return f"""You are a senior technical architect. Create a comprehensive application specification.

**Job Description:**
{jd[:1500]}

**Project:**
Title: {title}
Description: {description}

**Skills to Demonstrate:**
{', '.join(skills[:10])}

**Create a detailed specification including:**

1. **Project Purpose Summary** - A clear, high-level summary of what this application is and why it exists. Put this at the very top.

2. **Executive Summary** - Project overview and objectives

2. **System Architecture** - Component diagram (describe textually), data flow

3. **Technical Stack** - Frontend, backend, database, deployment

4. **Core Features** - 5-8 features with user stories

5. **API Design** - Key endpoints and data models

6. **Implementation Plan**
   - Phase 1: Foundation (setup, structure)
   - Phase 2: Core Features
   - Phase 3: Testing & Deployment

7. **Security Considerations** - Auth, data protection

8. **Testing Strategy** - Unit, integration, E2E

Format as well-structured Markdown. Be specific and technical."""


if __name__ == "__main__":
    print("Starting JD Automation API Server...")
    print("API Docs: http://127.0.0.1:8000/docs")
    print("UI: http://127.0.0.1:8000/")
    uvicorn.run(app, host="127.0.0.1", port=8000)

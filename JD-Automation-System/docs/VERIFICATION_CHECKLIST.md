# End-to-End Verification Checklist

## Multi-Option Project Selection & Design Document Workflow

This checklist verifies the complete workflow for the JD Automation System.

---

## Pre-Requisites

- [ ] **API Server Running** - Start with `python api/server.py` or `python start.py`
- [ ] **Gemini API Key** - Valid key configured in Settings
- [ ] **GitHub Token** - Valid token with `repo` scope configured
- [ ] **GitHub Username** - Set in Settings

---

## Automated Test Results

Run these commands to verify automated tests pass:

```bash
# Run all tests
python -m pytest tests/ -v

# Run API workflow tests only
python -m pytest tests/test_api_workflow.py -v

# Run module tests only
python -m pytest tests/test_modules.py -v
```

| Test Suite | Tests | Status |
|------------|-------|--------|
| `test_api_workflow.py` | 19 tests | PASS |
| `test_modules.py` | 5 tests | PASS |

---

## Manual Verification Steps

### Step 1: Start the System

- [ ] Open terminal in `JD-Automation-System` directory
- [ ] Run `python api/server.py`
- [ ] Verify message: "Starting JD Automation API Server..."
- [ ] Verify health check: `curl http://127.0.0.1:8000/health`
- [ ] Open browser to `http://127.0.0.1:8000/`

### Step 2: Initial Setup (First Run Only)

- [ ] Onboarding wizard appears if keys not configured
- [ ] Enter Gemini API Key
- [ ] Enter GitHub Token
- [ ] Enter GitHub Username
- [ ] Click "Next" through wizard
- [ ] Wizard validates keys successfully
- [ ] "You're All Set!" message appears

### Step 3: Navigate to New Run

- [ ] Click "New Run" in sidebar
- [ ] "New Automation Run" view loads
- [ ] Job Description textarea is visible
- [ ] "Start Automation" button is visible

### Step 4: Enter Job Description

- [ ] Click "Load Sample JD" button
- [ ] Sample JD populates textarea
- [ ] OR paste custom job description:

```
Senior Full-Stack Developer

Requirements:
- 5+ years Python experience
- React and Node.js expertise
- PostgreSQL and MongoDB
- AWS cloud services
- Docker and Kubernetes
```

### Step 5: Start Automation

- [ ] Click "Start Automation" button
- [ ] Progress section appears
- [ ] "Extracting Skills" step becomes active
- [ ] Step completes with "Found X skills"
- [ ] Progress bar updates to ~20%

### Step 6: Project Selection Modal

- [ ] **CRITICAL**: Modal appears with "Choose Your Project" header
- [ ] **CRITICAL**: Exactly 3 project options displayed
- [ ] Each project card shows:
  - [ ] Title
  - [ ] Description
  - [ ] Technical Stack
  - [ ] "Select This Project" button
- [ ] "Generating Project Idea" step shows "Waiting for selection..."
- [ ] "Cancel" button is visible

### Step 7: Select a Project

- [ ] Click "Select This Project" on one of the options
- [ ] Modal closes
- [ ] "Generating Project Idea" step shows "Selected: [Project Name]"
- [ ] Progress bar updates to ~40%

### Step 8: GitHub Repository Creation

- [ ] "Creating GitHub Repo" step becomes active
- [ ] Step completes with "Repository created: [name]"
- [ ] Progress bar updates to ~60%

### Step 9: Design Document Generation

- [ ] "Generating Specification" step becomes active
- [ ] Status shows "Generating design document..."
- [ ] Step completes with "Design document generated"
- [ ] **CRITICAL**: Toast appears: "File Pushed - DESIGN.md added to repository"
- [ ] Progress bar updates to ~80%

### Step 10: Remaining Steps

- [ ] "AI Implementation" step runs (simulated)
- [ ] "Publishing" step completes
- [ ] Progress bar reaches 100%
- [ ] Success toast: "Automation Complete!"

### Step 11: Verify Results

- [ ] Results section appears with:
  - [ ] Project name
  - [ ] Description
  - [ ] Skills list
  - [ ] Repository URL (clickable)
  - [ ] Duration
- [ ] "Start New Run" button appears

### Step 12: Verify GitHub Repository

- [ ] Click repository URL
- [ ] Repository exists on GitHub
- [ ] **CRITICAL**: `DESIGN.md` file exists in repo root
- [ ] Open `DESIGN.md` and verify:
  - [ ] "Project Purpose Summary" section at the top
  - [ ] Executive Summary section
  - [ ] System Architecture section
  - [ ] Technical Stack section
  - [ ] Core Features section
  - [ ] API Design section
  - [ ] Implementation Plan section
  - [ ] Security Considerations section
  - [ ] Testing Strategy section

---

## API Endpoint Verification

### Health Check
```bash
curl http://127.0.0.1:8000/health
```
Expected: `{"status": "ok", "gemini_available": true, "timestamp": "..."}`

### Analyze JD
```bash
curl -X POST http://127.0.0.1:8000/api/analyze-jd \
  -H "Content-Type: application/json" \
  -d '{"job_description": "Python developer with React and AWS experience"}'
```
Expected:
- `skills`: Array of extracted skills
- `experience_level`: "junior", "mid", or "senior"
- `suggested_projects`: Array of exactly 3 projects

### Validate Token
```bash
curl -X POST http://127.0.0.1:8000/api/validate-token \
  -H "Content-Type: application/json" \
  -d '{"token": "YOUR_GITHUB_TOKEN"}'
```
Expected: `{"valid": true, "username": "your-username"}`

---

## Edge Cases to Test

### Empty/Invalid Inputs
- [ ] Empty job description shows warning toast
- [ ] Missing GitHub token shows error message
- [ ] Invalid GitHub token detected and reported

### Fallback Behavior
- [ ] Without Gemini key: Static project suggestions used
- [ ] API server offline: Simulation mode works
- [ ] GitHub API error: Simulated repo URL generated

### Cancellation
- [ ] Click "Cancel" on project selection modal
- [ ] Run is cancelled gracefully
- [ ] Can start new run after cancellation

---

## Known Warnings (Non-Critical)

These warnings appear but don't affect functionality:

1. **Gemini Library Deprecation** - `google.generativeai` package deprecated
   - Impact: None currently, future migration to `google.genai` recommended

2. **Pydantic Config Deprecation** - Class-based config deprecated
   - Impact: None, will need update in Pydantic V3

3. **PyGithub Auth Deprecation** - `login_or_token` argument deprecated
   - Impact: None, recommended to use `auth=github.Auth.Token()`

---

## Verification Sign-Off

| Component | Verified By | Date | Status |
|-----------|-------------|------|--------|
| API Server Health | | | |
| Skill Extraction | | | |
| 3 Project Suggestions | | | |
| Project Selection Modal | | | |
| GitHub Repo Creation | | | |
| Spec Generation | | | |
| DESIGN.md Push | | | |
| End-to-End Flow | | | |

---

## Troubleshooting

### API Server Won't Start
- Check port 8000 is available
- Verify Python dependencies: `pip install -r requirements.txt`

### Gemini Not Available
- Verify API key is correct
- Check `gemini_available` in health response

### GitHub Token Invalid
- Ensure token has `repo` scope
- Token may have expired

### DESIGN.md Not Pushed
- Check `repoCreated` is true (real repo, not simulated)
- Verify token has write permissions

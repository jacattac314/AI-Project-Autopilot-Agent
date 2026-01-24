# 🚀 JD Automation System

> **Transform Job Descriptions into Fully Implemented GitHub Projects**

An intelligent, local-first automation system that analyzes job descriptions, suggests tailored portfolio projects, and automatically scaffolds complete starter code—all pushed directly to your GitHub.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Python](https://img.shields.io/badge/python-3.10+-green.svg)
![Node.js](https://img.shields.io/badge/node.js-16+-green.svg)

---

## ✨ Features

### 🎯 Smart JD Analysis
- Extracts technical skills and experience level from any job description
- Uses AI (Google Gemini) for intelligent parsing

### 🎨 Multi-Option Project Selection
- Generates **3 tailored project ideas** based on extracted skills
- User chooses the best fit from an interactive modal UI
- AI-powered suggestions or smart static fallback

### 📄 Design Document Generation
- Creates comprehensive technical specifications
- Includes architecture, API design, implementation phases
- **Project Purpose Summary** at the top for clarity

### 🛠️ AI Project Scaffolding (NEW!)
- Automatically generates 5 essential starter files:
  - `README.md` (detailed, spec-based)
  - `requirements.txt` / `package.json`
  - Main entry point (`app.py` / `index.js`)
  - `.env.example`
  - `.gitignore`
- All files pushed directly to your new GitHub repository

### 🔗 GitHub Integration
- One-click repository creation
- Automatic file pushing with proper commits
- Private repos by default for security

---

## 🖥️ Screenshots

| Dashboard | Project Selection | Results |
|-----------|-------------------|---------|
| ![Dashboard](Screenshot%202026-01-23%20114624.png) | ![Selection](Screenshot%202026-01-23%20114700.png) | ![Results](Screenshot%202026-01-23%20114735.png) |

---

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- Node.js 16+ (optional, for Electron app)
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/jacattac314/jd-automation-system.git
cd jd-automation-system

# Install Python dependencies
pip install -r requirements.txt

# Configure API keys
cp .env.example .env
# Edit .env with your keys
```

### Running the App

**Option 1: One-Click Start (Recommended)**
```bash
python start.py
```
This starts the backend API and opens the UI in your browser automatically.

**Option 2: Manual Start**
```bash
# Terminal 1: Start backend
python api/server.py

# Terminal 2: Open browser to
# http://127.0.0.1:8000
```

**Option 3: Desktop App (Electron)**
```bash
npm install
npm start
```

---

## 🔧 Configuration

Create a `.env` file with your API keys:

```env
# Required
GEMINI_API_KEY=your-gemini-api-key
GITHUB_TOKEN=your-github-personal-access-token

# Optional
ANTHROPIC_API_KEY=your-anthropic-key  # For future Claude integration
```

### Getting API Keys

| Service | Link | Purpose |
|---------|------|---------|
| Google Gemini | [aistudio.google.com](https://aistudio.google.com/) | AI analysis & generation |
| GitHub PAT | [github.com/settings/tokens](https://github.com/settings/tokens) | Repository creation |

---

## 📁 Project Structure

```
jd-automation-system/
├── api/                 # FastAPI backend
│   └── server.py        # Main API endpoints
├── ui/                  # Web frontend
│   ├── index.html       # Main UI
│   ├── app.js           # Frontend logic
│   └── styles.css       # Styling
├── core/                # Core configuration
│   └── config.py        # Settings & secrets
├── electron/            # Desktop app wrapper
├── modules/             # Service integrations
├── scripts/             # Build & utility scripts
├── tests/               # Test suite
└── docs/                # Additional documentation
```

---

## 🔌 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/analyze-jd` | POST | Analyze JD, return skills & 3 project options |
| `/api/generate-spec` | POST | Generate design document |
| `/api/scaffold-project` | POST | Generate starter code files |
| `/api/create-repo` | POST | Create GitHub repository |
| `/api/push-files` | POST | Push files to repository |
| `/health` | GET | Server health check |

Full API documentation available at: `http://127.0.0.1:8000/docs`

---

## 🧪 Testing

```bash
# Run verification script
python verify_workflow.py

# Run pytest suite
pytest tests/
```

---

## 🛣️ Roadmap

- [x] Multi-option project selection
- [x] AI-powered scaffolding
- [x] Design document generation
- [ ] Claude Code integration for full implementation
- [ ] LinkedIn portfolio publishing
- [ ] VS Code extension
- [ ] GitHub Actions workflow templates

---

## 🤝 Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

- Google Gemini for AI capabilities
- FastAPI for the blazing-fast backend
- The open-source community

---

**Made with ❤️ for job seekers building their portfolios**

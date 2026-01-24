// JD Automation System - Frontend Application

// API Configuration
const API_BASE_URL = 'http://127.0.0.1:8000';

// ============ Toast Notification System ============
function initToasts() {
    if (!document.getElementById('toast-container')) {
        const container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
}

function showToast(type, title, message, duration = 5000) {
    initToasts();
    const container = document.getElementById('toast-container');

    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
        <div class="toast-content">
            <div class="toast-title">${title}</div>
            <div class="toast-message">${message}</div>
        </div>
        <button class="toast-close" onclick="this.parentElement.remove()">×</button>
    `;

    container.appendChild(toast);

    if (duration > 0) {
        setTimeout(() => {
            toast.classList.add('hiding');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }

    return toast;
}

// ============ API Functions ============
async function scaffoldProject(title, stack, spec) {
    const response = await fetch(`${API_BASE_URL}/api/scaffold-project`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            gemini_key: settings.geminiKey,
            project_title: title,
            technical_stack: stack,
            specification: spec
        })
    });
    return await response.json();
}

async function createGitHubRepo(name, description, isPrivate) {
    const response = await fetch(`${API_BASE_URL}/api/create-repo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            token: settings.githubToken,
            name: name,
            description: description,
            private: isPrivate
        })
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to create repository');
    }

    return await response.json();
}

async function validateGitHubToken(token) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/validate-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token })
        });
        return await response.json();
    } catch (e) {
        return { valid: false, message: 'API server not running' };
    }
}

async function checkApiServer() {
    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        if (response.ok) {
            const data = await response.json();
            return { running: true, gemini: data.gemini_available };
        }
        return { running: false, gemini: false };
    } catch (e) {
        return { running: false, gemini: false };
    }
}

async function generateSpecification(jd, project, skills) {
    if (!settings.geminiKey) {
        throw new Error('Gemini API key not configured');
    }

    const response = await fetch(`${API_BASE_URL}/api/generate-spec`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            gemini_key: settings.geminiKey,
            job_description: jd,
            project_title: project.title,
            project_description: project.description,
            skills: skills
        })
    });

    const data = await response.json();
    if (!data.success) {
        throw new Error(data.message || 'Failed to generate specification');
    }

    return data.specification;
}

async function pushFilesToRepo(repoFullName, files) {
    const response = await fetch(`${API_BASE_URL}/api/push-files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            token: settings.githubToken,
            repo_full_name: repoFullName,
            files: files,
            commit_message: 'Add project files from JD Automation'
        })
    });

    return await response.json();
}

async function analyzeJDWithAI(jd) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/analyze-jd`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                gemini_key: settings.geminiKey,
                job_description: jd
            })
        });
        return await response.json();
    } catch (e) {
        return null;
    }
}


const SAMPLE_JD = `Senior Full-Stack Software Engineer

About the Role:
We're seeking an experienced Full-Stack Software Engineer to join our growing team. You'll be responsible for building scalable web applications and APIs.

Requirements:
- 5+ years of professional software development experience
- Strong proficiency in Python and modern JavaScript
- Experience with React and Node.js
- Database design and optimization (PostgreSQL, MongoDB)
- RESTful API development
- Cloud platforms (AWS preferred)
- Git version control
- Agile/Scrum methodologies

Responsibilities:
- Design and implement new features
- Write clean, maintainable code
- Participate in code reviews
- Collaborate with cross-functional teams
- Optimize application performance
- Mentor junior developers

Nice to Have:
- Docker and Kubernetes experience
- CI/CD pipeline setup
- Machine learning basics
- TypeScript
- GraphQL`;

// Tech keywords for skill extraction
const TECH_KEYWORDS = [
    "python", "javascript", "java", "c++", "c#", "go", "rust", "ruby", "php",
    "react", "angular", "vue", "node.js", "express", "django", "flask", "fastapi",
    "aws", "azure", "gcp", "docker", "kubernetes", "terraform",
    "sql", "postgresql", "mysql", "mongodb", "redis",
    "git", "ci/cd", "jenkins", "github actions",
    "machine learning", "deep learning", "ai", "nlp", "computer vision",
    "rest", "graphql", "microservices", "api",
    "agile", "scrum", "tdd", "unit testing",
    "typescript", "html", "css"
];

// Project templates
const PROJECT_TEMPLATES = {
    web: [
        { title: "Real-time Collaboration Platform", description: "Full-stack web app with real-time features" },
        { title: "E-Commerce Product Dashboard", description: "Complete e-commerce backend with inventory management" },
        { title: "Task Management System", description: "Feature-rich project management tool" }
    ],
    data: [
        { title: "Predictive Analytics Dashboard", description: "ML-powered analytics platform" },
        { title: "NLP Sentiment Analysis API", description: "Natural language processing service" }
    ],
    cloud: [
        { title: "Multi-Cloud Infrastructure Manager", description: "IaC solution for managing cloud resources" },
        { title: "Automated CI/CD Pipeline", description: "Complete DevOps pipeline" }
    ]
};

// State
let runHistory = JSON.parse(localStorage.getItem('runHistory') || '[]');
let settings = JSON.parse(localStorage.getItem('settings') || '{}');
let currentRun = null;

// Set default GitHub username if not already configured
if (!settings.githubUsername) {
    settings.githubUsername = 'jacattac314';
    localStorage.setItem('settings', JSON.stringify(settings));
}

// GitHub username validation
function isValidGitHubUsername(username) {
    if (!username || typeof username !== 'string') return false;
    // GitHub usernames: 1-39 chars, alphanumeric or hyphen, can't start/end with hyphen
    const pattern = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
    return pattern.test(username) && !username.includes('--');
}

// Migrate existing history URLs to use correct GitHub username
function migrateHistoryUrls(newUsername) {
    if (!isValidGitHubUsername(newUsername)) {
        alert('Please enter a valid GitHub username first.');
        return 0;
    }

    let migratedCount = 0;
    runHistory = runHistory.map(run => {
        if (run.repoUrl) {
            // Extract repo name from existing URL
            const match = run.repoUrl.match(/github\.com\/[^\/]+\/(.+)$/);
            if (match) {
                const repoName = match[1];
                run.repoUrl = `https://github.com/${newUsername}/${repoName}`;
                migratedCount++;
            }
        }
        return run;
    });

    localStorage.setItem('runHistory', JSON.stringify(runHistory));
    return migratedCount;
}

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    loadSettings();
    updateDashboard();
    setupNavigation();

    // Check Status & Wizard
    await checkSystemStatus();
});

// ============ Onboarding Wizard ============
let wizardStep = 1;
const TOTAL_STEPS = 3;

async function checkSystemStatus() {
    const status = await checkApiServer();
    const settings = JSON.parse(localStorage.getItem('settings') || '{}');
    const wizardCompleted = localStorage.getItem('wizard_completed');

    // Show wizard if:
    // 1. Not marked as completed
    // 2. OR Gemini not available on backend (and we expect it to be)
    // 3. OR critical keys missing in local settings
    if (!wizardCompleted || (!status.gemini && !settings.geminiKey)) {
        showWizard();
    }
}

function showWizard() {
    document.getElementById('onboarding-wizard').style.display = 'flex';
    setWizardStep(1);
}

function wizardNext() {
    if (wizardStep === 1) {
        if (!validateWizardStep1()) return;
        setWizardStep(2);
    } else if (wizardStep === 2) {
        if (!validateWizardStep2()) return;
        setWizardStep(3);
        // Save config on transition to step 3
        saveWizardConfig();
    } else if (wizardStep === 3) {
        closeWizard();
    }
}

function wizardBack() {
    if (wizardStep > 1) {
        setWizardStep(wizardStep - 1);
    }
}

function setWizardStep(step) {
    wizardStep = step;

    // Update UI content
    document.querySelectorAll('.wizard-content').forEach(el => el.style.display = 'none');
    document.getElementById(`wizard-step-${step}`).style.display = 'block';

    // Update Indicators
    for (let i = 1; i <= TOTAL_STEPS; i++) {
        const dot = document.getElementById(`dot-${i}`);
        if (i <= step) dot.classList.add('active');
        else dot.classList.remove('active');
    }

    // Buttons
    const backBtn = document.getElementById('wizard-back');
    const nextBtn = document.getElementById('wizard-next');

    backBtn.style.display = step === 1 ? 'none' : 'block';
    nextBtn.textContent = step === 3 ? 'Finish' : 'Next';

    // Special animation for step 3
    if (step === 3) {
        startConfetti();
    }
}

async function validateWizardStep1() {
    const geminiKey = document.getElementById('wizard-gemini').value.trim();
    const githubToken = document.getElementById('wizard-github').value.trim();

    if (!geminiKey || !githubToken) {
        showToast('warning', 'Missing Keys', 'Please provide both API keys to continue.');
        return false;
    }

    const nextBtn = document.getElementById('wizard-next');
    const originalText = nextBtn.textContent;
    nextBtn.textContent = 'Validating...';
    nextBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/setup/validate-keys`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                gemini_key: geminiKey,
                github_token: githubToken
            })
        });

        const result = await response.json();

        if (result.success) {
            showToast('success', 'Keys Validated', 'API connections established!');
            return true;
        } else {
            showToast('error', 'Validation Failed', result.message || 'Check your keys and try again.');
            return false;
        }
    } catch (e) {
        showToast('error', 'Connection Error', 'Could not reach backend server.');
        return false; // Allow proceed in demo mode? keeping strict for now
    } finally {
        nextBtn.textContent = originalText;
        nextBtn.disabled = false;
    }
}

function validateWizardStep2() {
    const username = document.getElementById('wizard-username').value.trim();
    if (!username) {
        showToast('warning', 'Username Required', 'Please enter your GitHub username.');
        return false;
    }
    return true;
}

async function saveWizardConfig() {
    const config = {
        gemini_key: document.getElementById('wizard-gemini').value.trim(),
        github_token: document.getElementById('wizard-github').value.trim(),
        github_username: document.getElementById('wizard-username').value.trim(),
        default_visibility: document.getElementById('wizard-visibility').value
    };

    // Save to backend
    try {
        await fetch(`${API_BASE_URL}/api/setup/save-config`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });
    } catch (e) {
        console.error('Failed to save config to backend:', e);
    }

    // Save to local storage for frontend
    const settings = JSON.parse(localStorage.getItem('settings') || '{}');
    settings.geminiKey = config.gemini_key;
    settings.githubToken = config.github_token;
    settings.githubUsername = config.github_username;
    settings.privateRepos = config.default_visibility === 'private';
    localStorage.setItem('settings', JSON.stringify(settings));

    localStorage.setItem('wizard_completed', 'true');
}

function closeWizard() {
    document.getElementById('onboarding-wizard').style.display = 'none';
    loadSettings(); // Reload settings in app
    updateDashboard();
}

function startConfetti() {
    // Simple placeholder for confetti - could add canvas library later
    // For now, css animation on the emoji is enough
}

// ============ File System ============
async function openProjectFolder(path) {
    if (!path) return;

    if (window.electronAPI && window.electronAPI.openFolder) {
        const result = await window.electronAPI.openFolder(path);
        if (!result.success) {
            showToast('error', 'Open Failed', result.error || 'Could not open folder');
        }
    } else {
        showToast('info', 'Not Supported', 'Folder access requires the desktop app.');
    }
}


// Navigation
function setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const view = item.dataset.view;
            showView(view);
        });
    });
}

function showView(viewName) {
    // Update nav
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.view === viewName);
    });

    // Update views
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });
    document.getElementById(`${viewName}-view`)?.classList.add('active');

    // Update header
    const titles = {
        'dashboard': 'Dashboard',
        'new-run': 'New Automation Run',
        'history': 'Run History',
        'settings': 'Settings'
    };
    document.querySelector('.header-title h1').textContent = titles[viewName] || 'Dashboard';

    // Load specific view data
    if (viewName === 'history') loadHistory();
    if (viewName === 'settings') loadSettingsForm();
}

// Dashboard
function updateDashboard() {
    const total = runHistory.length;
    const successful = runHistory.filter(r => r.status === 'success').length;
    const avgTime = total > 0
        ? (runHistory.reduce((sum, r) => sum + (r.elapsedTime || 0), 0) / total).toFixed(1)
        : 0;
    const totalSkills = runHistory.reduce((sum, r) => sum + (r.skills?.length || 0), 0);

    document.getElementById('total-runs').textContent = total;
    document.getElementById('successful-runs').textContent = successful;
    document.getElementById('avg-time').textContent = `${avgTime}s`;
    document.getElementById('skills-extracted').textContent = totalSkills;

    // Recent runs
    const recentRuns = document.getElementById('recent-runs');
    if (runHistory.length === 0) {
        recentRuns.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">📭</span>
                <p>No runs yet. Start your first automation!</p>
                <button class="btn btn-primary" onclick="showView('new-run')">Create New Run</button>
            </div>
        `;
    } else {
        recentRuns.innerHTML = runHistory.slice(-5).reverse().map(run => `
            <div class="run-item">
                <div class="run-status-icon ${run.status}">
                    ${run.status === 'success' ? '✅' : '❌'}
                </div>
                <div class="run-info">
                    <div class="run-title">${run.project || 'Unknown Project'}</div>
                    <div class="run-meta">${run.timestamp} • ${run.elapsedTime || 0}s</div>
                </div>
                ${run.repoUrl ? `<div class="run-actions"><a href="${run.repoUrl}" target="_blank">View Repo →</a></div>` : ''}
            </div>
        `).join('');
    }
}

// Load sample JD
function loadSampleJD() {
    document.getElementById('jd-input').value = SAMPLE_JD;
}

// Extract skills
function extractSkills(jd) {
    const jdLower = jd.toLowerCase();
    const skills = [];

    TECH_KEYWORDS.forEach(keyword => {
        if (jdLower.includes(keyword)) {
            skills.push(properCase(keyword));
        }
    });

    return [...new Set(skills)].sort();
}

function properCase(keyword) {
    const casing = {
        "javascript": "JavaScript",
        "typescript": "TypeScript",
        "node.js": "Node.js",
        "postgresql": "PostgreSQL",
        "mysql": "MySQL",
        "mongodb": "MongoDB",
        "graphql": "GraphQL",
        "ci/cd": "CI/CD",
        "aws": "AWS",
        "gcp": "GCP",
        "api": "API",
        "nlp": "NLP",
        "ai": "AI",
        "tdd": "TDD"
    };
    return casing[keyword.toLowerCase()] || keyword.charAt(0).toUpperCase() + keyword.slice(1);
}

// Generate project idea
function generateProjectIdea(skills) {
    const skillsLower = skills.map(s => s.toLowerCase());

    // Categorize
    const mlCount = skillsLower.filter(s =>
        ["python", "machine learning", "deep learning", "ai", "nlp"].includes(s)).length;
    const cloudCount = skillsLower.filter(s =>
        ["aws", "azure", "gcp", "docker", "kubernetes", "terraform"].includes(s)).length;

    let category = 'web';
    if (mlCount >= 2) category = 'data';
    else if (cloudCount >= 2) category = 'cloud';

    const templates = PROJECT_TEMPLATES[category];
    return templates[Math.floor(Math.random() * templates.length)];
}

// Start run
async function startRun() {
    const jd = document.getElementById('jd-input').value.trim();

    if (!jd) {
        showToast('warning', 'Missing Input', 'Please enter a job description');
        return;
    }

    // Check if API server is running
    const apiStatus = await checkApiServer();
    const apiRunning = apiStatus.running;
    if (!apiRunning) {
        showToast('warning', 'API Server Offline', 'Running in simulation mode. Start server with: python start.py', 8000);
    }

    // Validate GitHub token if API is running
    if (apiRunning && settings.githubToken) {
        const tokenResult = await validateGitHubToken(settings.githubToken);
        if (tokenResult.valid && tokenResult.username) {
            settings.githubUsername = tokenResult.username;
            localStorage.setItem('settings', JSON.stringify(settings));
        }
    }

    // Validate GitHub username before starting
    if (!isValidGitHubUsername(settings.githubUsername)) {
        const username = prompt('Please enter your GitHub username:');
        if (!username) {
            showToast('error', 'Username Required', 'A valid GitHub username is required to start a run.');
            return;
        }
        if (!isValidGitHubUsername(username)) {
            showToast('error', 'Invalid Username', 'Please check your GitHub username format and try again.');
            return;
        }
        settings.githubUsername = username;
        localStorage.setItem('settings', JSON.stringify(settings));
    }

    // Show progress section
    document.getElementById('progress-section').style.display = 'block';
    document.getElementById('results-section').style.display = 'none';

    const startTime = Date.now();
    currentRun = {
        id: `run_${startTime}`,
        timestamp: new Date().toLocaleString(),
        status: 'running',
        startTime: startTime,
        apiRunning: apiRunning
    };

    try {
        // Step 1: Extract skills & Analyze
        updateStepStatus('step-analysis', 'active', 'Analyzing job description...');
        document.getElementById('current-status').textContent = 'Analyzing job description and generating ideas...';

        // Use Server Analysis if available
        let analysisResult = null;
        if (apiRunning) {
            analysisResult = await analyzeJDWithAI(jd);
        }

        // Fallback or process analysis
        let skills = [];
        let projects = [];

        if (analysisResult) {
            skills = analysisResult.skills;
            projects = analysisResult.suggested_projects;
            updateStepStatus('step-analysis', 'completed', `✓ Found ${skills.length} skills (AI Powered)`);
        } else {
            await simulateStep('step-analysis', 'Analyzing (Simulation)...', 1000);
            skills = extractSkills(jd);
            // Generate 3 random template ideas for simulation/fallback
            projects = [
                generateProjectIdea(skills),
                generateProjectIdea(skills),
                generateProjectIdea(skills)
            ];
            // Ensure uniqueness if possible
            if (projects[0].title === projects[1].title) projects[1].title += " V2";
            if (projects[2].title === projects[1].title) projects[2].title += " Elite";

            updateStepStatus('step-analysis', 'completed', `✓ Found ${skills.length} skills`);
        }

        currentRun.skills = skills;
        updateProgress(20);

        // Step 2: Project Selection
        showProjectSelection(projects);

    } catch (error) {
        handleRunError(error);
    }
}

function showProjectSelection(projects) {
    const modal = document.getElementById('project-selection-modal');
    const container = document.getElementById('project-options');
    container.innerHTML = '';

    projects.forEach((proj, index) => {
        const card = document.createElement('div');
        card.className = 'project-option-card';
        card.innerHTML = `
            <h3>${proj.title}</h3>
            <p>${proj.description}</p>
            <div class="tech-stack">
                ${proj.technical_stack ? `<strong>Stack:</strong> ${proj.technical_stack}` : ''}
            </div>
            <button class="btn btn-primary" onclick="selectProject(${index})">Select This Project</button>
        `;
        // Store project data on the element for retrieval or keep in closure?
        // Better to store in global `currentRun` temp or use closure.
        // We'll use a globally accessible array for this user interaction phase
        window.currentProjectOptions = projects;

        container.appendChild(card);
    });

    modal.style.display = 'flex';
    updateStepStatus('step-ideation', 'active', 'Waiting for selection...');
}

function cancelSelection() {
    document.getElementById('project-selection-modal').style.display = 'none';
    currentRun.status = 'cancelled';
    showToast('info', 'Cancelled', 'Project selection cancelled.');
    updateStepStatus('step-ideation', 'error', 'Cancelled');
}

async function selectProject(index) {
    const project = window.currentProjectOptions[index];
    document.getElementById('project-selection-modal').style.display = 'none';

    currentRun.project = project.title;
    currentRun.description = project.description;
    currentRun.projectData = project; // Full object

    updateStepStatus('step-ideation', 'completed', `✓ Selected: ${project.title}`);
    updateProgress(40);

    // Proceed with pipeline
    await executePipeline();
}

async function executePipeline() {
    const apiRunning = currentRun.apiRunning;
    const project = currentRun.projectData;
    const skills = currentRun.skills;

    try {
        // Step 3: Create GitHub repo
        updateStepStatus('step-github', 'pending', 'Creating GitHub repository...');
        // Standardize repo name
        const repoName = project.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

        if (apiRunning && settings.githubToken) {
            try {
                const repoResult = await createGitHubRepo(
                    repoName,
                    project.description,
                    settings.privateRepos !== false
                );
                currentRun.repoUrl = repoResult.url;
                currentRun.repoCreated = true;
                currentRun.repoFullName = repoResult.full_name;
                updateStepStatus('step-github', 'completed', `✓ Repository created: ${repoResult.name}`);
            } catch (repoError) {
                console.error('GitHub API error:', repoError);
                currentRun.repoUrl = `https://github.com/${settings.githubUsername}/${repoName}`;
                currentRun.repoCreated = false;
                updateStepStatus('step-github', 'completed', '⚠ Repository simulated (API error)');
            }
        } else {
            await simulateStep('step-github', 'Creating GitHub repository...', 1200);
            currentRun.repoUrl = `https://github.com/${settings.githubUsername}/${repoName}`;
            currentRun.repoCreated = false;
            updateStepStatus('step-github', 'completed', '✓ Repository simulated');
        }
        updateProgress(60);

        // Step 4: Generate specification with Gemini
        updateStepStatus('step-spec', 'active', 'Generating specification...');
        document.getElementById('current-status').textContent = 'Generating design document...';

        let specification = null;
        if (apiRunning && settings.geminiKey) {
            try {
                specification = await generateSpecification(document.getElementById('jd-input').value, project, skills);
                currentRun.specification = specification;
                updateStepStatus('step-spec', 'completed', '✓ Design document generated');

                // PUSH DESIGN DOC IMMEDIATELY
                if (currentRun.repoCreated && currentRun.repoFullName) {
                    document.getElementById('current-status').textContent = 'Pushing design document to repo...';
                    await pushFilesToRepo(currentRun.repoFullName, {
                        "DESIGN.md": specification
                    });
                    showToast('success', 'File Pushed', 'DESIGN.md added to repository');
                }

            } catch (specError) {
                console.error('Gemini error:', specError);
                showToast('warning', 'Spec Simulated', 'Could not reach Gemini API: ' + specError.message);
                updateStepStatus('step-spec', 'completed', '⚠ Design document simulated');
            }
        } else {
            await sleep(2000);
            updateStepStatus('step-spec', 'completed', '✓ Design document simulated');
        }
        updateProgress(80);

        // Step 5: AI Implementation (Scaffold)
        updateStepStatus('step-implement', 'active', 'Scaffolding project structure...');
        
        if (apiRunning && settings.geminiKey && currentRun.specification && currentRun.repoCreated) {
            try {
                showToast('info', 'Scaffolding', 'Generating project files w/ Gemini...');
                const scaffoldResult = await scaffoldProject(
                    project.title, 
                    project.technical_stack, 
                    currentRun.specification
                );

                if (scaffoldResult.success && scaffoldResult.files) {
                     // Push files
                     await pushFilesToRepo(currentRun.repoFullName, scaffoldResult.files);
                     updateStepStatus('step-implement', 'completed', `✓ Scaffolding pushed (${Object.keys(scaffoldResult.files).length} files)`);
                } else {
                     throw new Error(scaffoldResult.message || "Scaffold generation failed");
                }
            } catch (impError) {
                console.error("Scaffold error:", impError);
                updateStepStatus('step-implement', 'completed', '⚠ Scaffolding skipped (Error)');
                showToast('error', 'Scaffold Failed', impError.message);
            }
        } else {
             await simulateStep('step-implement', 'AI implementing project structure (Simulated)...', 2000);
             updateStepStatus('step-implement', 'completed', '✓ Implementation simulated');
        }
        updateProgress(90);

        // Step 6: Publish
        await simulateStep('step-publish', 'Finalizing...', 500);
        updateStepStatus('step-publish', 'completed', '✓ Complete');
        updateProgress(100);

        // Complete
        currentRun.status = 'success';
        currentRun.elapsedTime = ((Date.now() - currentRun.startTime) / 1000).toFixed(1);

        showToast('success', 'Automation Complete!', `${currentRun.project} setup complete`);
        showResults(currentRun);

    } catch (error) {
        handleRunError(error);
    }

    // Save to history
    runHistory.push(currentRun);
    localStorage.setItem('runHistory', JSON.stringify(runHistory));
    updateDashboard();
}

function handleRunError(error) {
    console.error(error);
    if (currentRun) {
        currentRun.status = 'failed';
        currentRun.error = error.message;
    }
    showToast('error', 'Run Failed', error.message);
    document.getElementById('current-status').innerHTML = `<span style="color: var(--error)">❌ Error: ${error.message}</span>`;
}

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function simulateStep(stepId, message, duration) {
    updateStepStatus(stepId, 'active', 'Running...');
    document.getElementById('current-status').textContent = message;
    await sleep(duration);
}

function updateStepStatus(stepId, status, text) {
    const step = document.getElementById(stepId);
    step.classList.remove('active', 'completed', 'error');
    step.classList.add(status);

    const statusEl = step.querySelector('.step-status');
    statusEl.className = `step-status ${status}`;
    statusEl.textContent = text || status;
}

function updateProgress(percent) {
    document.getElementById('overall-progress').style.width = `${percent}%`;
}

function showResults(run) {
    document.getElementById('results-section').style.display = 'block';
    document.getElementById('current-status').innerHTML = `<span style="color: var(--success)">✅ Automation completed in ${run.elapsedTime}s!</span>`;

    document.getElementById('results-content').innerHTML = `
        <div class="result-item">
            <span class="result-icon">📁</span>
            <span class="result-label">Project:</span>
            <span class="result-value">${run.project}</span>
        </div>
        <div class="result-item">
            <span class="result-icon">📝</span>
            <span class="result-label">Description:</span>
            <span class="result-value">${run.description}</span>
        </div>
        <div class="result-item">
            <span class="result-icon">🔧</span>
            <span class="result-label">Skills:</span>
            <span class="result-value">${run.skills?.slice(0, 8).join(', ')}</span>
        </div>
        <div class="result-item">
            <span class="result-icon">🔗</span>
            <span class="result-label">Repository:</span>
            <span class="result-value"><a href="${run.repoUrl}" target="_blank">${run.repoUrl}</a></span>
        </div>
        <div class="result-item">
            <span class="result-icon">⏱️</span>
            <span class="result-label">Duration:</span>
            <span class="result-value">${run.elapsedTime}s</span>
        </div>
        
        <div style="margin-top: 24px; text-align: center;">
            <button class="btn btn-primary" onclick="resetRun()">Start New Run</button>
        </div>
    `;
}

function resetRun() {
    document.getElementById('jd-input').value = '';
    document.getElementById('progress-section').style.display = 'none';
    document.getElementById('results-section').style.display = 'none';

    // Reset all steps
    document.querySelectorAll('.progress-step').forEach(step => {
        step.classList.remove('active', 'completed', 'error');
        step.querySelector('.step-status').className = 'step-status pending';
        step.querySelector('.step-status').textContent = 'Pending';
    });

    updateProgress(0);
    document.getElementById('current-status').textContent = 'Ready to start...';
}

// History
function loadHistory() {
    const historyList = document.getElementById('history-list');

    if (runHistory.length === 0) {
        historyList.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">📜</span>
                <p>No run history yet</p>
            </div>
        `;
        return;
    }

    historyList.innerHTML = runHistory.slice().reverse().map(run => `
        <div class="run-item">
            <div class="run-status-icon ${run.status}">
                ${run.status === 'success' ? '✅' : '❌'}
            </div>
            <div class="run-info">
                <div class="run-title">${run.project || 'Unknown Project'}</div>
                <div class="run-meta">
                    ${run.timestamp} • ${run.elapsedTime || 0}s • 
                    ${run.skills?.length || 0} skills extracted
                </div>
            </div>
            ${run.repoUrl ? `<div class="run-actions">
                <a href="${run.repoUrl}" target="_blank">View Repo →</a>
                ${run.localPath ? `<button class="btn-text" onclick="openProjectFolder('${run.localPath.replace(/\\/g, '\\\\')}')">📂 Open Folder</button>` : ''}
            </div>` : ''}
        </div>
    `).join('');
}

// Settings
function loadSettings() {
    settings = JSON.parse(localStorage.getItem('settings') || '{}');
}

function loadSettingsForm() {
    document.getElementById('gemini-key').value = settings.geminiKey || '';
    document.getElementById('github-token').value = settings.githubToken || '';
    document.getElementById('github-username').value = settings.githubUsername || '';
    document.getElementById('anthropic-key').value = settings.anthropicKey || '';
    document.getElementById('private-repos').checked = settings.privateRepos !== false;
    document.getElementById('enable-linkedin').checked = settings.enableLinkedin || false;
}

function saveSettings() {
    settings = {
        geminiKey: document.getElementById('gemini-key').value,
        githubToken: document.getElementById('github-token').value,
        githubUsername: document.getElementById('github-username').value,
        anthropicKey: document.getElementById('anthropic-key').value,
        privateRepos: document.getElementById('private-repos').checked,
        enableLinkedin: document.getElementById('enable-linkedin').checked
    };

    localStorage.setItem('settings', JSON.stringify(settings));
    showToast('success', 'Settings Saved', 'Your configuration has been saved successfully.');
}

async function testConnection() {
    let results = [];

    // Test API server
    const apiRunning = await checkApiServer();
    results.push(`API Server: ${apiRunning ? '✓ Running' : '✗ Not running'}`);

    // Test GitHub token
    const token = document.getElementById('github-token').value;
    if (token) {
        if (apiRunning) {
            const tokenResult = await validateGitHubToken(token);
            if (tokenResult.valid) {
                results.push(`GitHub Token: ✓ Valid (${tokenResult.username})`);
                // Auto-fill username
                document.getElementById('github-username').value = tokenResult.username;
            } else {
                results.push(`GitHub Token: ✗ Invalid (${tokenResult.message})`);
            }
        } else {
            results.push('GitHub Token: ⚠ Cannot test (API not running)');
        }
    } else {
        results.push('GitHub Token: ⚠ Not provided');
    }

    alert('Connection Test Results:\n\n' + results.join('\n'));
}

function migrateHistory() {
    const username = document.getElementById('github-username').value.trim();
    if (!username) {
        alert('Please enter your GitHub username above first, then click this button.');
        return;
    }

    const count = migrateHistoryUrls(username);
    if (count > 0) {
        alert(`Successfully updated ${count} history entries to use username: ${username}`);
        // Refresh history display if on history page
        if (document.getElementById('history').classList.contains('active')) {
            loadHistory();
        }
    } else {
        alert('No history entries needed migration.');
    }
}

// Utility
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

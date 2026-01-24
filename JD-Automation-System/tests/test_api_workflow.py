"""
API Workflow Tests for JD Automation System.

Tests the multi-project selection and design document generation workflow.
"""

import pytest
import sys
from pathlib import Path
from unittest.mock import patch, MagicMock

# Add parent to path
sys.path.insert(0, str(Path(__file__).parent.parent))

# Import server components
from api.server import (
    app,
    suggest_projects_static,
    build_specification_prompt,
    proper_case,
    sanitize_repo_name,
    AnalyzeJDResponse,
    AnalyzeJDRequest,
    GenerateSpecRequest,
)

from fastapi.testclient import TestClient

client = TestClient(app)


# ============ Unit Tests ============

class TestSuggestProjectsStatic:
    """Test static project suggestion fallback."""

    def test_returns_three_projects(self):
        """Should always return exactly 3 project suggestions."""
        skills = ["Python", "React", "PostgreSQL"]
        projects = suggest_projects_static(skills)

        assert len(projects) == 3
        for p in projects:
            assert "title" in p
            assert "description" in p
            assert "technical_stack" in p

    def test_ml_skills_return_ml_projects(self):
        """ML-heavy skills should return ML-focused projects."""
        skills = ["Python", "Machine Learning", "Deep Learning", "AI"]
        projects = suggest_projects_static(skills)

        assert len(projects) == 3
        titles = [p["title"] for p in projects]
        # Should contain ML-related projects
        assert any("Analytics" in t or "NLP" in t or "Predictor" in t for t in titles)

    def test_cloud_skills_return_cloud_projects(self):
        """Cloud-heavy skills should return cloud-focused projects."""
        skills = ["AWS", "Docker", "Kubernetes", "Terraform"]
        projects = suggest_projects_static(skills)

        assert len(projects) == 3
        titles = [p["title"] for p in projects]
        # Should contain cloud-related projects
        assert any("Cloud" in t or "Serverless" in t or "Kubernetes" in t for t in titles)

    def test_web_skills_return_web_projects(self):
        """Web-focused skills should return default web projects."""
        skills = ["React", "Node.js", "JavaScript"]
        projects = suggest_projects_static(skills)

        assert len(projects) == 3
        titles = [p["title"] for p in projects]
        # Should contain web-related projects
        assert any("Collaboration" in t or "E-Commerce" in t or "Task" in t for t in titles)


class TestBuildSpecificationPrompt:
    """Test specification prompt building."""

    def test_includes_purpose_summary(self):
        """Prompt should request Purpose Summary at the top."""
        prompt = build_specification_prompt(
            jd="Senior developer role",
            title="Test Project",
            description="A test project",
            skills=["Python", "React"]
        )

        assert "Project Purpose Summary" in prompt
        assert "very top" in prompt.lower() or "at the top" in prompt.lower()

    def test_includes_all_sections(self):
        """Prompt should include all required specification sections."""
        prompt = build_specification_prompt(
            jd="Full-stack developer with Python experience",
            title="Portfolio App",
            description="A portfolio application",
            skills=["Python", "FastAPI", "React"]
        )

        required_sections = [
            "Project Purpose Summary",
            "Executive Summary",
            "System Architecture",
            "Technical Stack",
            "Core Features",
            "API Design",
            "Implementation Plan",
            "Security Considerations",
            "Testing Strategy"
        ]

        for section in required_sections:
            assert section in prompt, f"Missing section: {section}"

    def test_truncates_long_jd(self):
        """Should truncate very long job descriptions."""
        long_jd = "A" * 5000
        prompt = build_specification_prompt(
            jd=long_jd,
            title="Test",
            description="Test",
            skills=["Python"]
        )

        # Should not contain full 5000 chars
        assert len(prompt) < 5000 + 1000  # Some buffer for template


class TestHelperFunctions:
    """Test helper functions."""

    def test_proper_case(self):
        """Test proper casing of tech keywords."""
        assert proper_case("javascript") == "JavaScript"
        assert proper_case("typescript") == "TypeScript"
        assert proper_case("postgresql") == "PostgreSQL"
        assert proper_case("aws") == "AWS"
        assert proper_case("api") == "API"
        assert proper_case("python") == "Python"

    def test_sanitize_repo_name(self):
        """Test repo name sanitization."""
        assert sanitize_repo_name("My Cool Project!") == "my-cool-project"
        assert sanitize_repo_name("Test--Project") == "test-project"
        assert sanitize_repo_name("   spaces   ") == "spaces"
        assert sanitize_repo_name("") == "generated-project"


# ============ API Endpoint Tests ============

class TestHealthEndpoint:
    """Test health check endpoint."""

    def test_health_returns_ok(self):
        """Health endpoint should return ok status."""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert "gemini_available" in data
        assert "timestamp" in data


class TestAnalyzeJDEndpoint:
    """Test /api/analyze-jd endpoint."""

    def test_extracts_skills(self):
        """Should extract technical skills from JD."""
        response = client.post("/api/analyze-jd", json={
            "job_description": "We need a Python developer with React and AWS experience."
        })

        assert response.status_code == 200
        data = response.json()
        assert "skills" in data
        assert "Python" in data["skills"]
        assert "React" in data["skills"]
        assert "AWS" in data["skills"]

    def test_returns_three_projects(self):
        """Should return 3 suggested projects."""
        response = client.post("/api/analyze-jd", json={
            "job_description": "Senior developer with Python, React, PostgreSQL, and Docker experience."
        })

        assert response.status_code == 200
        data = response.json()
        assert "suggested_projects" in data
        assert len(data["suggested_projects"]) == 3

        for project in data["suggested_projects"]:
            assert "title" in project
            assert "description" in project
            assert "technical_stack" in project

    def test_returns_experience_level(self):
        """Should detect experience level from JD."""
        # Senior
        response = client.post("/api/analyze-jd", json={
            "job_description": "Senior Full-Stack Developer with 5+ years experience"
        })
        data = response.json()
        assert data["experience_level"] == "senior"

        # Junior
        response = client.post("/api/analyze-jd", json={
            "job_description": "Junior developer, entry level position, 0-2 years"
        })
        data = response.json()
        assert data["experience_level"] == "junior"

    def test_empty_jd_still_returns_structure(self):
        """Empty JD should still return valid response structure."""
        response = client.post("/api/analyze-jd", json={
            "job_description": "No technical skills mentioned here."
        })

        assert response.status_code == 200
        data = response.json()
        assert "skills" in data
        assert "experience_level" in data
        assert "suggested_projects" in data


class TestValidateTokenEndpoint:
    """Test /api/validate-token endpoint."""

    def test_invalid_token_returns_invalid(self):
        """Invalid token should return valid=False."""
        response = client.post("/api/validate-token", json={
            "token": "invalid_token_12345"
        })

        assert response.status_code == 200
        data = response.json()
        assert data["valid"] == False
        assert "message" in data


class TestGenerateSpecEndpoint:
    """Test /api/generate-spec endpoint (requires Gemini key)."""

    def test_missing_gemini_key_fails_gracefully(self):
        """Should fail gracefully without Gemini key."""
        response = client.post("/api/generate-spec", json={
            "gemini_key": "",
            "job_description": "Test JD",
            "project_title": "Test Project",
            "project_description": "A test",
            "skills": ["Python"]
        })

        # Should either return error or indicate Gemini unavailable
        assert response.status_code == 200
        data = response.json()
        # If Gemini not available, should indicate failure
        if not data.get("success"):
            assert "message" in data


# ============ Integration Tests ============

class TestWorkflowIntegration:
    """Test the full workflow integration."""

    def test_analyze_to_project_selection_flow(self):
        """Test the analyze JD -> project selection flow."""
        # Step 1: Analyze JD
        jd = """
        Senior Full-Stack Software Engineer

        Requirements:
        - 5+ years Python experience
        - React and Node.js expertise
        - PostgreSQL and MongoDB
        - AWS cloud services
        - Docker and Kubernetes
        - CI/CD pipelines
        """

        response = client.post("/api/analyze-jd", json={
            "job_description": jd
        })

        assert response.status_code == 200
        analysis = response.json()

        # Verify analysis results
        assert len(analysis["skills"]) >= 5
        assert len(analysis["suggested_projects"]) == 3
        assert analysis["experience_level"] == "senior"

        # Verify each project has required fields
        for project in analysis["suggested_projects"]:
            assert len(project["title"]) > 0
            assert len(project["description"]) > 0
            assert len(project["technical_stack"]) > 0

    def test_project_suggestions_are_distinct(self):
        """Projects should have distinct titles."""
        response = client.post("/api/analyze-jd", json={
            "job_description": "Python developer with React and AWS"
        })

        data = response.json()
        titles = [p["title"] for p in data["suggested_projects"]]

        # All titles should be unique
        assert len(titles) == len(set(titles)), "Project titles should be distinct"


# ============ Response Model Tests ============

class TestResponseModels:
    """Test response model structure validation."""

    def test_analyze_jd_response_structure(self):
        """AnalyzeJDResponse should have correct structure."""
        response = AnalyzeJDResponse(
            skills=["Python", "React"],
            experience_level="mid",
            suggested_projects=[
                {"title": "Test", "description": "Desc", "technical_stack": "Stack"}
            ]
        )

        assert response.skills == ["Python", "React"]
        assert response.experience_level == "mid"
        assert len(response.suggested_projects) == 1


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])

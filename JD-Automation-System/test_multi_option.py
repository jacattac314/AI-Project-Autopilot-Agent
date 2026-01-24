"""
Test script for the multi-option project selection feature.
"""
import requests
import json

API_BASE = "http://127.0.0.1:8000"

def test_analyze_jd():
    """Test the /api/analyze-jd endpoint"""
    print("=" * 60)
    print("Testing JD Analysis with Multiple Project Suggestions")
    print("=" * 60)
    
    sample_jd = """
    Senior Full-Stack Developer
    
    We're looking for an experienced developer with:
    - 5+ years in Python and JavaScript
    - React and Node.js expertise
    - AWS and Docker experience
    - PostgreSQL knowledge
    - Strong problem-solving skills
    """
    
    try:
        response = requests.post(
            f"{API_BASE}/api/analyze-jd",
            json={"job_description": sample_jd},
            headers={"Content-Type": "application/json"}
        )
        
        if response.status_code == 200:
            data = response.json()
            print("\n[OK] API Response Successful!")
            print(f"\nSkills Found: {len(data['skills'])}")
            print(f"Skills: {', '.join(data['skills'][:10])}")
            print(f"\nExperience Level: {data['experience_level']}")
            print(f"\nNumber of Project Suggestions: {len(data.get('suggested_projects', []))}")
            
            print("\n" + "=" * 60)
            print("Project Options:")
            print("=" * 60)
            for i, project in enumerate(data.get('suggested_projects', []), 1):
                print(f"\n{i}. {project['title']}")
                print(f"   Description: {project['description']}")
                print(f"   Stack: {project.get('technical_stack', 'N/A')}")
            
            return True
        else:
            print(f"\n[ERROR] API Error: {response.status_code}")
            print(response.text)
            return False
            
    except requests.exceptions.ConnectionError:
        print("\n[ERROR] Cannot connect to API server at http://127.0.0.1:8000")
        print("Make sure to run: python api/server.py")
        return False
    except Exception as e:
        print(f"\n[ERROR] Error: {e}")
        return False

if __name__ == "__main__":
    test_analyze_jd()
    
    print("\n" + "=" * 60)
    print("Manual Testing Instructions:")
    print("=" * 60)
    print("\n1. Open your browser to: http://127.0.0.1:8000")
    print("2. Click 'New Run' in the navigation")
    print("3. Paste a job description in the textarea")
    print("4. Click 'Start Automation'")
    print("5. Wait for analysis to complete")
    print("6. You should see a modal with 3 project options")
    print("7. Select one project")
    print("8. Watch the pipeline complete and create DESIGN.md")
    print("\n" + "=" * 60)

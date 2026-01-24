"""Direct function test"""
import sys
sys.path.insert(0, 'c:\\Users\\tjmcc\\Downloads\\Githube_Placeholder\\AI-Project-Autopilot-Agent\\JD-Automation-System')

from api.server import suggest_projects_static

skills = ["AWS", "Docker", "Python", "React"]
result = suggest_projects_static(skills)
print(f"Skills: {skills}")
print(f"Number of projects: {len(result)}")
print(f"Projects: {result}")

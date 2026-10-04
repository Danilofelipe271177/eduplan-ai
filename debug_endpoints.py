"""Debug REST endpoints data structures."""
from fastapi.testclient import TestClient
from app.web_server import app

client = TestClient(app)

print("=== /api/stats ===")
stats = client.get("/api/stats").json()
print(stats)
print()

print("=== /api/skills/EF06MA01 ===")
skill = client.get("/api/skills/EF06MA01").json()
print("Top-level keys:", list(skill.keys()))
if "skill" in skill:
    print("skill sub-keys:", list(skill["skill"].keys()))
    print("em_foco:", skill["skill"].get("em_foco"))
    print("mapa_foco keys:", list(skill["skill"].get("mapa_foco", {}).keys()) if skill["skill"].get("mapa_foco") else "N/A")
print()

print("=== /api/skills?q=fra ===")
search = client.get("/api/skills?q=fra").json()
print(search)
print()

print("=== /api/skills (default) ===")
search2 = client.get("/api/skills").json()
print(search2)
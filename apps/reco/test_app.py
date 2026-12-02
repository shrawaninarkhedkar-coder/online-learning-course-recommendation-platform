from fastapi.testclient import TestClient
from app import app

client = TestClient(app)


def test_health_and_seeded_courses():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["courses"] >= 10


def test_user_recommendation_warm_and_cold():
    warm = client.get("/recommend/user?user_id=u-student-1&k=5")
    assert warm.status_code == 200
    warm_data = warm.json()
    assert warm_data["source"] == "hybrid-cf-tfidf"
    assert len(warm_data["items"]) == 5
    # Should not recommend courses the student already interacted heavily with if unseen alternatives exist
    assert "c-react-ts" not in warm_data["items"]

    cold = client.get("/recommend/user?user_id=brand-new-user&k=4")
    assert cold.status_code == 200
    cold_data = cold.json()
    assert cold_data["source"] == "cold-start-popularity"
    assert len(cold_data["items"]) == 4


def test_similar_and_skillgap():
    sim = client.get("/recommend/similar?course_id=c-python-ml&k=3")
    assert sim.status_code == 200
    assert len(sim.json()["items"]) == 3
    assert "c-python-ml" not in sim.json()["items"]

    gap = client.post(
        "/recommend/skillgap",
        json={
            "user_skills": ["React", "TypeScript"],
            "target_skills": ["React", "TypeScript", "Python", "Machine Learning", "Docker"],
            "k": 4,
        },
    )
    assert gap.status_code == 200
    gap_data = gap.json()
    assert set(gap_data["missing_skills"]) == {"Python", "Machine Learning", "Docker"}
    assert len(gap_data["items"]) > 0

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

app = FastAPI(title="LMS Hybrid Recommender Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

EVENT_WEIGHTS: dict[str, float] = {
    "enroll": 3.0,
    "finish_lesson": 2.5,
    "rate": 2.0,
    "wishlist": 1.8,
    "start_lesson": 1.5,
    "reco_click": 1.2,
    "view": 1.0,
}


class LoadPayload(BaseModel):
    courses: list[dict[str, Any]]
    events: list[dict[str, Any]] = Field(default_factory=list)


class SkillGapRequest(BaseModel):
    user_skills: list[str] = Field(default_factory=list)
    target_skills: list[str] = Field(default_factory=list)
    k: int = 12


COURSES = pd.DataFrame()
EVENTS = pd.DataFrame()
TFIDF: TfidfVectorizer | None = None
SIM_MATRIX: np.ndarray | None = None
CO_OCCUR: dict[str, dict[str, float]] = defaultdict(dict)
POPULARITY: dict[str, float] = {}


def _as_text(val: Any) -> str:
    if isinstance(val, list):
        return " ".join(str(x) for x in val)
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return ""
    return str(val)


def _rebuild_models(courses: list[dict[str, Any]], events: list[dict[str, Any]]) -> dict[str, Any]:
    global COURSES, EVENTS, TFIDF, SIM_MATRIX, CO_OCCUR, POPULARITY

    if not courses:
        COURSES = pd.DataFrame(columns=["id", "title", "desc", "tags", "skills", "level"])
        EVENTS = pd.DataFrame(columns=["user_id", "course_id", "event", "ts"])
        TFIDF = None
        SIM_MATRIX = None
        CO_OCCUR = defaultdict(dict)
        POPULARITY = {}
        return {"ok": True, "courses": 0, "events": 0}

    df = pd.DataFrame(courses).copy()
    for col, default in [("tags", []), ("skills", []), ("desc", ""), ("title", ""), ("level", "BEGINNER")]:
        if col not in df.columns:
            df[col] = [default] * len(df)
    df["skills_list"] = df["skills"].apply(lambda x: x if isinstance(x, list) else [])
    df["tags_list"] = df["tags"].apply(lambda x: x if isinstance(x, list) else [])

    corpus = (
        df["title"].apply(_as_text)
        + " "
        + df["desc"].apply(_as_text)
        + " "
        + df["tags_list"].apply(_as_text)
        + " "
        + df["skills_list"].apply(_as_text)
        + " "
        + df["level"].apply(_as_text)
    )

    TFIDF = TfidfVectorizer(max_features=20000, ngram_range=(1, 2), stop_words="english")
    X = TFIDF.fit_transform(corpus)
    SIM_MATRIX = cosine_similarity(X, X)
    COURSES = df.reset_index(drop=True)

    ev_df = pd.DataFrame(events) if events else pd.DataFrame(columns=["user_id", "course_id", "event", "ts"])
    if not ev_df.empty:
        ev_df["weight"] = ev_df["event"].map(EVENT_WEIGHTS).fillna(1.0)
    EVENTS = ev_df

    # Compute popularity and item-item collaborative filtering co-occurrence
    pop: dict[str, float] = defaultdict(float)
    co: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    if not EVENTS.empty:
        for row in EVENTS.itertuples(index=False):
            pop[str(row.course_id)] += float(row.weight)

        user_courses = EVENTS.groupby("user_id")["course_id"].apply(lambda s: list(dict.fromkeys(s.astype(str)))).tolist()
        for cids in user_courses:
            for i, a in enumerate(cids):
                for j, b in enumerate(cids):
                    if i != j:
                        co[a][b] += 1.0

    # Normalize co-occurrence with cosine-like degree dampening
    norm_co: dict[str, dict[str, float]] = defaultdict(dict)
    for a, neighbors in co.items():
        for b, cnt in neighbors.items():
            denom = np.sqrt(max(pop.get(a, 1.0), 1.0) * max(pop.get(b, 1.0), 1.0))
            norm_co[a][b] = float(cnt / denom) if denom > 0 else 0.0

    CO_OCCUR = norm_co
    POPULARITY = dict(pop)
    return {"ok": True, "courses": len(COURSES), "events": len(EVENTS)}


def _load_seed_on_startup() -> None:
    candidates = [
    Path(__file__).resolve().parent / "seed-data.json",
    Path("seed-data.json"),
]
    for seed_path in candidates:
        if seed_path.exists():
            raw = json.loads(seed_path.read_text(encoding="utf-8"))
            courses = [
                {
                    "id": c["id"],
                    "title": c["title"],
                    "desc": c["desc"],
                    "level": c.get("level", "BEGINNER"),
                    "tags": c.get("tags", []),
                    "skills": c.get("skills", []),
                }
                for c in raw.get("courses", [])
            ]
            events = [
                {
                    "user_id": i["userId"],
                    "course_id": i["courseId"],
                    "event": i["event"],
                    "ts": i["ts"],
                }
                for i in raw.get("interactions", [])
            ]
            _rebuild_models(courses, events)
            return


_load_seed_on_startup()


@app.get("/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "courses": len(COURSES), "events": len(EVENTS)}


@app.post("/_load")
def load(payload: LoadPayload) -> dict[str, Any]:
    return _rebuild_models(payload.courses, payload.events)


def _content_scores_for(seed_id: str) -> dict[str, float]:
    if COURSES.empty or SIM_MATRIX is None:
        return {}
    matches = COURSES.index[COURSES["id"] == seed_id].tolist()
    if not matches:
        return {}
    ix = matches[0]
    sims = SIM_MATRIX[ix]
    return {
        str(COURSES.iloc[i]["id"]): float(sims[i])
        for i in range(len(COURSES))
        if str(COURSES.iloc[i]["id"]) != seed_id
    }


@app.get("/recommend/similar")
def recommend_similar(course_id: str, k: int = 12) -> dict[str, Any]:
    if COURSES.empty:
        return {"items": [], "scores": {}}

    content = _content_scores_for(course_id)
    cf = CO_OCCUR.get(course_id, {})
    combined: dict[str, float] = {}
    for cid in COURSES["id"].astype(str):
        if cid == course_id:
            continue
        combined[cid] = 0.72 * content.get(cid, 0.0) + 0.28 * cf.get(cid, 0.0)

    ranked = sorted(combined.items(), key=lambda x: x[1], reverse=True)[:k]
    return {
        "items": [cid for cid, _ in ranked],
        "scores": {cid: round(score, 4) for cid, score in ranked},
    }


@app.get("/recommend/user")
def recommend_user(user_id: str, k: int = 12) -> dict[str, Any]:
    if COURSES.empty:
        return {"source": "empty", "items": [], "reasons": {}}

    all_ids = COURSES["id"].astype(str).tolist()
    title_map = dict(zip(COURSES["id"].astype(str), COURSES["title"].astype(str)))

    user_events = (
        EVENTS[EVENTS["user_id"] == user_id]
        if (not EVENTS.empty and "user_id" in EVENTS.columns)
        else pd.DataFrame()
    )

    if user_events.empty:
        # Cold-start: rank by weighted popularity with level diversity
        ranked = sorted(all_ids, key=lambda cid: POPULARITY.get(cid, 0.0), reverse=True)[:k]
        return {
            "source": "cold-start-popularity",
            "items": ranked,
            "reasons": {cid: "Trending across the platform" for cid in ranked},
        }

    # Build user's interacted course set & seed weights
    seed_weights: dict[str, float] = defaultdict(float)
    for row in user_events.itertuples(index=False):
        seed_weights[str(row.course_id)] += float(row.weight)

    enrolled_or_seen = set(seed_weights.keys())
    max_pop = max(POPULARITY.values(), default=1.0) or 1.0

    scores: dict[str, float] = defaultdict(float)
    best_reason: dict[str, tuple[float, str]] = {}

    for cid in all_ids:
        if cid in enrolled_or_seen:
            continue
        content_contrib = 0.0
        cf_contrib = 0.0
        for seed_id, sw in seed_weights.items():
            c_sim = _content_scores_for(seed_id).get(cid, 0.0)
            cf_sim = CO_OCCUR.get(seed_id, {}).get(cid, 0.0)
            signal = sw * (0.55 * c_sim + 0.45 * cf_sim)
            content_contrib += sw * c_sim
            cf_contrib += sw * cf_sim
            if cid not in best_reason or signal > best_reason[cid][0]:
                label = "Learners also took after" if cf_sim > c_sim else "Similar skills to"
                best_reason[cid] = (signal, f"{label} {title_map.get(seed_id, seed_id)}")

        pop_prior = 0.15 * (POPULARITY.get(cid, 0.0) / max_pop)
        scores[cid] = 0.55 * content_contrib + 0.45 * cf_contrib + pop_prior

    ranked = sorted(scores.items(), key=lambda x: x[1], reverse=True)[:k]
    return {
        "source": "hybrid-cf-tfidf",
        "items": [cid for cid, _ in ranked],
        "reasons": {cid: best_reason[cid][1] for cid, _ in ranked if cid in best_reason},
    }


@app.post("/recommend/skillgap")
def recommend_skillgap(req: SkillGapRequest) -> dict[str, Any]:
    if COURSES.empty:
        return {"missing_skills": [], "items": []}

    user_set = {s.strip().lower() for s in req.user_skills if s.strip()}
    missing = [s for s in req.target_skills if s.strip().lower() not in user_set]
    missing_lower = {s.lower() for s in missing}

    if not missing_lower:
        return {"missing_skills": [], "items": []}

    max_pop = max(POPULARITY.values(), default=1.0) or 1.0
    scored: list[tuple[str, float, list[str]]] = []

    for row in COURSES.itertuples(index=False):
        c_skills = [str(s) for s in row.skills_list]
        covered = [s for s in c_skills if s.lower() in missing_lower]
        if not covered:
            continue
        pop_norm = POPULARITY.get(str(row.id), 0.0) / max_pop
        score = len(covered) * 2.0 + pop_norm
        scored.append((str(row.id), score, covered))

    scored.sort(key=lambda x: x[1], reverse=True)
    top = scored[: req.k]
    return {
        "missing_skills": missing,
        "items": [cid for cid, _, _ in top],
        "matched_skills": {cid: cov for cid, _, cov in top},
    }

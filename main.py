import json
import logging
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from groq import Groq
from pydantic import BaseModel, Field
from sentence_transformers import SentenceTransformer

load_dotenv()

app = FastAPI(title="Rudra Portfolio Chatbot API")
logger = logging.getLogger(__name__)

model = None


def get_model():
    global model
    if model is None:
        model = SentenceTransformer("all-MiniLM-L6-v2")
    return model


CHATBOT_DATA_URL = r"https://raw.githubusercontent.com/Rudra-G-23/Rudra-G-23.github.io/refs/heads/main/chatbot-data/data.json"
CHATBOT_DATA_PATH = Path(__file__).parent / "chatbot-data" / "data.json"
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")
DATA_REQUEST_TIMEOUT_SECONDS = 15


def load_chatbot_data():
    if CHATBOT_DATA_PATH.exists():
        with CHATBOT_DATA_PATH.open(encoding="utf-8") as data_file:
            return json.load(data_file)

    response = requests.get(CHATBOT_DATA_URL, timeout=DATA_REQUEST_TIMEOUT_SECONDS)
    response.raise_for_status()
    return response.json()


DATA = load_chatbot_data()


@lru_cache(maxsize=1)
def get_groq_client():
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY is not configured")
    return Groq(api_key=api_key)


class Query(BaseModel):
    question: str = Field(min_length=1, max_length=500)


def cosine_similarity(a, b):
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))


def search(query, top_k=3):
    query_embedding = get_model().encode(query)

    scores = []
    for item in DATA:
        try:
            emb = np.array(item["embedding"])
            score = cosine_similarity(query_embedding, emb)
            scores.append((score, item))
        except (KeyError, TypeError, ValueError) as error:
            logger.warning("Skipping invalid knowledge base entry: %s", error)
            continue

    scores.sort(reverse=True)

    return [item["text"] for score, item in scores[:top_k]]


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": GROQ_MODEL,
        "knowledge_base_entries": len(DATA),
        "groq_configured": bool(os.getenv("GROQ_API_KEY")),
    }


@app.post("/chat")
def chat(query: Query):
    try:
        groq_client = get_groq_client()
        context_chunks = search(query.question)
        context = "\n\n".join(context_chunks)

        prompt = f"""
You are a professional AI assistant representing Rudra Prasad Bhuyan.

Your job is to answer questions ONLY based on the provided context.

Rules:
- Do not add any information outside the context
- If answer is not found, say: "I don't have that information"
- Keep answers concise and recruiter-friendly
- Avoid repeating the same structure every time

Formatting Rules (IMPORTANT):
- If the question is about PROJECTS:
  - Use structured format:
    - Project Name
    - Short description (1–2 lines)
    - Tech stack
    - Link (if available)

- If the question is about EXPERIENCE / SKILLS:
  - Use simple bullet points
  - Add a short heading
  - Keep it brief (3–5 bullets max)
  - Do NOT force project-style formatting

- If the question is general:
  - Answer naturally in 2–4 lines

Tone:
- Professional
- Concise
- Recruiter-friendly
- Slight variation in wording each time

    Context:
    {context}

    Question:
    {query.question}
    """

        response = groq_client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            max_completion_tokens=400,
            temperature=0.5,
            reasoning_effort="low",
        )

        return {"answer": response.choices[0].message.content}

    except Exception as error:
        logger.exception("Chat request failed")
        raise HTTPException(
            status_code=503,
            detail="The assistant service is temporarily unavailable.",
        ) from error

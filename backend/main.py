
import os
import json
import requests

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

# Load .env file from backend folder
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

app = FastAPI(title="VoiceReport AI")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)


class ReportRequest(BaseModel):
    transcript: str


@app.get("/")
def home():
    return {
        "message": "VoiceReport AI is running"
    }


@app.post("/api/report")
def generate_report(data: ReportRequest):

    if not GROQ_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="Groq API key missing. Check backend/.env"
        )

    if not data.transcript.strip():
        raise HTTPException(
            status_code=400,
            detail="Please enter visit details"
        )

    prompt = f"""
You are an AI assistant that creates field visit reports.

Read the following visit note:

{data.transcript}

Return ONLY valid JSON with these exact fields:

{{
    "customer_name": "",
    "summary": "",
    "order_quantity": "",
    "payment_status": "",
    "next_action": ""
}}

Rules:
- Do not invent information.
- If information is missing, write "Not detected".
- Return valid JSON only.
"""

    try:
        response = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {GROQ_API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "openai/gpt-oss-20b",
                "messages": [
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                "temperature": 0.2
            },
            timeout=60
        )

        response.raise_for_status()

        result = response.json()["choices"][0]["message"]["content"]

        result = result.replace("```json", "").replace("```", "").strip()

        # Extract JSON if extra text is returned
        start = result.find("{")
        end = result.rfind("}")

        if start == -1 or end == -1:
            raise ValueError("JSON not found")

        result = result[start:end + 1]

        report = json.loads(result)

        return report

    except requests.exceptions.HTTPError as e:
        raise HTTPException(
            status_code=502,
            detail=f"Groq API error: {e.response.text}"
        )

    except requests.exceptions.RequestException as e:
        raise HTTPException(
            status_code=502,
            detail=f"Connection error: {str(e)}"
        )

    except (json.JSONDecodeError, KeyError, IndexError, ValueError):
        raise HTTPException(
            status_code=500,
            detail="AI returned an invalid report format"
        )

import os
import json
import math
from datetime import datetime, timedelta
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")


def build_schedule(subject, exam_date_str, daily_hours, level):
    """
    Build a day-by-day study schedule.
    - Distributes topics across available days
    - Ramps up intensity in the final 30% of days (closer to exam)
    - Final day is always a revision/mock test day
    """
    today = datetime.today().date()
    exam_date = datetime.strptime(exam_date_str, "%Y-%m-%d").date()
    total_days = (exam_date - today).days

    if total_days <= 0:
        return None, "Exam date must be in the future."

    topic_map = {
        "beginner": [
            "Core concepts & definitions",
            "Foundational theory & principles",
            "Basic problem-solving techniques",
            "Worked examples (easy)",
            "Textbook chapter 1–3 reading",
            "Introduction to key terminology",
            "Practice questions (beginner set)",
            "Mind-map key ideas",
            "Flashcard creation",
            "Concept summary notes",
            "Watch introductory video lectures",
            "Group the main topics into clusters",
            "Self-quiz on fundamentals",
        ],
        "intermediate": [
            "Review foundational concepts",
            "Intermediate theory deep-dive",
            "Solve medium-difficulty problems",
            "Past paper questions (topic-wise)",
            "Analyse common exam patterns",
            "Case studies & applied examples",
            "Compare and contrast key theories",
            "Timed practice sets (30 min each)",
            "Identify weak areas & revisit",
            "Chapter summary & annotations",
            "Practice under exam conditions",
            "Peer discussion / teaching back",
            "Formula sheet consolidation",
        ],
        "advanced": [
            "Advanced theory & edge cases",
            "Full past paper under timed conditions",
            "Critical analysis of complex problems",
            "Cross-topic integration questions",
            "Error analysis from previous attempts",
            "High-difficulty problem sets",
            "Synthesis notes across all chapters",
            "Speed drills on known-weak areas",
            "Examiner report review",
            "Predict & prep likely exam questions",
            "Final full mock exam",
            "Last-hour formula & concept recap",
            "Stress-test tricky topic variants",
        ],
    }

    topics = topic_map.get(level, topic_map["intermediate"])
    study_days = total_days

    build_end   = math.floor(study_days * 0.6)
    intense_end = math.floor(study_days * 0.9)

    schedule = []
    topic_index = 0

    for i in range(study_days):
        day_date = today + timedelta(days=i)
        day_num  = i + 1

        if i < build_end:
            phase       = "Build-Up"
            phase_color = "build"
            day_hours   = daily_hours
            tasks_per_day = max(1, round(daily_hours / 1.5))
        elif i < intense_end:
            phase       = "Intensive"
            phase_color = "intensive"
            day_hours   = min(daily_hours * 1.3, daily_hours + 2)
            tasks_per_day = max(2, round(day_hours / 1.2))
        else:
            phase       = "Revision"
            phase_color = "revision"
            day_hours   = daily_hours
            tasks_per_day = max(2, round(day_hours / 1.0))

        if i == study_days - 1:
            day_topics = [
                f"Full revision of all {subject} topics",
                "Review your notes and formula sheets",
                "Final mock questions under exam conditions",
                "Rest well — you're ready!",
            ]
            phase       = "Exam Eve"
            phase_color = "exam"
            day_hours   = min(daily_hours, 3)
        else:
            day_topics = []
            for _ in range(tasks_per_day):
                day_topics.append(f"{topics[topic_index % len(topics)]} — {subject}")
                topic_index += 1

        schedule.append({
            "day":        day_num,
            "date":       day_date.strftime("%A, %d %b %Y"),
            "date_iso":   day_date.isoformat(),
            "phase":      phase,
            "phase_color":phase_color,
            "hours":      round(day_hours, 1),
            "topics":     day_topics,
            "completed":  False,
        })

    return schedule, None


def get_gemini_tips(subject, level, days_available):
    """Call Gemini 2.0 Flash to get 4 specific, actionable study tips."""
    if not GEMINI_API_KEY:
        return [
            "Add your GEMINI_API_KEY to the .env file to unlock AI-powered tips.",
            "Break your subject into small daily chunks — consistency beats cramming.",
            "Use active recall (flashcards, practice questions) over passive re-reading.",
            "Review yesterday's material for 10 minutes before starting new content.",
        ]

    prompt = f"""You are an expert academic coach. A {level}-level student is studying "{subject}" 
and has {days_available} days until their exam.

Give exactly 4 specific, actionable, practical study tips tailored to:
- Subject: {subject}
- Level: {level}
- Days available: {days_available}

Format your response as a JSON array of exactly 4 strings. Each tip should be 1-2 sentences, 
concrete and specific to this subject and level. No preamble, no markdown — only the JSON array.

Example format:
["Tip one here.", "Tip two here.", "Tip three here.", "Tip four here."]"""

    try:
        from google import genai as google_genai
        client = google_genai.Client(api_key=GEMINI_API_KEY)
        response = client.models.generate_content(
            model="gemini-2.0-flash",
            contents=prompt,
        )
        raw = response.text.strip()

        # Strip markdown code fences if present
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        raw = raw.strip()

        tips = json.loads(raw)
        if isinstance(tips, list) and len(tips) >= 1:
            return tips[:5]
        return [raw]

    except Exception as e:
        return [
            f"AI tips unavailable ({str(e)[:80]}).",
            "Try the Pomodoro technique: 25 min focused study, 5 min break.",
            "Teach the concept to someone else — it reveals gaps fast.",
            "Write practice questions from memory before checking your notes.",
        ]


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/generate-plan", methods=["POST"])
def generate_plan():
    data = request.get_json()

    subject     = data.get("subject", "").strip()
    exam_date   = data.get("exam_date", "").strip()
    daily_hours = float(data.get("daily_hours", 2))
    level       = data.get("level", "intermediate").strip().lower()

    if not subject:
        return jsonify({"error": "Subject name is required."}), 400
    if not exam_date:
        return jsonify({"error": "Exam date is required."}), 400
    if daily_hours < 0.5 or daily_hours > 16:
        return jsonify({"error": "Daily hours must be between 0.5 and 16."}), 400
    if level not in ("beginner", "intermediate", "advanced"):
        return jsonify({"error": "Level must be beginner, intermediate, or advanced."}), 400

    try:
        exam_dt   = datetime.strptime(exam_date, "%Y-%m-%d").date()
        days_left = (exam_dt - datetime.today().date()).days
        if days_left <= 0:
            return jsonify({"error": "Exam date must be a future date."}), 400
    except ValueError:
        return jsonify({"error": "Invalid exam date format."}), 400

    schedule, err = build_schedule(subject, exam_date, daily_hours, level)
    if err:
        return jsonify({"error": err}), 400

    tips = get_gemini_tips(subject, level, days_left)

    total_topics = sum(len(day["topics"]) for day in schedule)
    total_hours  = sum(day["hours"] for day in schedule)

    return jsonify({
        "subject":           subject,
        "exam_date":         exam_dt.strftime("%A, %d %b %Y"),
        "days_until_exam":   days_left,
        "level":             level,
        "daily_hours":       daily_hours,
        "total_study_hours": round(total_hours, 1),
        "total_topics":      total_topics,
        "schedule":          schedule,
        "tips":              tips,
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)

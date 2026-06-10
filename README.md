# ⚡ StudyForge — AI-Powered Study Planner

> A full-stack web application that generates personalised, day-by-day study schedules and AI-powered study tips using the Gemini 2.0 Flash API.

![StudyForge Screenshot](screenshot.png)
*(Add a screenshot after running the app)*

---

## ✨ Features

- **Smart Schedule Generation** — distributes study tasks across available days in three phases: Build-Up → Intensive → Revision → Exam Eve
- **AI Study Tips** — Gemini 2.0 Flash generates 4 subject-specific, level-aware study tips per plan
- **Knowledge Level Adaptation** — different topic pools and task densities for Beginner, Intermediate, and Advanced learners
- **Interactive Progress Tracking** — check off tasks as you complete them; progress persists across sessions via `localStorage`
- **Live Progress Bar** — shows % of plan completed, updates instantly on every checkbox
- **Accordion Schedule** — day-by-day plan with phase badges (Build-Up / Intensive / Revision / Exam Eve), collapsible rows, and auto-open for today
- **Responsive Dark UI** — clean, professional interface built with Inter + Syne fonts; works on mobile and desktop

---

## 🛠 Tech Stack

| Layer     | Technology                        |
|-----------|-----------------------------------|
| Frontend  | HTML5, CSS3, Vanilla JavaScript   |
| Backend   | Python 3.11+, Flask 3.0           |
| AI        | Google Gemini 2.0 Flash API       |
| Storage   | Browser `localStorage`            |
| Config    | `python-dotenv`                   |

---

## 📁 Project Structure

```
study-planner/
├── app.py                  # Flask backend — routes, schedule logic, Gemini API
├── requirements.txt        # Python dependencies
├── .env.example            # Environment variable template
├── .env                    # Your secrets (not committed)
├── README.md
├── templates/
│   └── index.html          # Main HTML template
└── static/
    ├── css/
    │   └── style.css       # Full stylesheet
    └── js/
        └── app.js          # Frontend logic
```

---

## 🚀 Setup & Installation

### 1. Clone the repository

```bash
git clone https://github.com/mar-formanite/studyforge.git
cd studyforge
```

### 2. Create and activate a virtual environment

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python3 -m venv venv
source venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure your Gemini API key

```bash
cp .env.example .env
```

Open `.env` and replace `your_gemini_api_key_here` with your actual key.
Get a free API key at: [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)

### 5. Run the app

```bash
python app.py
```

Open your browser at: **http://localhost:5000**

---

## 🔑 API Key Note

The app works without a Gemini API key — it will show fallback study tips. To unlock personalised AI tips, add your `GEMINI_API_KEY` to the `.env` file.

---

## 🧠 How the Schedule Logic Works

1. **Days available** = today → exam date (every day is a study day)
2. **Phase allocation:**
   - First 60% of days → **Build-Up** (normal hours, foundational topics)
   - Next 30% of days → **Intensive** (hours capped at +30%, harder topics)
   - Final 10% of days → **Revision** (consolidation, practice papers)
   - Last day → **Exam Eve** (capped at 3h, light review only)
3. **Topic density** scales with phase intensity and daily hours
4. **Topics are cycled** from a level-appropriate pool (Beginner / Intermediate / Advanced)

---

## 👩‍💻 Built By

**Maryam Rasheed**  
CS Graduate — Forman Christian College University (FCCU), Lahore, Pakistan  
📧 rasheedmaryam49@gmail.com  
🐙 [github.com/mar-formanite](https://github.com/mar-formanite)

'use strict';

/* ── State ─────────────────────────────────────────── */
let currentPlanKey = null;   // localStorage key for this plan
let totalTopics    = 0;
let completedCount = 0;

/* ── DOM refs ───────────────────────────────────────── */
const subjectInput   = document.getElementById('subject');
const examDateInput  = document.getElementById('exam_date');
const dailyHours     = document.getElementById('daily_hours');
const hoursDisplay   = document.getElementById('hours-display');
const generateBtn    = document.getElementById('generate-btn');
const btnText        = generateBtn.querySelector('.btn-text');
const btnLoader      = document.getElementById('btn-loader');
const errorMsg       = document.getElementById('error-msg');
const inputSection   = document.getElementById('input-section');
const resultsSection = document.getElementById('results-section');

/* ── Set min date to tomorrow ───────────────────────── */
(function setMinDate() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  examDateInput.min = tomorrow.toISOString().split('T')[0];
})();

/* ── Range slider display ───────────────────────────── */
dailyHours.addEventListener('input', () => {
  hoursDisplay.textContent = dailyHours.value + 'h';
});

/* ── Level selector ─────────────────────────────────── */
let selectedLevel = 'intermediate';
document.querySelectorAll('.level-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.level-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedLevel = btn.dataset.level;
  });
});

/* ── Generate Plan ───────────────────────────────────── */
generateBtn.addEventListener('click', async () => {
  const subject    = subjectInput.value.trim();
  const examDate   = examDateInput.value;
  const hours      = parseFloat(dailyHours.value);
  errorMsg.textContent = '';

  if (!subject) { showError('Please enter a subject name.'); return; }
  if (!examDate) { showError('Please pick an exam date.'); return; }

  setLoading(true);

  try {
    const res = await fetch('/generate-plan', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subject,
        exam_date:   examDate,
        daily_hours: hours,
        level:       selectedLevel,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      showError(data.error || 'Something went wrong. Please try again.');
      setLoading(false);
      return;
    }

    renderResults(data);
  } catch (err) {
    showError('Network error — make sure the Flask server is running on port 5000.');
  } finally {
    setLoading(false);
  }
});

/* ── Render full results ─────────────────────────────── */
function renderResults(data) {
  // Stats
  document.getElementById('stat-days').textContent   = data.days_until_exam;
  document.getElementById('stat-hours').textContent  = data.total_study_hours + 'h';
  document.getElementById('stat-topics').textContent = data.total_topics;
  document.getElementById('stat-level').textContent  =
    data.level.charAt(0).toUpperCase() + data.level.slice(1);

  // Tips
  const tipsList = document.getElementById('tips-list');
  tipsList.innerHTML = '';
  document.getElementById('tips-subject-label').textContent =
    `Personalised AI advice for ${data.subject}`;
  data.tips.forEach((tip, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="tip-num">0${i + 1}</span><span>${escHtml(tip)}</span>`;
    tipsList.appendChild(li);
  });

  // Build localStorage key from subject + exam date
  currentPlanKey = `studyforge_${slugify(data.subject)}_${data.schedule[0]?.date_iso || 'plan'}`;

  // Load saved progress
  const saved = loadProgress(currentPlanKey);

  // Build schedule
  totalTopics    = data.total_topics;
  completedCount = 0;
  const container = document.getElementById('schedule-container');
  container.innerHTML = '';

  data.schedule.forEach((day, dIdx) => {
    const dayEl = document.createElement('div');
    dayEl.className = 'day-row';
    dayEl.dataset.day = dIdx;

    const topicsHtml = day.topics.map((topic, tIdx) => {
      const key     = `${dIdx}-${tIdx}`;
      const isDone  = saved[key] === true;
      if (isDone) completedCount++;
      return `
        <div class="topic-item ${isDone ? 'done' : ''}" data-key="${key}">
          <input type="checkbox" class="topic-cb" id="cb-${key}"
            data-day="${dIdx}" data-topic="${tIdx}" ${isDone ? 'checked' : ''} />
          <label class="topic-text" for="cb-${key}">${escHtml(topic)}</label>
        </div>`;
    }).join('');

    const allDone = day.topics.every((_, tIdx) => saved[`${dIdx}-${tIdx}`] === true);
    if (allDone && day.topics.length > 0) dayEl.classList.add('completed-day');

    dayEl.innerHTML = `
      <div class="day-header">
        <span class="day-badge ${day.phase_color}">${escHtml(day.phase)}</span>
        <div class="day-meta">
          <span class="day-date">Day ${day.day} — ${escHtml(day.date)}</span>
          <span class="day-info">${day.topics.length} task${day.topics.length !== 1 ? 's' : ''}</span>
        </div>
        <span class="day-hours">${day.hours}h</span>
        <span class="day-toggle">▼</span>
      </div>
      <div class="day-body">${topicsHtml}</div>`;

    container.appendChild(dayEl);
  });

  // Attach accordion toggles
  container.querySelectorAll('.day-header').forEach(hdr => {
    hdr.addEventListener('click', () => {
      hdr.closest('.day-row').classList.toggle('open');
    });
  });

  // Attach checkbox listeners
  container.querySelectorAll('.topic-cb').forEach(cb => {
    cb.addEventListener('change', () => handleCheck(cb, data));
  });

  // Open today's day automatically
  openTodayRow(container, data.schedule);

  updateProgress();

  // Show results, hide form
  inputSection.style.display     = 'none';
  resultsSection.style.display   = 'flex';
  resultsSection.style.flexDirection = 'column';
  resultsSection.style.gap       = '1.5rem';
  resultsSection.classList.add('fade-in');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Open the row for today (or day 1 if past) ──────── */
function openTodayRow(container, schedule) {
  const todayStr = new Date().toISOString().split('T')[0];
  let targetIdx = 0;

  schedule.forEach((day, i) => {
    if (day.date_iso === todayStr) targetIdx = i;
  });

  const rows = container.querySelectorAll('.day-row');
  if (rows[targetIdx]) rows[targetIdx].classList.add('open');
}

/* ── Checkbox handler ────────────────────────────────── */
function handleCheck(cb, data) {
  const key      = cb.closest('.topic-item').dataset.key;
  const topicEl  = cb.closest('.topic-item');
  const dayIdx   = parseInt(cb.dataset.day);
  const dayRow   = cb.closest('.day-row');

  if (cb.checked) {
    completedCount++;
    topicEl.classList.add('done');
  } else {
    completedCount = Math.max(0, completedCount - 1);
    topicEl.classList.remove('done');
  }

  // Save state
  const progress = loadProgress(currentPlanKey);
  progress[key]  = cb.checked;
  saveProgress(currentPlanKey, progress);

  // Mark entire day as done if all tasks checked
  const dayCbs     = dayRow.querySelectorAll('.topic-cb');
  const allChecked = [...dayCbs].every(c => c.checked);
  dayRow.classList.toggle('completed-day', allChecked);

  updateProgress();
}

/* ── Progress bar ────────────────────────────────────── */
function updateProgress() {
  const pct      = totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;
  document.getElementById('progress-fill').style.width = pct + '%';
  document.getElementById('progress-pct').textContent  = pct + '%';
  document.getElementById('progress-sub').textContent  =
    `${completedCount} of ${totalTopics} tasks completed`;
}

/* ── Expand all / Reset ─────────────────────────────── */
document.getElementById('expand-all-btn').addEventListener('click', function () {
  const rows  = document.querySelectorAll('.day-row');
  const allOpen = [...rows].every(r => r.classList.contains('open'));
  rows.forEach(r => r.classList.toggle('open', !allOpen));
  this.textContent = allOpen ? 'Expand All' : 'Collapse All';
});

document.getElementById('reset-btn').addEventListener('click', () => {
  if (!confirm('Reset all progress for this plan?')) return;
  if (currentPlanKey) localStorage.removeItem(currentPlanKey);

  document.querySelectorAll('.topic-cb').forEach(cb => {
    cb.checked = false;
    cb.closest('.topic-item').classList.remove('done');
  });
  document.querySelectorAll('.day-row').forEach(r => r.classList.remove('completed-day'));
  completedCount = 0;
  updateProgress();
});

/* ── New plan button ─────────────────────────────────── */
document.getElementById('new-plan-btn').addEventListener('click', () => {
  resultsSection.style.display = 'none';
  inputSection.style.display   = 'block';
  currentPlanKey = null;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ── localStorage helpers ────────────────────────────── */
function loadProgress(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch { return {}; }
}
function saveProgress(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
}

/* ── Utilities ───────────────────────────────────────── */
function showError(msg) {
  errorMsg.textContent = '⚠ ' + msg;
}
function setLoading(on) {
  generateBtn.disabled    = on;
  btnText.style.display   = on ? 'none' : 'inline';
  btnLoader.style.display = on ? 'flex' : 'none';
}
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

const STORAGE_KEY = "examforge_bank_v1";

const SAMPLE_BANK = [
  {
    id: 1,
    question: "Which HTML element is used to include an external JavaScript file?",
    options: ["<javascript>", "<script>", "<js>", "<link>"],
    correct: 1
  },
  {
    id: 2,
    question: "Which CSS layout system is best suited for two-dimensional rows and columns?",
    options: ["Flexbox", "CSS Grid", "Float", "Inline-Block"],
    correct: 1
  },
  {
    id: 3,
    question: "Which method converts a JavaScript object into a JSON string?",
    options: ["JSON.parse()", "JSON.stringify()", "JSON.encode()", "JSON.toText()"],
    correct: 1
  },
  {
    id: 4,
    question: "Which status code indicates a newly created resource in HTTP?",
    options: ["200 OK", "201 Created", "204 No Content", "400 Bad Request"],
    correct: 1
  }
];

let questionBank = readStoredBank();
let activeIdx = 0;
let selectedAnswers = [];
let secondsLeft = 120;
let clockTimer = null;
let countdownTimer = null;

function readStoredBank() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch (err) {
      console.error("Failed to parse saved questions:", err);
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_BANK));
  return [...SAMPLE_BANK];
}

function saveBankToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(questionBank));
}

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

/* Clock */
function runClock() {
  const el = document.getElementById("clockBox");
  const tick = () => {
    el.textContent = new Date().toLocaleTimeString();
  };
  tick();
  clockTimer = setInterval(tick, 1000);
}

/* Tabs */
function openTab(tabName) {
  const examSection = document.getElementById("examSection");
  const crudSection = document.getElementById("crudSection");
  const tabExam = document.getElementById("tabExam");
  const tabCrud = document.getElementById("tabCrud");

  if (tabName === "exam") {
    examSection.classList.remove("hidden");
    crudSection.classList.add("hidden");
    tabExam.classList.add("active");
    tabCrud.classList.remove("active");
    resetExam();
  } else {
    clearInterval(countdownTimer);
    crudSection.classList.remove("hidden");
    examSection.classList.add("hidden");
    tabCrud.classList.add("active");
    tabExam.classList.remove("active");
    drawQuestionBank();
  }
}

/* Exam Flow */
function startExam() {
  if (questionBank.length === 0) {
    document.getElementById("answerForm").innerHTML = "<p>No questions found. Add questions in Question CRUD.</p>";
    return;
  }
  drawQuestion();
  drawSheet();
  runCountdown();
}

function drawQuestion() {
  const item = questionBank[activeIdx];
  const form = document.getElementById("answerForm");

  document.getElementById("qProgressLabel").textContent =
    `Question ${activeIdx + 1} of ${questionBank.length}`;

  const pct = ((activeIdx + 1) / questionBank.length) * 100;
  document.getElementById("progressFill").style.width = `${pct}%`;

  form.innerHTML = `
    <h3>Q${activeIdx + 1}. ${escapeText(item.question)}</h3>
    ${item.options
      .map(
        (opt, i) => `
      <label class="choice-label">
        <input
          type="radio"
          name="choice"
          value="${i}"
          ${selectedAnswers[activeIdx] === i ? "checked" : ""}
          onchange="recordChoice(${i})"
        />
        <span>${escapeText(opt)}</span>
      </label>
    `
      )
      .join("")}
  `;

  document.getElementById("btnPrev").disabled = activeIdx === 0;
  document.getElementById("btnNext").disabled = activeIdx === questionBank.length - 1;
  drawSheet();
}

function recordChoice(optIndex) {
  selectedAnswers[activeIdx] = optIndex;
  drawSheet();
}

function goPrev() {
  if (activeIdx > 0) {
    activeIdx--;
    drawQuestion();
  }
}

function goNext() {
  if (activeIdx < questionBank.length - 1) {
    activeIdx++;
    drawQuestion();
  }
}

function jumpTo(idx) {
  activeIdx = idx;
  drawQuestion();
}

function drawSheet() {
  const grid = document.getElementById("sheetGrid");
  grid.innerHTML = questionBank
    .map((_, i) => {
      const done = selectedAnswers[i] !== undefined;
      const current = i === activeIdx;
      return `
        <button
          type="button"
          class="sheet-btn ${done ? "answered" : ""} ${current ? "active-q" : ""}"
          onclick="jumpTo(${i})"
        >
          ${i + 1}
        </button>
      `;
    })
    .join("");
}

function runCountdown() {
  clearInterval(countdownTimer);
  renderCountdown();
  countdownTimer = setInterval(() => {
    secondsLeft--;
    renderCountdown();
    if (secondsLeft <= 0) {
      clearInterval(countdownTimer);
      finishExam();
    }
  }, 1000);
}

function renderCountdown() {
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  document.getElementById("countdownBox").textContent =
    `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function finishExam() {
  clearInterval(countdownTimer);
  let correctCount = 0;

  const cardsHtml = questionBank
    .map((q, i) => {
      const picked = selectedAnswers[i];
      const isRight = picked === q.correct;
      if (isRight) correctCount++;

      return `
        <div class="breakdown-card ${isRight ? "ok" : "bad"}">
          <p><strong>Q${i + 1}. ${escapeText(q.question)}</strong></p>
          <p style="margin-top: 5px; font-size: 0.88rem;">
            Your Selection: <strong>${picked !== undefined ? escapeText(q.options[picked]) : "Skipped"}</strong>
          </p>
          <p style="margin-top: 3px; font-size: 0.88rem; color: #15803d;">
            Correct Answer: <strong>${escapeText(q.options[q.correct])}</strong>
          </p>
        </div>
      `;
    })
    .join("");

  const accuracy = Math.round((correctCount / questionBank.length) * 100);
  document.getElementById("quizRunner").classList.add("hidden");
  document.getElementById("resultSection").classList.remove("hidden");
  document.getElementById("finalScore").textContent = `${correctCount} / ${questionBank.length}`;
  document.getElementById("finalStatus").textContent =
    `Score: ${accuracy}% — ${accuracy >= 50 ? "Passed" : "Needs Review"}`;
  document.getElementById("breakdownList").innerHTML = cardsHtml;
}

function resetExam() {
  activeIdx = 0;
  selectedAnswers = [];
  secondsLeft = Math.max(60, questionBank.length * 30);
  document.getElementById("resultSection").classList.add("hidden");
  document.getElementById("quizRunner").classList.remove("hidden");
  startExam();
}

/* CRUD Logic */
function saveQuestionItem(event) {
  event.preventDefault();

  const editIdVal = document.getElementById("editingQuestionId").value;
  const questionVal = document.getElementById("inputQuestion").value.trim();
  const optionsArr = [
    document.getElementById("choice0").value.trim(),
    document.getElementById("choice1").value.trim(),
    document.getElementById("choice2").value.trim(),
    document.getElementById("choice3").value.trim()
  ];
  const correctIdx = parseInt(document.getElementById("selectCorrect").value, 10);

  if (editIdVal) {
    const idx = questionBank.findIndex((q) => q.id === Number(editIdVal));
    if (idx !== -1) {
      questionBank[idx] = {
        id: Number(editIdVal),
        question: questionVal,
        options: optionsArr,
        correct: correctIdx
      };
    }
  } else {
    questionBank.push({
      id: Date.now(),
      question: questionVal,
      options: optionsArr,
      correct: correctIdx
    });
  }

  saveBankToStorage();
  clearEditor();
  drawQuestionBank();
}

function beginEdit(id) {
  const target = questionBank.find((q) => q.id === id);
  if (!target) return;

  document.getElementById("editingQuestionId").value = target.id;
  document.getElementById("inputQuestion").value = target.question;
  document.getElementById("choice0").value = target.options[0];
  document.getElementById("choice1").value = target.options[1];
  document.getElementById("choice2").value = target.options[2];
  document.getElementById("choice3").value = target.options[3];
  document.getElementById("selectCorrect").value = target.correct;

  document.getElementById("editorHeading").textContent = "Update Question";
  document.getElementById("btnSaveQuestion").textContent = "Save Changes";
  document.getElementById("btnCancelEdit").classList.remove("hidden");
}

function removeQuestion(id) {
  if (questionBank.length <= 1) {
    alert("Keep at least one question in the bank.");
    return;
  }
  if (confirm("Remove this question?")) {
    questionBank = questionBank.filter((q) => q.id !== id);
    saveBankToStorage();
    drawQuestionBank();
  }
}

function clearEditor() {
  document.getElementById("questionEditorForm").reset();
  document.getElementById("editingQuestionId").value = "";
  document.getElementById("editorHeading").textContent = "Create Question";
  document.getElementById("btnSaveQuestion").textContent = "Add Question";
  document.getElementById("btnCancelEdit").classList.add("hidden");
}

function restoreSampleBank() {
  if (confirm("Reset question bank to default sample questions?")) {
    questionBank = [...SAMPLE_BANK];
    saveBankToStorage();
    clearEditor();
    drawQuestionBank();
  }
}

function drawQuestionBank() {
  const term = document.getElementById("bankSearch").value.trim().toLowerCase();
  const container = document.getElementById("bankContainer");
  const matches = questionBank.filter((q) => q.question.toLowerCase().includes(term));

  if (matches.length === 0) {
    container.innerHTML = `<p class="panel-sub">No matching questions found.</p>`;
    return;
  }

  container.innerHTML = matches
    .map(
      (q, i) => `
    <div class="bank-row">
      <div>
        <p><strong>${i + 1}. ${escapeText(q.question)}</strong></p>
        <p class="bank-ans">Answer: ${escapeText(q.options[q.correct])}</p>
      </div>
      <div class="bank-btns">
        <button type="button" class="btn btn-ghost btn-compact" onclick="beginEdit(${q.id})">Edit</button>
        <button type="button" class="btn btn-remove btn-compact" onclick="removeQuestion(${q.id})">Delete</button>
      </div>
    </div>
  `
    )
    .join("");
}

runClock();
startExam();
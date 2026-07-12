const expressionEl = document.getElementById("expression");
const resultEl = document.getElementById("result");
const statusEl = document.getElementById("status");
const historyListEl = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history");
const equalsBtn = document.querySelector('[data-action="equals"]');

let firstOperand = null;
let operator = null;
let currentInput = "0";
let awaitingSecondOperand = false;

const operatorSymbols = {
  add: "+",
  subtract: "−",
  multiply: "×",
  divide: "÷",
};

function updateDisplay() {
  resultEl.textContent = currentInput;
  expressionEl.textContent =
    firstOperand !== null && operator
      ? `${firstOperand} ${operatorSymbols[operator]}`
      : "";
}

function setStatus(message) {
  statusEl.textContent = message || "";
}

function inputDigit(digit) {
  if (awaitingSecondOperand) {
    currentInput = digit;
    awaitingSecondOperand = false;
  } else {
    currentInput = currentInput === "0" ? digit : currentInput + digit;
  }
}

function inputDecimal() {
  if (awaitingSecondOperand) {
    currentInput = "0.";
    awaitingSecondOperand = false;
    return;
  }
  if (!currentInput.includes(".")) {
    currentInput += ".";
  }
}

function clearAll() {
  firstOperand = null;
  operator = null;
  currentInput = "0";
  awaitingSecondOperand = false;
  setStatus("");
}

function backspace() {
  if (awaitingSecondOperand) return;
  currentInput = currentInput.length > 1 ? currentInput.slice(0, -1) : "0";
}

function inputPercent() {
  currentInput = (parseFloat(currentInput) / 100).toString();
}

function handleOperator(nextOperator) {
  const inputValue = parseFloat(currentInput);

  if (operator && awaitingSecondOperand) {
    operator = nextOperator;
    return;
  }

  if (firstOperand === null) {
    firstOperand = inputValue;
    operator = nextOperator;
    awaitingSecondOperand = true;
  } else if (operator) {
    // Chain: resolve pending operation via server before continuing.
    handleEquals(() => {
      operator = nextOperator;
      awaitingSecondOperand = true;
      updateDisplay();
    });
    return;
  }
}

async function handleEquals(after) {
  if (operator === null || awaitingSecondOperand) return;

  const a = firstOperand;
  const b = parseFloat(currentInput);

  setStatus("계산 중...");
  equalsBtn.disabled = true;

  try {
    const res = await fetch("/api/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ a, b, operator }),
    });
    const data = await res.json();

    if (!res.ok) {
      setStatus(data.error || "오류가 발생했습니다");
      currentInput = "Error";
      firstOperand = null;
      operator = null;
      awaitingSecondOperand = false;
    } else {
      currentInput = String(data.result);
      firstOperand = data.result;
      operator = null;
      awaitingSecondOperand = false;
      setStatus("");
      renderHistory(data.history);
    }
  } catch (err) {
    setStatus("서버에 연결할 수 없습니다");
  } finally {
    equalsBtn.disabled = false;
    updateDisplay();
    if (after) after();
  }
}

function renderHistory(history) {
  historyListEl.innerHTML = "";

  if (!history || history.length === 0) {
    historyListEl.innerHTML = '<li class="history-empty">아직 계산 기록이 없습니다</li>';
    return;
  }

  for (const entry of history) {
    const li = document.createElement("li");
    li.innerHTML = `<div class="expr">${entry.expression}</div><div class="res">= ${entry.result}</div>`;
    historyListEl.appendChild(li);
  }
}

async function loadHistory() {
  try {
    const res = await fetch("/api/history");
    const history = await res.json();
    renderHistory(history);
  } catch {
    renderHistory([]);
  }
}

async function clearHistory() {
  try {
    await fetch("/api/history", { method: "DELETE" });
    renderHistory([]);
  } catch {
    setStatus("기록 삭제에 실패했습니다");
  }
}

document.querySelector(".buttons").addEventListener("click", (event) => {
  const target = event.target;
  if (!target.classList.contains("btn")) return;

  const { value, action } = target.dataset;

  if (value !== undefined) {
    if (value === ".") {
      inputDecimal();
    } else {
      inputDigit(value);
    }
    updateDisplay();
  } else if (action) {
    switch (action) {
      case "clear":
        clearAll();
        updateDisplay();
        break;
      case "backspace":
        backspace();
        updateDisplay();
        break;
      case "percent":
        inputPercent();
        updateDisplay();
        break;
      case "equals":
        handleEquals();
        break;
      default:
        handleOperator(action);
        updateDisplay();
        break;
    }
  }
});

clearHistoryBtn.addEventListener("click", clearHistory);

document.addEventListener("keydown", (event) => {
  const { key } = event;

  if (/^[0-9]$/.test(key)) {
    inputDigit(key);
  } else if (key === ".") {
    inputDecimal();
  } else if (key === "+") {
    handleOperator("add");
  } else if (key === "-") {
    handleOperator("subtract");
  } else if (key === "*") {
    handleOperator("multiply");
  } else if (key === "/") {
    event.preventDefault();
    handleOperator("divide");
  } else if (key === "Enter" || key === "=") {
    handleEquals();
    return;
  } else if (key === "Backspace") {
    backspace();
  } else if (key === "Escape") {
    clearAll();
  } else {
    return;
  }

  updateDisplay();
});

updateDisplay();
loadHistory();

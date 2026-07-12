const expressionEl = document.getElementById("expression");
const resultEl = document.getElementById("result");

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
      ? `${formatNumber(firstOperand)} ${operatorSymbols[operator]}`
      : "";
}

function formatNumber(value) {
  return Number(value.toString()).toLocaleString("ko-KR", {
    maximumFractionDigits: 10,
  });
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
}

function backspace() {
  if (awaitingSecondOperand) return;
  currentInput = currentInput.length > 1 ? currentInput.slice(0, -1) : "0";
}

function toggleSign() {
  currentInput = (parseFloat(currentInput) * -1).toString();
}

function inputPercent() {
  currentInput = (parseFloat(currentInput) / 100).toString();
}

function compute(a, b, op) {
  switch (op) {
    case "add":
      return a + b;
    case "subtract":
      return a - b;
    case "multiply":
      return a * b;
    case "divide":
      return b === 0 ? NaN : a / b;
    default:
      return b;
  }
}

function handleOperator(nextOperator) {
  const inputValue = parseFloat(currentInput);

  if (operator && awaitingSecondOperand) {
    operator = nextOperator;
    return;
  }

  if (firstOperand === null) {
    firstOperand = inputValue;
  } else if (operator) {
    const result = compute(firstOperand, inputValue, operator);
    firstOperand = result;
    currentInput = Number.isNaN(result) ? "Error" : String(result);
  }

  operator = nextOperator;
  awaitingSecondOperand = true;
}

function handleEquals() {
  const inputValue = parseFloat(currentInput);
  if (operator === null || awaitingSecondOperand) return;

  const result = compute(firstOperand, inputValue, operator);
  currentInput = Number.isNaN(result) ? "Error" : String(result);
  firstOperand = null;
  operator = null;
  awaitingSecondOperand = false;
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
  } else if (action) {
    switch (action) {
      case "clear":
        clearAll();
        break;
      case "backspace":
        backspace();
        break;
      case "percent":
        inputPercent();
        break;
      case "equals":
        handleEquals();
        break;
      default:
        handleOperator(action);
        break;
    }
  }

  updateDisplay();
});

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

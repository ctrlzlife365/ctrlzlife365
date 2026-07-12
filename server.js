const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const HISTORY_FILE = path.join(__dirname, "data", "history.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "dynamic")));

function readHistory() {
  try {
    return JSON.parse(fs.readFileSync(HISTORY_FILE, "utf-8"));
  } catch {
    return [];
  }
}

function writeHistory(history) {
  fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));
}

function compute(a, b, operator) {
  switch (operator) {
    case "add":
      return a + b;
    case "subtract":
      return a - b;
    case "multiply":
      return a * b;
    case "divide":
      return b === 0 ? null : a / b;
    default:
      return null;
  }
}

const OPERATOR_SYMBOLS = {
  add: "+",
  subtract: "−",
  multiply: "×",
  divide: "÷",
};

app.post("/api/calculate", (req, res) => {
  const { a, b, operator } = req.body;

  if (typeof a !== "number" || typeof b !== "number" || !OPERATOR_SYMBOLS[operator]) {
    return res.status(400).json({ error: "Invalid request body" });
  }

  const result = compute(a, b, operator);

  if (result === null || Number.isNaN(result)) {
    return res.status(400).json({ error: "0으로 나눌 수 없습니다" });
  }

  const entry = {
    expression: `${a} ${OPERATOR_SYMBOLS[operator]} ${b}`,
    result,
    timestamp: new Date().toISOString(),
  };

  const history = readHistory();
  history.unshift(entry);
  writeHistory(history.slice(0, 50));

  res.json({ result, history: readHistory() });
});

app.get("/api/history", (req, res) => {
  res.json(readHistory());
});

app.delete("/api/history", (req, res) => {
  writeHistory([]);
  res.json([]);
});

app.listen(PORT, () => {
  console.log(`Calculator server running at http://localhost:${PORT}`);
});

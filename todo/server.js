const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.TODO_PORT || process.env.PORT || 3001;
const TASKS_FILE = path.join(__dirname, "data", "tasks.json");

const CATEGORIES = ["업무", "개인", "공부", "기타"];
const PRIORITIES = ["low", "medium", "high"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function readTasks() {
  try {
    return JSON.parse(fs.readFileSync(TASKS_FILE, "utf-8"));
  } catch {
    return [];
  }
}

function writeTasks(tasks) {
  fs.mkdirSync(path.dirname(TASKS_FILE), { recursive: true });
  fs.writeFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2));
}

function sortByOrder(tasks) {
  return [...tasks].sort((a, b) => a.order - b.order);
}

function isValidDueDate(dueDate) {
  return dueDate === null || dueDate === undefined || (DATE_RE.test(dueDate) && !Number.isNaN(Date.parse(dueDate)));
}

app.get("/api/tasks", (req, res) => {
  res.json(sortByOrder(readTasks()));
});

app.post("/api/tasks", (req, res) => {
  const { title, category, priority, dueDate, completed } = req.body;

  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ error: "제목을 입력해주세요" });
  }
  if (category !== undefined && !CATEGORIES.includes(category)) {
    return res.status(400).json({ error: "유효하지 않은 카테고리입니다" });
  }
  if (priority !== undefined && !PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: "유효하지 않은 우선순위입니다" });
  }
  if (!isValidDueDate(dueDate)) {
    return res.status(400).json({ error: "유효하지 않은 마감일입니다" });
  }

  const tasks = readTasks();
  const task = {
    id: crypto.randomUUID(),
    title: title.trim(),
    category: category || "기타",
    priority: priority || "medium",
    dueDate: dueDate || null,
    completed: Boolean(completed),
    order: tasks.length ? Math.max(...tasks.map((t) => t.order)) + 1 : 0,
    createdAt: new Date().toISOString(),
  };

  tasks.push(task);
  writeTasks(tasks);
  res.status(201).json(task);
});

app.delete("/api/tasks/completed", (req, res) => {
  const tasks = readTasks();
  const remaining = tasks.filter((t) => !t.completed);
  writeTasks(remaining);
  res.json({ removedCount: tasks.length - remaining.length });
});

app.post("/api/tasks/reorder", (req, res) => {
  const { order } = req.body;

  if (!Array.isArray(order) || !order.every((id) => typeof id === "string")) {
    return res.status(400).json({ error: "유효하지 않은 요청입니다" });
  }

  const tasks = readTasks();
  const taskMap = new Map(tasks.map((t) => [t.id, t]));

  for (const id of order) {
    if (!taskMap.has(id)) {
      return res.status(400).json({ error: `존재하지 않는 작업입니다: ${id}` });
    }
  }

  order.forEach((id, index) => {
    taskMap.get(id).order = index;
  });

  writeTasks(tasks);
  res.json(sortByOrder(tasks));
});

app.patch("/api/tasks/:id", (req, res) => {
  const tasks = readTasks();
  const task = tasks.find((t) => t.id === req.params.id);
  if (!task) {
    return res.status(404).json({ error: "작업을 찾을 수 없습니다" });
  }

  const { title, category, priority, dueDate, completed } = req.body;

  if (title !== undefined) {
    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ error: "제목을 입력해주세요" });
    }
    task.title = title.trim();
  }
  if (category !== undefined) {
    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({ error: "유효하지 않은 카테고리입니다" });
    }
    task.category = category;
  }
  if (priority !== undefined) {
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: "유효하지 않은 우선순위입니다" });
    }
    task.priority = priority;
  }
  if (dueDate !== undefined) {
    if (!isValidDueDate(dueDate)) {
      return res.status(400).json({ error: "유효하지 않은 마감일입니다" });
    }
    task.dueDate = dueDate || null;
  }
  if (completed !== undefined) {
    task.completed = Boolean(completed);
  }

  writeTasks(tasks);
  res.json(task);
});

app.delete("/api/tasks/:id", (req, res) => {
  const tasks = readTasks();
  const task = tasks.find((t) => t.id === req.params.id);
  if (!task) {
    return res.status(404).json({ error: "작업을 찾을 수 없습니다" });
  }
  writeTasks(tasks.filter((t) => t.id !== req.params.id));
  res.json(task);
});

app.listen(PORT, () => {
  console.log(`Todo server running at http://localhost:${PORT}`);
});

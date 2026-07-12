const API = "/api/tasks";
const RING_CIRCUMFERENCE = 2 * Math.PI * 30;

const state = {
  tasks: [],
  filters: { search: "", status: "all", category: "all" },
  theme: localStorage.getItem("todo-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
  toasts: new Map(),
};

const el = {
  themeToggle: document.getElementById("theme-toggle"),
  addForm: document.getElementById("add-form"),
  titleInput: document.getElementById("title-input"),
  categoryInput: document.getElementById("category-input"),
  priorityInput: document.getElementById("priority-input"),
  dueDateInput: document.getElementById("due-date-input"),
  searchInput: document.getElementById("search-input"),
  statusTabs: document.getElementById("status-tabs"),
  categoryChips: document.getElementById("category-chips"),
  clearCompleted: document.getElementById("clear-completed"),
  dragHint: document.getElementById("drag-hint"),
  taskList: document.getElementById("task-list"),
  emptyNone: document.getElementById("empty-none"),
  emptyFiltered: document.getElementById("empty-filtered"),
  statsCount: document.getElementById("stats-count"),
  progressFill: document.getElementById("progress-fill"),
  toastContainer: document.getElementById("toast-container"),
};

const PRIORITY_LABEL = { low: "낮음", medium: "보통", high: "높음" };

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  el.themeToggle.textContent = state.theme === "dark" ? "☀️" : "🌙";
}

el.themeToggle.addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem("todo-theme", state.theme);
  applyTheme();
});

function reorderEnabled() {
  return state.filters.search === "" && state.filters.status === "all" && state.filters.category === "all";
}

function filterTasks() {
  const { search, status, category } = state.filters;
  return state.tasks
    .filter((t) => {
      if (status === "active" && t.completed) return false;
      if (status === "completed" && !t.completed) return false;
      if (category !== "all" && t.category !== category) return false;
      if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => a.order - b.order);
}

function dueDateStatus(dueDate) {
  if (!dueDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDate}T00:00:00`);
  if (due < today) return "overdue";
  if (due.getTime() === today.getTime()) return "today";
  return "future";
}

function formatDueDate(dueDate) {
  const [, m, d] = dueDate.split("-");
  return `${Number(m)}월 ${Number(d)}일`;
}

function dueDateLabel(dueDate, statusFlag) {
  if (statusFlag === "overdue") return `${formatDueDate(dueDate)} (지남)`;
  if (statusFlag === "today") return "오늘 마감";
  return formatDueDate(dueDate);
}

function renderTasks() {
  const visible = filterTasks();
  const canDrag = reorderEnabled();

  el.dragHint.style.visibility = canDrag ? "visible" : "hidden";
  el.taskList.innerHTML = "";

  for (const task of visible) {
    el.taskList.appendChild(buildTaskCard(task, canDrag));
  }

  el.emptyNone.hidden = state.tasks.length !== 0;
  el.emptyFiltered.hidden = !(state.tasks.length !== 0 && visible.length === 0);
}

function buildTaskCard(task, canDrag) {
  const li = document.createElement("li");
  li.className = "task-card" + (task.completed ? " completed" : "");
  li.dataset.id = task.id;
  li.dataset.priority = task.priority;
  li.draggable = canDrag;
  li.title = canDrag ? "" : "필터를 초기화하면 순서를 변경할 수 있습니다";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", `${task.title} 완료 처리`);
  checkbox.addEventListener("change", () => toggleCompleted(task.id, checkbox.checked));

  const body = document.createElement("div");
  body.className = "task-body";

  const title = document.createElement("div");
  title.className = "task-title";
  title.textContent = task.title;

  const meta = document.createElement("div");
  meta.className = "task-meta";

  const catBadge = document.createElement("span");
  catBadge.className = "badge badge-category";
  catBadge.dataset.category = task.category;
  catBadge.textContent = task.category;
  meta.appendChild(catBadge);

  const prioBadge = document.createElement("span");
  prioBadge.className = "badge badge-priority";
  prioBadge.dataset.priority = task.priority;
  prioBadge.textContent = PRIORITY_LABEL[task.priority];
  meta.appendChild(prioBadge);

  if (task.dueDate) {
    const status = dueDateStatus(task.dueDate);
    const dueBadge = document.createElement("span");
    dueBadge.className = "badge badge-due" + (status === "overdue" ? " overdue" : status === "today" ? " today" : "");
    dueBadge.textContent = dueDateLabel(task.dueDate, status);
    meta.appendChild(dueBadge);
  }

  body.appendChild(title);
  body.appendChild(meta);

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "task-delete";
  deleteBtn.textContent = "✕";
  deleteBtn.setAttribute("aria-label", `${task.title} 삭제`);
  deleteBtn.addEventListener("click", () => handleDelete(task.id));

  li.appendChild(checkbox);
  li.appendChild(body);
  li.appendChild(deleteBtn);
  return li;
}

function renderStats() {
  const total = state.tasks.length;
  const completed = state.tasks.filter((t) => t.completed).length;
  el.statsCount.textContent = `${completed} / ${total} 완료`;
  const ratio = total === 0 ? 0 : completed / total;
  el.progressFill.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
}

function renderAll() {
  renderTasks();
  renderStats();
}

async function loadTasks() {
  const res = await fetch(API);
  state.tasks = await res.json();
  renderAll();
}

el.addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = el.titleInput.value.trim();
  if (!title) return;

  const payload = {
    title,
    category: el.categoryInput.value,
    priority: el.priorityInput.value,
    dueDate: el.dueDateInput.value || null,
  };

  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    showToast("할 일을 추가하지 못했습니다");
    return;
  }

  const created = await res.json();
  state.tasks.push(created);
  el.addForm.reset();
  el.categoryInput.value = "기타";
  el.priorityInput.value = "medium";
  el.titleInput.focus();
  renderAll();
});

async function toggleCompleted(id, completed) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  const prev = task.completed;
  task.completed = completed;
  renderAll();

  try {
    const res = await fetch(`${API}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed }),
    });
    if (!res.ok) throw new Error();
    const updated = await res.json();
    const idx = state.tasks.findIndex((t) => t.id === id);
    if (idx !== -1) state.tasks[idx] = updated;
  } catch {
    task.completed = prev;
    showToast("상태 변경에 실패했습니다");
  }
  renderAll();
}

function handleDelete(id) {
  const idx = state.tasks.findIndex((t) => t.id === id);
  if (idx === -1) return;
  const [task] = state.tasks.splice(idx, 1);
  renderAll();

  fetch(`${API}/${id}`, { method: "DELETE" }).catch(() => {
    state.tasks.splice(idx, 0, task);
    renderAll();
    showToast("삭제에 실패했습니다");
  });

  const toastId = crypto.randomUUID();
  const timeoutId = setTimeout(() => {
    state.toasts.delete(toastId);
    removeToastEl(toastId);
  }, 5000);
  state.toasts.set(toastId, { task, timeoutId });
  showToast(`'${task.title}' 삭제됨`, { toastId, actionLabel: "실행 취소", onAction: () => undoDelete(toastId) });
}

async function undoDelete(toastId) {
  const entry = state.toasts.get(toastId);
  if (!entry) return;
  clearTimeout(entry.timeoutId);
  state.toasts.delete(toastId);
  removeToastEl(toastId);

  const { task } = entry;
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: task.title,
      category: task.category,
      priority: task.priority,
      dueDate: task.dueDate,
      completed: task.completed,
    }),
  });

  if (!res.ok) {
    showToast("복원에 실패했습니다");
    return;
  }

  const restored = await res.json();
  state.tasks.push(restored);
  renderAll();
}

el.clearCompleted.addEventListener("click", async () => {
  const hadCompleted = state.tasks.some((t) => t.completed);
  if (!hadCompleted) return;
  const prevTasks = state.tasks;
  state.tasks = state.tasks.filter((t) => !t.completed);
  renderAll();

  try {
    const res = await fetch(`${API}/completed`, { method: "DELETE" });
    if (!res.ok) throw new Error();
  } catch {
    state.tasks = prevTasks;
    renderAll();
    showToast("완료된 항목을 지우지 못했습니다");
  }
});

el.searchInput.addEventListener("input", () => {
  state.filters.search = el.searchInput.value;
  renderAll();
});

el.statusTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".tab");
  if (!btn) return;
  state.filters.status = btn.dataset.status;
  for (const tab of el.statusTabs.querySelectorAll(".tab")) {
    tab.classList.toggle("active", tab === btn);
  }
  renderAll();
});

el.categoryChips.addEventListener("click", (e) => {
  const btn = e.target.closest(".chip");
  if (!btn) return;
  state.filters.category = btn.dataset.category;
  for (const chip of el.categoryChips.querySelectorAll(".chip")) {
    chip.classList.toggle("active", chip === btn);
  }
  renderAll();
});

function showToast(message, options = {}) {
  const { toastId = crypto.randomUUID(), actionLabel, onAction } = options;
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.id = `toast-${toastId}`;

  const text = document.createElement("span");
  text.textContent = message;
  toast.appendChild(text);

  if (actionLabel && onAction) {
    const actionBtn = document.createElement("button");
    actionBtn.type = "button";
    actionBtn.textContent = actionLabel;
    actionBtn.addEventListener("click", onAction);
    toast.appendChild(actionBtn);
  } else {
    setTimeout(() => toast.remove(), 4000);
  }

  el.toastContainer.appendChild(toast);
}

function removeToastEl(toastId) {
  document.getElementById(`toast-${toastId}`)?.remove();
}

let dragEl = null;
let dropCommitted = false;

el.taskList.addEventListener("dragstart", (e) => {
  const card = e.target.closest(".task-card");
  if (!card || card.draggable !== true) return;
  dragEl = card;
  dropCommitted = false;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", card.dataset.id);
  requestAnimationFrame(() => card.classList.add("dragging"));
});

el.taskList.addEventListener("dragover", (e) => {
  if (!dragEl) return;
  e.preventDefault();
  const target = e.target.closest(".task-card");
  if (!target || target === dragEl) return;
  const rect = target.getBoundingClientRect();
  const before = e.clientY < rect.top + rect.height / 2;
  el.taskList.insertBefore(dragEl, before ? target : target.nextElementSibling);
});

el.taskList.addEventListener("drop", async (e) => {
  if (!dragEl) return;
  e.preventDefault();
  dropCommitted = true;
  const newOrder = [...el.taskList.children].map((li) => li.dataset.id);
  dragEl.classList.remove("dragging");
  dragEl = null;

  try {
    const res = await fetch(`${API}/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order: newOrder }),
    });
    if (!res.ok) throw new Error();
    state.tasks = await res.json();
  } catch {
    showToast("순서 변경에 실패했습니다");
    const res = await fetch(API);
    state.tasks = await res.json();
  }
  renderAll();
});

el.taskList.addEventListener("dragend", () => {
  if (dragEl) dragEl.classList.remove("dragging");
  if (!dropCommitted) renderTasks();
  dragEl = null;
});

applyTheme();
loadTasks();

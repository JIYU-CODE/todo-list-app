const SUPABASE_URL = "https://gcttnvupgwvticnxnoyr.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_M0Z1dSLRUzBsDHYQYISutg_iRQZEO_l";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

let categories = [];
let todos = [];
let categoryStats = [];
let activeCategoryId = null;
let selectedDate = todayStr();

const categoryForm = document.getElementById("category-form");
const categoryNameInput = document.getElementById("category-name-input");
const categoryListEl = document.getElementById("category-list");

const todoForm = document.getElementById("todo-form");
const todoTitleInput = document.getElementById("todo-title-input");
const todoCategorySelect = document.getElementById("todo-category-select");
const todoDateInput = document.getElementById("todo-date-input");

const overdueListEl = document.getElementById("overdue-list");
const todayListEl = document.getElementById("today-list");
const todayTitleEl = document.getElementById("today-title");

const activeCategoryLabel = document.getElementById("active-category-label");
const resetFilterBtn = document.getElementById("reset-filter-btn");

const prevDateBtn = document.getElementById("prev-date-btn");
const nextDateBtn = document.getElementById("next-date-btn");
const todayDateBtn = document.getElementById("today-date-btn");
const datePickerInput = document.getElementById("date-picker-input");

function todayStr() {
  const d = new Date();
  return formatDate(d);
}

function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(dateStr, delta) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return formatDate(d);
}

function formatAvgSpeed(avgDays) {
  if (avgDays === null) return "평균 달성속도: 기록 없음";
  if (avgDays === 0) return "평균 달성속도: 제때 완료";
  if (avgDays > 0) return `평균 달성속도: ${avgDays}일 늦게 완료`;
  return `평균 달성속도: ${Math.abs(avgDays)}일 빠르게 완료`;
}

async function loadAll() {
  const [categoriesResult, todosResult, statsResult] = await Promise.all([
    supabaseClient.from("categories").select("*").order("created_at", { ascending: true }),
    supabaseClient.from("todos").select("*, categories(name)").order("target_date", { ascending: true }),
    supabaseClient.from("category_stats").select("*"),
  ]);

  if (categoriesResult.error) {
    alert("카테고리를 불러오지 못했습니다: " + categoriesResult.error.message);
    return;
  }
  if (todosResult.error) {
    alert("할 일을 불러오지 못했습니다: " + todosResult.error.message);
    return;
  }
  if (statsResult.error) {
    alert("카테고리 통계를 불러오지 못했습니다: " + statsResult.error.message);
    return;
  }

  categories = categoriesResult.data;
  todos = todosResult.data;
  categoryStats = statsResult.data;

  renderCategories();
  renderTodoCategoryOptions();
  renderTodos();
}

function renderCategories() {
  categoryListEl.innerHTML = "";

  categories.forEach((category) => {
    const stats = categoryStats.find((s) => s.category_id === category.id);
    const remaining = stats ? Number(stats.remaining_count) : 0;
    const avgDays = stats && stats.avg_speed_days !== null ? parseFloat(stats.avg_speed_days) : null;

    const li = document.createElement("li");
    li.className = activeCategoryId === category.id ? "active" : "";
    li.innerHTML = `
      <div class="category-name">${category.name}</div>
      <div class="category-meta">남은 할 일 ${remaining}개 · ${formatAvgSpeed(avgDays)}</div>
    `;
    li.addEventListener("click", () => {
      activeCategoryId = category.id;
      activeCategoryLabel.textContent = `${category.name} 필터 중`;
      renderCategories();
      renderTodos();
    });

    categoryListEl.appendChild(li);
  });
}

function renderTodoCategoryOptions() {
  const currentValue = todoCategorySelect.value;
  todoCategorySelect.innerHTML = '<option value="">카테고리 선택</option>';

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.name;
    todoCategorySelect.appendChild(option);
  });

  todoCategorySelect.value = currentValue;
}

function getVisibleTodos() {
  let list = todos;
  if (activeCategoryId !== null) {
    list = list.filter((t) => t.category_id === activeCategoryId);
  }
  return list;
}

function renderTodoList(listEl, items) {
  listEl.innerHTML = "";

  if (items.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-message";
    empty.textContent = "표시할 할 일이 없습니다.";
    listEl.appendChild(empty);
    return;
  }

  items.forEach((todo) => {
    const daysOverdue = Math.round(
      (new Date(`${selectedDate}T00:00:00`) - new Date(`${todo.target_date}T00:00:00`)) / 86400000
    );
    const categoryName = todo.categories ? todo.categories.name : "(카테고리 없음)";

    const li = document.createElement("li");
    li.className = `todo-item ${daysOverdue > 0 ? "overdue" : ""}`;
    li.innerHTML = `
      <input type="checkbox" />
      <div class="todo-main">
        <div class="todo-title">${todo.title}</div>
        <div class="todo-meta">
          <span>${categoryName}</span>
          <span>해야 하는 날: ${todo.target_date}</span>
          ${daysOverdue > 0 ? `<span>${daysOverdue}일 밀림</span>` : ""}
        </div>
      </div>
      <button class="delete-btn" type="button">삭제</button>
    `;

    const checkbox = li.querySelector("input[type=checkbox]");
    checkbox.addEventListener("change", () => toggleTodo(todo.id, checkbox.checked));

    const deleteBtn = li.querySelector(".delete-btn");
    deleteBtn.addEventListener("click", () => deleteTodo(todo.id, todo.title));

    listEl.appendChild(li);
  });
}

function renderTodos() {
  const visible = getVisibleTodos().filter((t) => !t.checked && t.target_date);

  const overdue = visible.filter((t) => t.target_date < selectedDate);
  const onSelectedDate = visible.filter((t) => t.target_date === selectedDate);

  todayTitleEl.textContent = selectedDate === todayStr() ? "오늘 할 일" : `${selectedDate} 할 일`;

  renderTodoList(overdueListEl, overdue);
  renderTodoList(todayListEl, onSelectedDate);
}

async function addCategory(event) {
  event.preventDefault();
  const name = categoryNameInput.value.trim();

  if (!name) {
    alert("카테고리 이름을 입력해주세요.");
    return;
  }

  const duplicate = categories.some((c) => c.name === name);
  if (duplicate) {
    alert("이미 같은 이름의 카테고리가 있습니다.");
    return;
  }

  const { error } = await supabaseClient.from("categories").insert({ name });
  if (error) {
    alert("카테고리 추가 실패: " + error.message);
    return;
  }

  categoryNameInput.value = "";
  await loadAll();
}

async function addTodo(event) {
  event.preventDefault();
  const title = todoTitleInput.value.trim();
  const categoryId = todoCategorySelect.value;
  const targetDate = todoDateInput.value;

  if (!title || !categoryId || !targetDate) {
    alert("제목, 카테고리, 날짜를 모두 입력해주세요.");
    return;
  }

  const { error } = await supabaseClient.from("todos").insert({
    title,
    category_id: Number(categoryId),
    target_date: targetDate,
    checked: false,
  });

  if (error) {
    alert("할 일 추가 실패: " + error.message);
    return;
  }

  todoTitleInput.value = "";
  todoDateInput.value = "";
  await loadAll();
}

async function toggleTodo(id, checked) {
  const { error } = await supabaseClient
    .from("todos")
    .update({
      checked,
      completed_at: checked ? new Date().toISOString() : null,
    })
    .eq("id", id);

  if (error) {
    alert("상태 변경 실패: " + error.message);
    return;
  }

  await loadAll();
}

async function deleteTodo(id, title) {
  const confirmed = confirm(`"${title}" 할 일을 삭제할까요?`);
  if (!confirmed) return;

  const { error } = await supabaseClient.from("todos").delete().eq("id", id);
  if (error) {
    alert("삭제 실패: " + error.message);
    return;
  }

  await loadAll();
}

categoryForm.addEventListener("submit", addCategory);
todoForm.addEventListener("submit", addTodo);

resetFilterBtn.addEventListener("click", () => {
  activeCategoryId = null;
  activeCategoryLabel.textContent = "전체 카테고리";
  renderCategories();
  renderTodos();
});

prevDateBtn.addEventListener("click", () => {
  selectedDate = addDays(selectedDate, -1);
  datePickerInput.value = selectedDate;
  renderTodos();
});

nextDateBtn.addEventListener("click", () => {
  selectedDate = addDays(selectedDate, 1);
  datePickerInput.value = selectedDate;
  renderTodos();
});

todayDateBtn.addEventListener("click", () => {
  selectedDate = todayStr();
  datePickerInput.value = selectedDate;
  renderTodos();
});

datePickerInput.addEventListener("change", () => {
  if (!datePickerInput.value) return;
  selectedDate = datePickerInput.value;
  renderTodos();
});

datePickerInput.value = selectedDate;

loadAll();

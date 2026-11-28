const $ = (id) => document.getElementById(id);
const state = { page: "gradebook", search: "", remarks: "ALL", subjects: [], loadId: 0 };
const TITLES = { gradebook: "Gradebook View", students: "Student Master", subjects: "Subject Master" };

async function api(url, method = "GET", data) {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  if (res.status === 204) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Request failed.");
  return json;
}

// Builds elements with textContent, so user input is never run as HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const code = (prefix, key) => `${prefix}-${String(key).padStart(4, "0")}`;
const badge = (r) => el("span", { className: `badge ${r}`, textContent: `● ${r}` });
const studentCell = (s) => el("td", {}, el("small", { textContent: code("STU", s.student_key) }),
  el("strong", { textContent: s.student_name }));

function actions(onEdit, onDelete) {
  return el("td", { className: "row-actions" },
    el("button", { textContent: "Edit", onclick: onEdit }),
    el("button", { textContent: "Delete", className: "danger", onclick: onDelete }));
}

function table(headers, rows) {
  $("thead").replaceChildren(el("tr", {}, ...headers.map((h) =>
    el("th", { textContent: h, className: h === "Grade" ? "num" : "" }))));
  $("tbody").replaceChildren(...(rows.length ? rows : [el("tr", {},
    el("td", { colSpan: headers.length, className: "empty", textContent: "No records found." }))]));
}

async function render() {
  const id = ++state.loadId;           // ignore responses that arrive out of order
  const page = state.page;
  const isGradebook = page === "gradebook";
  $("heading").textContent = TITLES[page];
  $("search").hidden = $("filter").hidden = $("stats").hidden = !isGradebook;
  $("add").textContent = page === "subjects" ? "+ Add Subject" : "+ Add Grade Record";
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.hash === `#${page}`));
  $("error").textContent = "";

  try {
    if (page === "subjects") {
      const subjects = await api("/api/subjects");
      if (id !== state.loadId) return;
      $("summary").textContent = `${subjects.length} subjects`;
      table(["Subject key", "Subject name", ""], subjects.map((s) => el("tr", {},
        el("td", { textContent: code("SUB", s.subject_key) }),
        el("td", { textContent: s.subject_name }),
        actions(() => subjectForm(s), () => remove(`/api/subjects/${s.subject_key}`, s.subject_name)))));
      return;
    }

    const query = new URLSearchParams(isGradebook ? { search: state.search, remarks: state.remarks } : {});
    const [rows, all] = await Promise.all([api(`/api/students?${query}`), api("/api/students")]);
    if (id !== state.loadId) return;
    const passed = all.filter((s) => s.remarks === "PASS").length;
    $("summary").textContent = `${rows.length} of ${all.length} records · Pass mark 75`;
    $("stats").replaceChildren(...[["TOTAL", all.length], ["PASS", passed], ["FAIL", all.length - passed]]
      .map(([label, n]) => el("div", {}, el("strong", { textContent: n }), label)));

    table(["Student", "Subject", "Grade", "Remarks", ""], rows.map((s) => el("tr", {}, studentCell(s),
      el("td", { textContent: s.subject_name }),
      el("td", { className: "num", textContent: s.grade }),
      el("td", {}, badge(s.remarks)),
      actions(() => studentForm(s), () => remove(`/api/students/${s.student_key}`, s.student_name)))));
  } catch (e) {
    $("error").textContent = e.message;
  }
}

// ---------- forms ----------
let save = null;

function openForm(title, fields, onSave) {
  $("form-title").textContent = title;
  $("fields").replaceChildren(...fields);
  $("form-error").textContent = "";
  save = onSave;
  $("dialog").showModal();
}

const field = (label, input) => el("label", {}, label, input);

async function studentForm(student) {
  const subjects = await api("/api/subjects");
  const name = el("input", { name: "student_name", required: true, maxLength: 100, value: student?.student_name ?? "" });
  const subject = el("select", { name: "subject_key", required: true },
    el("option", { value: "", textContent: "Select subject" }),
    ...subjects.map((s) => el("option", { value: s.subject_key, textContent: s.subject_name })));
  subject.value = student?.subject_key ?? "";
  const grade = el("input", { name: "grade", type: "number", min: 0, max: 100, step: 1, required: true, value: student?.grade ?? "" });
  const remarks = el("input", { readOnly: true, tabIndex: -1, placeholder: "Calculated from grade" });
  const preview = () => { remarks.value = grade.value === "" ? "" : Number(grade.value) >= 75 ? "PASS" : "FAIL"; };
  grade.oninput = preview;
  preview();

  openForm(student ? "Edit Grade Record" : "Add Grade Record",
    [field("Student name", name), field("Subject", subject), field("Grade (0-100)", grade), field("Remarks", remarks)],
    () => api(student ? `/api/students/${student.student_key}` : "/api/students", student ? "PUT" : "POST",
      { student_name: name.value, subject_key: Number(subject.value), grade: Number(grade.value) }));
}

function subjectForm(subject) {
  const name = el("input", { required: true, maxLength: 100, value: subject?.subject_name ?? "" });
  openForm(subject ? "Edit Subject" : "Add Subject", [field("Subject name", name)],
    () => api(subject ? `/api/subjects/${subject.subject_key}` : "/api/subjects", subject ? "PUT" : "POST",
      { subject_name: name.value }));
}

async function remove(url, name) {
  if (!confirm(`Delete "${name}"?`)) return;
  try {
    await api(url, "DELETE");
    await render();
  } catch (e) {
    $("error").textContent = e.message;
  }
}

// ---------- events ----------
$("form").onsubmit = async (event) => {
  event.preventDefault();
  try {
    await save();
    $("dialog").close();
    render();
  } catch (e) {
    $("form-error").textContent = e.message;
  }
};
$("cancel").onclick = () => $("dialog").close();
$("add").onclick = () => (state.page === "subjects" ? subjectForm() : studentForm());
$("search").oninput = (e) => { state.search = e.target.value; render(); };
$("filter").onclick = (e) => {
  if (!e.target.dataset.value) return;
  state.remarks = e.target.dataset.value;
  [...$("filter").children].forEach((b) => b.classList.toggle("on", b === e.target));
  render();
};
window.onhashchange = () => {
  const page = location.hash.slice(1);
  state.page = TITLES[page] ? page : "gradebook";
  render();
};
window.onhashchange();

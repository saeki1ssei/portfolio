"use strict";
const $ = (selector) => document.querySelector(selector);
function element(tag, { text, className } = {}, ...children) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  node.append(...children);
  return node;
}
function figure(work, lazy = true) {
  const image = element("img");
  image.alt = `${work.name}の画面`;
  [image.width, image.height] = work.size;
  if (lazy) image.loading = "lazy";
  image.src = `images/${work.id}.png`;
  const box = element("div", { className: "figure" }, image);
  box.style.setProperty("--tint", work.tint);
  return box;
}
const list = (points) => element("ul", {}, ...points.map((text) => element("li", { text })));
const byId = (id) => works.find((work) => work.id === id);

const totals = { works: works.length, courses: Object.values(courses).flat().length };
document.querySelectorAll("[data-count]").forEach((node) => { node.textContent = totals[node.dataset.count]; });

for (const id of featured) {
  const work = byId(id);
  $("#featured").append(element("article", { className: "case" }, figure(work, false),
    element("div", {}, element("h2", { text: work.name }), element("p", { text: work.summary }), list(work.points))));
}

// --- 一覧と絞り込み ---
let visible = works;
function drawGrid(group) {
  visible = group ? works.filter((work) => work.group === group) : works;
  $("#grid").replaceChildren(...visible.map((work) => {
    const button = element("button", { className: "card" }, figure(work), element("strong", { text: work.name }), element("span", { text: work.summary }));
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", () => { location.hash = `work-${work.id}`; });
    return element("li", {}, button);
  }));
  $("#shown").textContent = `${visible.length}個を表示`;
  document.querySelectorAll("#filters button").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.group === group)));
}
for (const group of ["", ...new Set(works.map((work) => work.group))]) {
  const button = element("button", { text: group || "すべて" });
  button.type = "button";
  button.dataset.group = group;
  button.addEventListener("click", () => drawGrid(group));
  $("#filters").append(button);
}
drawGrid("");

// --- 詳細。URLの #work-名前 と連動するので、1つの制作物だけを人に送れる。 ---
const dialog = $("#detail");
let currentId;
function showFromAddress() {
  const work = byId(location.hash.replace("#work-", ""));
  if (!location.hash.startsWith("#work-") || !work) {
    if (dialog.open) dialog.close();
    return;
  }
  currentId = work.id;
  $("#detail-figure").replaceChildren(...figure(work, false).children);
  $("#detail-figure").style.setProperty("--tint", work.tint);
  $("#detail-group").textContent = work.group;
  $("#detail-name").textContent = work.name;
  $("#detail-summary").textContent = work.summary;
  $("#detail-points").replaceChildren(...list(work.points).children);
  $("#detail-permission").textContent = work.permission;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function move(amount) {
  const pool = visible.some((work) => work.id === currentId) ? visible : works;
  const index = pool.findIndex((work) => work.id === currentId);
  history.replaceState(null, "", `#work-${pool[(index + amount + pool.length) % pool.length].id}`);
  showFromAddress();
}
$("#prev").addEventListener("click", () => move(-1));
$("#next").addEventListener("click", () => move(1));
function clearAddress() {
  if (location.hash.startsWith("#work-")) history.replaceState(null, "", location.pathname + location.search);
}
function closeDetail() {
  dialog.close();
  clearAddress();
}
$("#close").addEventListener("click", closeDetail);
dialog.addEventListener("click", (event) => { if (event.target === dialog) closeDetail(); });
dialog.addEventListener("close", clearAddress); // Escキーで閉じたとき
addEventListener("hashchange", showFromAddress);
showFromAddress();

// --- 教材 ---
for (const lab of labs) {
  const image = element("img");
  image.src = `images/${lab.image}`;
  [image.width, image.height] = lab.size;
  image.loading = "lazy";
  image.alt = `${lab.name}の実践ラボの画面`;
  $("#labs").append(element("div", {}, image, element("h3", { text: lab.name }), element("p", { text: lab.text })));
}
for (const [group, names] of Object.entries(courses)) {
  $("#courses").append(element("div", {}, element("dt", { text: group }), element("dd", { text: names.join("、") })));
}

// --- 自己紹介（profile.js に書いた項目だけを表示） ---
const web = (url) => /^(?:https?:\/\/|mailto:)/i.test(url);
if (profile.name) { $("#brand").textContent = profile.name; document.title = `${profile.name} | 制作物`; }
const contacts = profile.contacts.filter(({ label, url }) => label && web(url));
if (profile.name || profile.role || profile.about || profile.process || contacts.length) {
  $("#profile").hidden = $("#profile-link").hidden = false;
  $("#who").textContent = [profile.name, profile.role].filter(Boolean).join("　");
  $("#about").textContent = profile.about;
  $("#process").hidden = !profile.process;
  $("#process p").textContent = profile.process;
  $("#contacts").append(...contacts.map(({ label, url }) => { const a = element("a", { text: label }); a.href = url; return element("li", {}, a); }));
}
if (web(profile.shelfUrl)) { $("#shelf-link").hidden = false; $("#shelf-link a").href = profile.shelfUrl; }

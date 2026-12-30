#!/usr/bin/env node
/* REEM — عالم بثلاث لغات وقلب واحد | اختبار القسم الجديد
   التشغيل:  node tests/test_languages.js  */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
let passed = 0, failures = 0;

function check(name, cond, detail) {
  if (cond) { passed++; console.log("  [PASS] " + name); }
  else { failures++; console.log("  [FAIL] " + name + (detail ? " — " + detail : "")); }
}
function norm(s) {
  return String(s == null ? "" : s)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/\s+/g, " ").trim().toLowerCase();
}

console.log("REEM — عالم بثلاث لغات وقلب واحد | اختبار القسم");
console.log("================================================");

/* ---------- 1) تحميل البيانات ---------- */
console.log("\n[1] بيانات القسم (js/languages-data.js)");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "languages-data.js"), "utf8"), ctx);
const L = ctx.window.REEM_LANG_DATA;
check("البيانات محمّلة (window.REEM_LANG_DATA)", !!L && Array.isArray(L.pieces) && Array.isArray(L.shared) && Array.isArray(L.dictionary));

const eg = L.pieces.filter(p => p.lang === "eg");
const ma = L.pieces.filter(p => p.lang === "ma");
const fr = L.pieces.filter(p => p.lang === "fr");
const sh = L.shared;

check("إجمالي الرسائل = 300 (260 مفردة + 40 مشتركة)", L.pieces.length + sh.length === 300, "وجدنا " + (L.pieces.length + sh.length));
check("مصري = 60", eg.length === 60, "وجدنا " + eg.length);
check("دارجة مغربية = 100", ma.length === 100, "وجدنا " + ma.length);
check("فرنسي = 100", fr.length === 100, "وجدنا " + fr.length);
check("مشتركة = 40", sh.length === 40, "وجدنا " + sh.length);
check("meta.totalPieces = 300", L.meta.totalPieces === 300);
check("التوقيع ZEYAD ♡ REEM", L.meta.signature === "ZEYAD ♡ REEM");

/* ---------- 2) توزيع الفئات ---------- */
console.log("\n[2] توزيع الفئات المطلوب");
function catCount(arr, cat) { return arr.filter(p => p.cat === cat).length; }
const EG_EXPECT = { love: 15, morning_evening: 10, longing: 10, thought: 10, dialogue: 5, letter: 5, surprise: 5 };
const MA_EXPECT = { love: 20, morning_evening: 15, longing: 15, flirt: 15, thought: 10, dialogue: 10, letter: 10, surprise: 5 };
const FR_EXPECT = { love: 20, longing: 15, thought: 15, poem: 15, letter: 10, morning_evening: 10, surprise: 10, why_i_love_you: 5 };
Object.keys(EG_EXPECT).forEach(k => check("مصري · " + k + " = " + EG_EXPECT[k], catCount(eg, k) === EG_EXPECT[k], "وجدنا " + catCount(eg, k)));
Object.keys(MA_EXPECT).forEach(k => check("دارجة · " + k + " = " + MA_EXPECT[k], catCount(ma, k) === MA_EXPECT[k], "وجدنا " + catCount(ma, k)));
Object.keys(FR_EXPECT).forEach(k => check("فرنسي · " + k + " = " + FR_EXPECT[k], catCount(fr, k) === FR_EXPECT[k], "وجدنا " + catCount(fr, k)));
const KIND_EXPECT = { trio: 10, compare: 10, choose: 5, paris: 5, moroccan: 5, same: 5 };
Object.keys(KIND_EXPECT).forEach(k => check("مشترك · " + k + " = " + KIND_EXPECT[k], sh.filter(s => s.kind === k).length === KIND_EXPECT[k], "وجدنا " + sh.filter(s => s.kind === k).length));

/* ---------- 3) سلامة النصوص والترجمات ---------- */
console.log("\n[3] النصوص والترجمات");
let ids = new Set(), idOk = true, textOk = true, egOk = true;
L.pieces.forEach(p => {
  if (!/^(eg|ma|fr)-\d{2,3}$/.test(p.id) || ids.has(p.id)) idOk = false;
  ids.add(p.id);
  if (!p.text || p.text.trim().length < 8) textOk = false;
  if (p.lang === "eg") { if (p.eg !== null) egOk = false; }
  else if (!p.eg || p.eg.trim().length < 5) egOk = false;
});
sh.forEach(s => { if (!/^sh-\d{2}$/.test(s.id) || ids.has(s.id)) idOk = false; ids.add(s.id); });
check("المعرّفات فريدة وبالصيغة الصحيحة (" + ids.size + ")", idOk && ids.size === 300);
check("كل الرسائل غير فارغة", textOk);
check("كل رسالة دارجة/فرنسية عندها ترجمة مصرية (والمصرية بلا ترجمة)", egOk);

let dupTotal = 0;
[["مصري", eg], ["دارجة", ma], ["فرنسي", fr]].forEach(([name, arr]) => {
  const seen = new Map(); let d = 0;
  arr.forEach(p => { const k = norm(p.text); if (seen.has(k)) d++; else seen.set(k, p.id); });
  dupTotal += d;
  check("مفيش تكرار في نصوص " + name, d === 0, d + " تكرار");
});
const seenSh = new Map(); let dSh = 0;
sh.forEach(s => { const k = norm([s.eg, s.ma, s.fr, s.title, s.prompt, s.note].join(" ")); if (seenSh.has(k)) dSh++; else seenSh.set(k, s.id); });
check("مفيش تكرار في النصوص المشتركة", dSh === 0, dSh + " تكرار");

/* ---------- 4) نقاء الدارجة والفرنسية ---------- */
console.log("\n[4] نقاء اللغة");
const EGYPTIAN_MARKERS = ["عايز", "عاوز", "ازاي", "إزاي", "دلوقتي", "كتير", "أوي", "بحبك", "النهارده", "بتاع", "بتاعة", "كده", "كدا", "مفيش", "عشان"];
let markerHits = [];
ma.forEach(p => {
  EGYPTIAN_MARKERS.forEach(m => {
    const re = new RegExp("(^|[\\s،.!؟«»:؛\\(])" + m + "($|[\\s،.!؟«»:؛\\)])");
    if (re.test(p.text)) markerHits.push(p.id + ":" + m);
  });
});
check("نصوص الدارجة خالية من كلمات مصرية دخيلة", markerHits.length === 0, markerHits.slice(0, 5).join(", "));
const frArabic = fr.filter(p => /[\u0600-\u06FF]/.test(p.text));
check("نصوص الفرنسية بحروف لاتينية فقط", frArabic.length === 0, frArabic.slice(0, 3).map(p => p.id).join(", "));
const frAccents = fr.filter(p => /[éèêàçùûôîœ]/i.test(p.text)).length;
check("الفرنسية مكتوبة بعلاماتها الصحيحة (≥ 60 نصًا فيه علامة)", frAccents >= 60, "وجدنا " + frAccents);

/* ---------- 5) الرسائل الطويلة والقصائد ---------- */
console.log("\n[5] الرسائل الطويلة والقصائد");
const egLetters = eg.filter(p => p.cat === "letter");
const frLetters = fr.filter(p => p.cat === "letter");
const frPoems = fr.filter(p => p.cat === "poem");
check("الرسائل المصرية الطويلة (5) كلها ≥ 400 حرف", egLetters.length === 5 && egLetters.every(p => p.text.length >= 400), egLetters.map(p => p.text.length).join(","));
check("الرسائل الفرنسية الطويلة (10) كلها ≥ 400 حرف", frLetters.length === 10 && frLetters.every(p => p.text.length >= 400), frLetters.map(p => p.text.length).join(","));
check("قصائد فرنسية أصلية (15) كل قصيدة ≥ 3 أسطر", frPoems.length === 15 && frPoems.every(p => p.text.split("\n").length >= 3));
const dialogues = L.pieces.filter(p => p.cat === "dialogue");
check("الحوارات فيها أسطر متعددة", dialogues.every(p => p.text.indexOf("\n") !== -1));

/* ---------- 6) الحقول المطلوبة للمشترك ---------- */
console.log("\n[6] حقول الرسائل المشتركة");
let shFields = true;
sh.forEach(s => {
  if (s.kind === "trio" || s.kind === "same") { if (!s.eg || !s.ma || !s.fr || !s.title) shFields = false; }
  else if (s.kind === "compare") { if (!s.eg || !s.ma || !s.fr || !s.note) shFields = false; }
  else if (s.kind === "choose") { if (!s.prompt || !s.eg || !s.ma || !s.fr) shFields = false; }
  else if (s.kind === "paris") { if (!s.title || !s.fr || !s.eg) shFields = false; }
  else if (s.kind === "moroccan") { if (!s.title || !s.ma || !s.eg) shFields = false; }
});
check("كل نوع مشترك فيه كل الحقول المطلوبة", shFields);

/* ---------- 7) القاموس ---------- */
console.log("\n[7] القاموس");
const dMa = L.dictionary.filter(e => e.lang === "ma");
const dFr = L.dictionary.filter(e => e.lang === "fr");
check("القاموس = 100", L.dictionary.length === 100, "وجدنا " + L.dictionary.length);
check("دارجة مغربية = 50", dMa.length === 50, "وجدنا " + dMa.length);
check("فرنسية = 50", dFr.length === 50, "وجدنا " + dFr.length);
const terms = new Set(L.dictionary.map(e => norm(e.term)));
check("المفردات فريدة", terms.size === 100, "فريد " + terms.size);
let dictFields = true, pronOk = true;
L.dictionary.forEach(e => {
  if (!e.term || !e.pron || !e.meaning || !e.example || !e.exampleEg) dictFields = false;
  if (!/[\u0600-\u06FF]/.test(e.pron)) pronOk = false;
});
check("كل مفردة فيها: الكلمة، النطق، المعنى، المثال، ترجمة المثال", dictFields);
check("النطق مكتوب بحروف عربية", pronOk);
check("أمثلة الدارجة خالية من كلمات مصرية دخيلة", dMa.every(e => !EGYPTIAN_MARKERS.some(m => e.example.indexOf(m) !== -1)));

/* ---------- 8) الملفات والربط بالموقع ---------- */
console.log("\n[8] الربط بالموقع الحالي");
const files = [
  "css/languages.css", "js/languages-data.js", "js/languages.js",
  "css/style.css", "js/app.js", "js/ideas.js", "index.html", "tests/test_ideas.js"
];
files.forEach(f => check("موجود: " + f, fs.existsSync(path.join(ROOT, f))));

const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
["css/languages.css", "js/languages-data.js", "js/languages.js"].forEach(ref => check("index.html بيلينك على " + ref, html.includes(ref)));
check("قسم languages مضاف في index.html", /data-section="languages"/.test(html) && /id="sec-languages"/.test(html));
check("لينك القسم في القائمة", /href="#languages"[^>]*data-nav="languages"/.test(html));
check("كارت القسم في الرئيسية", /href="#languages"[\s\S]{0,220}ثلاث لغات وقلب واحد/.test(html));
check("الأقسام القديمة لسه موجودة", ["home", "ideas", "random", "surprises", "notes", "moments", "wishes", "today"].every(s => html.includes('data-section="' + s + '"')));

const appJs = fs.readFileSync(path.join(ROOT, "js", "app.js"), "utf8");
check("app.js بيسجّل القسم languages", /SECTIONS\s*=\s*\[[^\]]*"languages"/.test(appJs));
check("app.js بينادي REEM_LANG.open()", /REEM_LANG\.open/.test(appJs));
check("app.js بينادي REEM_LANG.init()", /REEM_LANG\.init/.test(appJs));

const css = fs.readFileSync(path.join(ROOT, "css", "languages.css"), "utf8");
const needClasses = ["lq-chapter", "lq-card", "lq-actions", "lq-tr", "lq-shared-card", "lq-choose-btn",
  "lq-dict-item", "lq-letter-paper", "lq-toast", "lq-search", "lq-chip", "lq-back", "lq-ltr", "lq-grid"];
check("كل الـ classes الأساسية موجودة في CSS", needClasses.every(c => css.indexOf("." + c) !== -1));
check("ألوان الثيم الجديد موجودة (lavender/rose/pearl/champagne)", /--lq-lav/.test(css) && /--lq-rose/.test(css) && /--lq-pearl/.test(css) && /--lq-champ/.test(css));

/* ---------- 9) فحص بناء الجافاسكريبت ---------- */
console.log("\n[9] بناء الجافاسكريبت");
["js/languages.js", "js/languages-data.js", "js/app.js", "js/gate.js"].forEach(f => {
  let ok = true;
  try { execFileSync(process.execPath, ["--check", path.join(ROOT, f)], { stdio: "pipe" }); } catch (e) { ok = false; }
  check("node --check ناجح: " + f, ok);
});

/* ---------- 10) اختبار تشغيل حقيقي بـ DOM مصغّر ---------- */
console.log("\n[10] تشغيل القسم (محاكاة DOM)");

class FakeClassList {
  constructor(node) { this.node = node; }
  _list() { return (this.node.className || "").split(/\s+/).filter(Boolean); }
  add() { const s = new Set(this._list()); for (let i = 0; i < arguments.length; i++) s.add(arguments[i]); this.node.className = Array.from(s).join(" "); }
  remove() { const s = new Set(this._list()); for (let i = 0; i < arguments.length; i++) s.delete(arguments[i]); this.node.className = Array.from(s).join(" "); }
  contains(c) { return this._list().indexOf(c) !== -1; }
  toggle(c, force) {
    const on = force === undefined ? !this.contains(c) : !!force;
    if (on) this.add(c); else this.remove(c);
    return on;
  }
}
function matchesSel(node, sel) {
  sel = sel.trim();
  if (sel.charAt(0) === "#") return node.id === sel.slice(1);
  if (sel.charAt(0) === ".") return node.classList.contains(sel.slice(1));
  const am = sel.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
  if (am) {
    const v = node.getAttribute(am[1]);
    return am[2] === undefined ? v != null : v === am[2];
  }
  return node.tagName && node.tagName.toLowerCase() === sel.toLowerCase();
}
class FakeNode {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this._class = "";
    this._text = "";
    this.classList = new FakeClassList(this);
    this.listeners = {};
    this.style = {};
    this.value = "";
  }
  get className() { return this._class; }
  set className(v) { this._class = String(v || ""); }
  get id() { return this.attrs.id || ""; }
  set id(v) { this.attrs.id = String(v); }
  get firstChild() { return this.children[0] || null; }
  get textContent() { return this.children.length ? this.children.map(c => c.textContent).join("") : this._text; }
  set textContent(v) { this.children = []; this._text = String(v == null ? "" : v); }
  set innerHTML(v) { this.children = []; this._text = ""; }
  get innerHTML() { return this.textContent; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "class") this._class = String(v); }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
  appendChild(c) {
    if (c.tagName === "#FRAGMENT") {
      const kids = c.children.slice();
      kids.forEach(k => this.appendChild(k));
      c.children = [];
      return c;
    }
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  removeChild(c) { const i = this.children.indexOf(c); if (i !== -1) this.children.splice(i, 1); c.parentNode = null; return c; }
  addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); }
  scrollIntoView() {}
  closest(sel) { let n = this; while (n) { if (n.tagName && matchesSel(n, sel)) return n; n = n.parentNode; } return null; }
  _walk(out) { this.children.forEach(c => { out.push(c); c._walk(out); }); return out; }
  querySelectorAll(sel) { return this._walk([]).filter(n => n.tagName !== "#TEXT" && matchesSel(n, sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
function byId(node, id) { return node._walk([]).filter(n => n.id === id)[0] || null; }

const body = new FakeNode("body");
const sec = new FakeNode("section"); sec.id = "sec-languages";
const root = new FakeNode("div"); root.id = "langRoot";
sec.appendChild(root); body.appendChild(sec);

const store = {};
const copied = [];
const sandbox = {
  document: {
    body: body,
    createElement: t => new FakeNode(t),
    createTextNode: t => { const n = new FakeNode("#text"); n._text = String(t); return n; },
    createDocumentFragment: () => new FakeNode("#fragment"),
    getElementById: id => byId(body, id),
    querySelector: sel => body.querySelector(sel),
    execCommand: () => true,
    addEventListener: () => {}
  },
  navigator: { clipboard: { writeText: t => { copied.push(t); return { then: function (ok) { ok(); return { then: function () {} }; } }; } } },
  localStorage: {
    getItem: k => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }
  },
  console: console,
  setTimeout: () => 0,
  clearTimeout: () => {}
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "languages-data.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "languages.js"), "utf8"), sandbox);
const APP = sandbox.REEM_LANG;
check("REEM_LANG معرّف", !!APP && typeof APP.init === "function" && typeof APP.open === "function");

APP.init();
APP.open();

function allButtons(scope) { return (scope || root).querySelectorAll("button"); }
function clickNode(node) {
  const evt = { target: node, preventDefault() {} };
  (root.listeners.click || []).forEach(fn => fn(evt));
}
function inputNode(node) {
  const evt = { target: node };
  (root.listeners.input || []).forEach(fn => fn(evt));
}
function hasSpeechButtons() {
  return allButtons(root).some(b => b.textContent.indexOf("🔊") !== -1);
}

const chapters = root.querySelectorAll('[data-act="open"]');
check("صفحة الهبوط فيها 4 كروت فصول", chapters.length === 4, "وجدنا " + chapters.length);
check("الكروت الأربعة: eg/ma/fr/shared", ["eg", "ma", "fr", "shared"].every(v => chapters.some(c => c.getAttribute("data-view") === v)));
check("صفحة الهبوط فيها رسالة اليوم", root.querySelectorAll(".lq-card").length >= 1);
check("زر رجوع موجود في الفصول", (function () {
  const b = chapters.filter(c => c.getAttribute("data-view") === "eg")[0];
  clickNode(b);
  return APP._state.view === "eg" && root.querySelectorAll('[data-act="back"]').length === 1;
})());
let grid = byId(body, "langGrid");
check("قسم المصري بيعرض 60 كارت", grid && grid.children.length === 60, "وجدنا " + (grid ? grid.children.length : 0));
check("عدد النتائج مكتوب صح", (byId(body, "langCount") || {}).textContent && byId(body, "langCount").textContent.indexOf("60") !== -1);
const favBtn = grid.querySelector('[data-act="fav"]');
clickNode(favBtn);
check("زر المفضلة بيحفظ محليًا", APP._state.favs.size === 1 && store["reem.languages.favourites"].indexOf("eg-01") !== -1);
check("زر المفضلة بيتحدث فورًا", favBtn.getAttribute("aria-pressed") === "true" && favBtn.textContent.indexOf("محفوظة") !== -1);
clickNode(root.querySelector('[data-act="back"]'));
check("الرجوع بيرجّع لصفحة الفصول", APP._state.view === "landing");

/* البحث والفلترة في قسم المصري */
clickNode(chapters.filter(c => c.getAttribute("data-view") === "eg")[0]);
grid = byId(body, "langGrid");
const searchEg = byId(body, "langSearch");
searchEg.value = "صباح";
inputNode(searchEg);
check("البحث في رسائل المصري بيفلتر", grid.children.length > 0 && grid.children.length < 60, "وجدنا " + grid.children.length);
searchEg.value = "";
inputNode(searchEg);
check("مسح البحث بيرجّع كل الرسائل", grid.children.length === 60, "وجدنا " + grid.children.length);
const feelLonging = root.querySelectorAll('[data-act="set-feeling"]').filter(b => b.getAttribute("data-feel") === "longing")[0];
clickNode(feelLonging);
check("الفلترة بالإحساس (اشتياق) = 13 في المصري", byId(body, "langGrid").children.length === 13, "وجدنا " + byId(body, "langGrid").children.length);
const feelAll = root.querySelectorAll('[data-act="set-feeling"]').filter(b => b.getAttribute("data-feel") === "all")[0];
clickNode(feelAll);
check("الرجوع لإحساس الكل = 60", byId(body, "langGrid").children.length === 60);

/* النسخ */
const copyBtn = byId(body, "langGrid").querySelector('[data-act="copy"]');
clickNode(copyBtn);
check("زر النسخ بينسخ النص", copied.length >= 1 && copied[0].indexOf("يا ريم") !== -1, copied.length ? copied[0].slice(0, 40) : "لم يُنسخ");
clickNode(root.querySelector('[data-act="back"]'));

/* المفضلة من الفصل */
check("عدّاد المفضلة في الفصول ظاهر", root.querySelectorAll('[data-act="favs"]').length === 1);

APP._go("ma");
grid = byId(body, "langGrid");
check("قسم الدارجة بيعرض 100 كارت", grid && grid.children.length === 100, "وجدنا " + (grid ? grid.children.length : 0));
check("الترجمة المصرية ظاهرة تحت رسالة الدارجة", grid.querySelectorAll(".lq-tr").length >= 1);

APP._go("fr");
grid = byId(body, "langGrid");
check("قسم الفرنسي بيعرض 100 كارت", grid && grid.children.length === 100, "وجدنا " + (grid ? grid.children.length : 0));
check("نص فرنسي باتجاه LTR", grid.querySelectorAll(".lq-ltr").length >= 1);
check("القصائد فيها أسطر متعددة", grid.textContent.indexOf("\n") !== -1 || grid.querySelectorAll(".lq-poem-card").length === 15);

APP._go("shared");
let sharedList = byId(body, "sharedList");
check("قسم المشترك بيعرض 40 كارت", sharedList && sharedList.children.length === 40, "وجدنا " + (sharedList ? sharedList.children.length : 0));
const chooseCards = sharedList.querySelectorAll(".lq-kind-choose");
check("في 5 كروت «اختاري لغتك»", chooseCards.length === 5, "وجدنا " + chooseCards.length);
const chooseBtn = chooseCards[0].querySelector('[data-lang="fr"]');
clickNode(chooseBtn);
const replyNode = chooseCards[0].querySelector(".lq-choose-reply");
check("اختيار اللغة بيعرض الرد فورًا", chooseBtn.classList.contains("active") && !replyNode.classList.contains("hidden") && replyNode.textContent.indexOf("Je t'aime") !== -1, replyNode.textContent.slice(0, 60));
check("اختيار اللغة بيتحفظ كتفضيل", APP._state.pref === "fr" && store["reem.languages.preference"] === '"fr"');

APP._go("dictionary");
let dictList = byId(body, "dictList");
check("القاموس بيعرض 100 مفردة", dictList && dictList.children.length === 100, "وجدنا " + (dictList ? dictList.children.length : 0));
const dictSearch = byId(body, "langDictSearch");
dictSearch.value = "كنبغيك";
inputNode(dictSearch);
dictList = byId(body, "dictList");
check("البحث في القاموس بيفلتر النتائج", dictList.children.length > 0 && dictList.children.length < 100, "وجدنا " + dictList.children.length);

APP._go("random");
check("صفحة الرسالة العشوائية بتعرض كارت", root.querySelectorAll(".lq-card").length >= 1);

APP._go("letter");
check("صفحة «رسالة من زياد» بتعرض ورقة رسالة", root.querySelectorAll(".lq-letter-paper").length === 1);
const letterText = root.querySelector(".lq-letter-paper").textContent;
check("الرسالة فيها نص طويل وتوقيع زياد", letterText.length > 300 && letterText.indexOf("زياد") !== -1, "طول النص " + letterText.length);
check("زر «رسالة تانية من زياد» موجود", root.querySelectorAll('[data-act="letter-again"]').length === 1);

APP._go("favorites");
check("صفحة المفضلة فيها الرسالة المحفوظة", root.querySelectorAll(".lq-card").length === 1);

check("أزرار الصوت مخفية لما TTS مش متاح", !hasSpeechButtons());

const daily = APP._daily();
check("رسالة اليوم ثابتة في نفس اليوم", daily && APP._daily() && daily.item.id === APP._daily().item.id);
check("رسالة اليوم من ضمن الـ300", !!daily && L.pieces.concat(L.shared).some(x => x.id === daily.item.id));

/* نسخة TTS متاحة: لازم يظهر زر الصوت بدون تشغيل تلقائي */
const sandbox2 = {
  document: sandbox.document,
  navigator: sandbox.navigator,
  localStorage: sandbox.localStorage,
  console: console,
  setTimeout: () => 0,
  clearTimeout: () => {},
  SpeechSynthesisUtterance: function (t) { this.text = t; },
  speechSynthesis: { cancel: function () {}, speak: function () { spoken = true; }, getVoices: function () { return []; } }
};
let spoken = false;
sandbox2.window = sandbox2;
vm.createContext(sandbox2);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "languages-data.js"), "utf8"), sandbox2);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "languages.js"), "utf8"), sandbox2);
sandbox2.REEM_LANG.init();
sandbox2.REEM_LANG.open();
sandbox2.REEM_LANG._go("eg");
const hasSpeak = root.querySelectorAll("button").some(b => b.textContent.indexOf("🔊") !== -1);
check("زر الصوت بيظهر لما TTS متاح", hasSpeak);
check("الصوت مش بيشتغل تلقائيًا", spoken === false);
const speakBtn = root.querySelectorAll("button").filter(b => b.textContent.indexOf("🔊") !== -1)[0];
clickNode(speakBtn);
check("الضغط على زر الصوت بيشغّل القراءة", spoken === true);

/* ---------- النتيجة ---------- */
console.log("\n================================================");
if (failures === 0) {
  console.log("النتيجة: ناجح — " + passed + " اختبارًا، 0 فشل");
  console.log("300 رسالة (60 مصري + 100 دارجة + 100 فرنسي + 40 مشتركة) + قاموس 100 مفردة.");
  process.exit(0);
} else {
  console.log("النتيجة: فشل — " + failures + " اختبارًا فشل من " + (passed + failures));
  process.exit(1);
}


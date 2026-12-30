#!/usr/bin/env node
/* REEM — اختبار بيانات الموقع وملفاته
   التشغيل:  node tests/test_ideas.js  */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
let failures = 0;
let passed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed++;
    console.log("  [PASS] " + name);
  } else {
    failures++;
    console.log("  [FAIL] " + name + (detail ? " — " + detail : ""));
  }
}

function norm(s) {
  return String(s)
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

console.log("REEM — مساحة من الاحتمالات | اختبار الموقع");
console.log("==========================================");

/* ---------- 1) تحميل البيانات ---------- */
console.log("\n[1] بيانات الأفكار (js/ideas.js)");
const ideasSrc = fs.readFileSync(path.join(ROOT, "js", "ideas.js"), "utf8");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(ideasSrc, ctx);
const D = ctx.window.REEM_DATA;

check("البيانات محمّلة (window.REEM_DATA)", !!D && Array.isArray(D.ideas) && Array.isArray(D.categories));

const cats = D.categories || [];
const ideas = D.ideas || [];
const catIds = new Set(cats.map(c => c.id));
const catNames = new Set(cats.map(c => c.name));

check("عدد المجالات = 25", cats.length === 25, "وجدنا " + cats.length);
check("عدد الأفكار = 500", ideas.length === 500, "وجدنا " + ideas.length);
check("أسماء المجالات فريدة", catNames.size === cats.length);
check("معرفات المجالات فريدة", catIds.size === cats.length);

const perCat = {};
cats.forEach(c => (perCat[c.id] = 0));
ideas.forEach(it => { if (perCat[it.cat] != null) perCat[it.cat]++; });

let all20 = true;
cats.forEach(c => {
  const n = perCat[c.id];
  if (n !== 20) all20 = false;
  check("مجال «" + c.name + "» فيه 20 فكرة", n === 20, "وجدنا " + n);
  if (c.count !== 20) check("count في البيانات = 20 لـ «" + c.name + "»", false, "count=" + c.count);
});
check("كل المجالات 20 فكرة", all20);

/* ---------- 2) صحة كل فكرة ---------- */
console.log("\n[2] صحة الأفكار");
const ids = new Set();
let idsOk = true, catOk = true, textOk = true, minLen = 999, maxLen = 0;
const normSeen = new Map();
let dups = [];
let empty = [];
ideas.forEach((it, i) => {
  if (!Number.isInteger(it.id) || it.id < 1 || it.id > 500 || ids.has(it.id)) idsOk = false;
  ids.add(it.id);
  if (!catIds.has(it.cat)) catOk = false;
  const t = typeof it.text === "string" ? it.text.trim() : "";
  if (t.length < 8) { textOk = false; empty.push(it.id + ": " + JSON.stringify(t)); }
  minLen = Math.min(minLen, t.length);
  maxLen = Math.max(maxLen, t.length);
  const k = norm(t);
  if (normSeen.has(k)) dups.push(it.id + " = " + normSeen.get(k));
  else normSeen.set(k, it.id);
});
check("الترقيم 1..500 فريد ومتسلسل", idsOk && ids.size === 500);
check("كل الأفكار تنتمي لمجال موجود", catOk);
check("نصوص الأفكار غير فارغة وطولها ≥ 8 أحرف", textOk, empty.slice(0, 5).join(" | "));
check("مفيش أي تكرار في النصوص (بعد التطبيع)", dups.length === 0, dups.slice(0, 5).join(" | "));
console.log("     أقصر فكرة: " + minLen + " حرفًا | أطول فكرة: " + maxLen + " حرفًا");

/* ---------- 3) المفاجآت وتحديات اليوم ---------- */
console.log("\n[3] المفاجآت وتحديات اليوم");
check("صندوق المفاجآت فيه 12 بطاقة أو أكثر", Array.isArray(D.surprises) && D.surprises.length >= 12, "وجدنا " + (D.surprises || []).length);
check("كل مفاجأة فيها نوع وعنوان ونص", (D.surprises || []).every(s => s.type && s.title && s.text));
check("تحديات اليوم 30 تحدّيًا أو أكثر", Array.isArray(D.dailyChallenges) && D.dailyChallenges.length >= 30, "وجدنا " + (D.dailyChallenges || []).length);
check("تحديات اليوم كلها نصوص غير مكررة", new Set((D.dailyChallenges || []).map(norm)).size === (D.dailyChallenges || []).length);

/* ---------- 4) الملفات والروابط ---------- */
console.log("\n[4] ملفات الموقع");
const files = [
  "index.html", "css/style.css", "js/ideas.js", "js/app.js", "js/gate.js",
  "js/sha256.js", "README.md", "tools/set-password.py", "tests/test_ideas.js"
];
files.forEach(f => check("موجود: " + f, fs.existsSync(path.join(ROOT, f))));

const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
["css/style.css", "js/sha256.js", "js/ideas.js", "js/app.js", "js/gate.js"].forEach(ref => {
  check("index.html بيلينك على " + ref, html.includes(ref));
});
check("الصفحة عربي RTL", /<html[^>]*lang="ar"[^>]*dir="rtl"/.test(html));

/* ---------- 5) كل العناصر اللي الكود بيستدعيها موجودة في HTML ---------- */
console.log("\n[5] تطابق العناصر بين HTML والكود");
const htmlIds = new Set();
let m;
const idRe = /\bid="([^"]+)"/g;
while ((m = idRe.exec(html))) htmlIds.add(m[1]);

function collectIds(file) {
  const src = fs.readFileSync(path.join(ROOT, file), "utf8");
  const found = new Set();
  let mm;
  const re1 = /getElementById\(\s*["']([^"']+)["']\s*\)/g;
  while ((mm = re1.exec(src))) found.add(mm[1]);
  const re2 = /\$\(\s*["']#([A-Za-z0-9_-]+)["']\s*\)/g;
  while ((mm = re2.exec(src))) found.add(mm[1]);
  const re3 = /querySelector\(\s*["']#([A-Za-z0-9_-]+)["']\s*\)/g;
  while ((mm = re3.exec(src))) found.add(mm[1]);
  return found;
}
const usedIds = new Set([...collectIds("js/app.js"), ...collectIds("js/gate.js")]);
let missing = [];
usedIds.forEach(id => { if (!htmlIds.has(id)) missing.push(id); });
check("كل الـ ids اللي الكود بيستخدمها موجودة في index.html (" + usedIds.size + " عنصرًا)", missing.length === 0, missing.join(", "));

/* ---------- 6) SHA-256 ---------- */
console.log("\n[6] دالة SHA-256 البديلة");
const shaCtx = { window: {} };
vm.createContext(shaCtx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "sha256.js"), "utf8"), shaCtx);
const jsSha = shaCtx.window.reemSha256;
const vectors = ["", "abc", "reem::v1::reem2026", "مرحبا بالعالم", "a".repeat(1000), "خط عربي ١٢٣ !@#"];
let shaOk = true;
vectors.forEach(v => {
  const expected = crypto.createHash("sha256").update(v, "utf8").digest("hex");
  const got = jsSha ? jsSha(v) : "missing";
  if (got !== expected) { shaOk = false; console.log("     اختلاف على: " + JSON.stringify(v.slice(0, 20))); }
});
check("نتائج SHA-256 مطابقة للمعيار (" + vectors.length + " حالات)", shaOk);

const gateSrc = fs.readFileSync(path.join(ROOT, "js", "gate.js"), "utf8");
check("gate.js فيه hash بصيغة 64 hex", /PASSWORD_HASH\s*=\s*"[0-9a-f]{64}"/.test(gateSrc));
check("gate.js بيستخدم crypto.subtle مع بديل", /crypto\.subtle/.test(gateSrc) && /reemSha256/.test(gateSrc));

/* ---------- 7) جدول عدد الأفكار لكل مجال ---------- */
console.log("\n[7] عدد الأفكار لكل مجال");
cats.forEach((c, i) => {
  console.log("  " + String(i + 1).padStart(2, "0") + ". " + c.name.padEnd(26, " ") + " : " + perCat[c.id]);
});

/* ---------- النتيجة ---------- */
console.log("\n==========================================");
if (failures === 0) {
  console.log("النتيجة: ناجح — " + passed + " اختبارًا، 0 فشل");
  console.log("500 فكرة في 25 مجالًا، 20 فكرة لكل مجال، بدون تكرار.");
  process.exit(0);
} else {
  console.log("النتيجة: فشل — " + failures + " اختبارًا فشل من " + (passed + failures));
  process.exit(1);
}

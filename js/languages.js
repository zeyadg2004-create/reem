/* REEM — عالم بثلاث لغات وقلب واحد | منطق القسم الجديد
   يعتمد على window.REEM_LANG_DATA (js/languages-data.js) */
(function () {
  "use strict";

  var D = window.REEM_LANG_DATA || { pieces: [], shared: [], dictionary: [], langs: {}, cats: {}, feelings: {} };
  var SIGN = (D.meta && D.meta.signature) || "ZEYAD ♡ REEM";
  var TTS_OK = (typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function");

  var KEY = {
    fav: "reem.languages.favourites",
    pref: "reem.languages.preference"
  };

  var PIECE_MAP = {};
  D.pieces.forEach(function (p) { PIECE_MAP[p.id] = p; });
  var SHARED_MAP = {};
  D.shared.forEach(function (s) { SHARED_MAP[s.id] = s; });

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  var savedFavs = loadJSON(KEY.fav, []);
  var state = {
    view: "landing",
    prevView: "landing",
    pref: (function () { var p = loadJSON(KEY.pref, "all"); return (p === "eg" || p === "ma" || p === "fr") ? p : "all"; })(),
    favs: new Set(Array.isArray(savedFavs) ? savedFavs : []),
    query: "",
    feeling: "all",
    favOnly: false,
    sharedKind: "all",
    dictLang: "all",
    dictQuery: "",
    chosen: {},
    lastRandomId: null,
    letterId: null,
    lastLetterId: null,
    randomId: null,
    started: false
  };

  var root = null;
  var toastTimer = null;

  function $(sel, el) { return (el || document).querySelector(sel); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function norm(s) {
    s = String(s == null ? "" : s);
    try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {}
    s = s.replace(/[\u064B-\u0652\u0640]/g, "");
    s = s.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
    return s.replace(/[\s\u00A0]+/g, " ").trim().toLowerCase();
  }
  function pad2(n) { return ("0" + n).slice(-2); }

  function isFav(id) { return state.favs.has(id); }
  function setFav(id, on) {
    if (on) state.favs.add(id); else state.favs.delete(id);
    saveJSON(KEY.fav, Array.from(state.favs));
    var c = document.getElementById("langFavCount");
    if (c) c.textContent = String(state.favs.size);
  }
  function toggleFav(id) {
    var on = !isFav(id);
    setFav(id, on);
    return on;
  }

  function toast(msg) {
    var t = document.getElementById("langToast");
    if (!t) {
      t = el("div", "lq-toast");
      t.id = "langToast";
      t.setAttribute("role", "status");
      t.setAttribute("aria-live", "polite");
      var host = document.getElementById("sec-languages") || document.body;
      host.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  function shareText(text) {
    if (navigator.share) {
      navigator.share({ title: "REEM — عالم بثلاث لغات وقلب واحد", text: text }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyText(text).then(function (ok) { if (ok) toast("اتنسخت الرسالة عشان تبعتهي"); });
      });
    } else {
      copyText(text).then(function (ok) {
        if (ok) toast("المشاركة مش متاحة هنا، فنسخت لك الرسالة");
      });
    }
  }

  function speechCode(lang) {
    if (lang === "fr") return "fr-FR";
    if (lang === "ma") return "ar-MA";
    return "ar-EG";
  }
  function speak(text, lang) {
    if (!TTS_OK) { toast("القراءة الصوتية مش متاحة في المتصفح ده"); return; }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      var code = speechCode(lang);
      u.lang = code;
      var two = code.slice(0, 2).toLowerCase();
      var voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      for (var i = 0; i < voices.length; i++) {
        var vl = String(voices[i].lang || "").replace("_", "-").toLowerCase();
        if (vl === code.toLowerCase()) { u.voice = voices[i]; break; }
        if (!u.voice && vl.indexOf(two) === 0) u.voice = voices[i];
      }
      u.rate = 1;
      window.speechSynthesis.speak(u);
    } catch (e) { toast("تعذّرت القراءة الصوتية"); }
  }

  /* ---------------- labels ---------------- */
  function langName(lang) {
    if (lang === "eg") return "مصري";
    if (lang === "ma") return "دارجة مغربية";
    if (lang === "fr") return "فرنسي";
    if (lang === "shared") return "ثلاث لغات وقلب واحد";
    return lang;
  }
  function catLabel(lang, cat) {
    var m = (D.cats && D.cats[lang]) || {};
    return m[cat] || cat || "";
  }
  function feelingLabel(f) { return (D.feelings && D.feelings[f]) || f || ""; }
  function pieceLabel(p) {
    return langName(p.lang) + " · " + catLabel(p.lang, p.cat);
  }
  function sharedKindLabel(k) { return catLabel("shared", k); }

  function piecePlainText(p) {
    var out = p.text;
    if (p.eg) out += "\n\n" + p.eg;
    return out + "\n— " + SIGN;
  }
  function sharedPlainText(s) {
    if (s.kind === "trio" || s.kind === "same") {
      return (s.title ? s.title + "\n\n" : "") + s.eg + "\n\n" + s.ma + "\n\n" + s.fr + "\n\n" + (s.note || "") + "\n— " + SIGN;
    }
    if (s.kind === "compare") {
      return s.title + "\n\nمصري: " + s.eg + "\nدارجة: " + s.ma + "\nفرنسي: " + s.fr + "\n\n" + (s.note || "") + "\n— " + SIGN;
    }
    if (s.kind === "choose") {
      return s.prompt + "\n\nمصري: " + s.eg + "\nدارجة: " + s.ma + "\nفرنسي: " + s.fr + "\n— " + SIGN;
    }
    if (s.kind === "paris") return (s.title ? s.title + "\n\n" : "") + s.fr + "\n\n" + s.eg + "\n— " + SIGN;
    if (s.kind === "moroccan") return (s.title ? s.title + "\n\n" : "") + s.ma + "\n\n" + s.eg + "\n— " + SIGN;
    return s.title || "";
  }
  function itemPlainText(item, kind) {
    return kind === "shared" ? sharedPlainText(item) : piecePlainText(item);
  }
  function itemSpeak(item, kind) {
    if (kind === "shared") {
      if (item.kind === "paris") return { text: item.fr, lang: "fr" };
      if (item.kind === "moroccan") return { text: item.ma, lang: "ma" };
      if (item.kind === "compare" || item.kind === "trio" || item.kind === "same" || item.kind === "choose") return { text: item.eg, lang: "eg" };
      return { text: item.eg || item.ma || item.fr || "", lang: "eg" };
    }
    return { text: item.text, lang: item.lang };
  }

  /* ---------------- search ---------------- */
  function pieceMatches(p, q) {
    if (!q) return true;
    var hay = [p.text, p.eg || "", pieceLabel(p), feelingLabel(p.feel)].join(" ");
    return norm(hay).indexOf(q) !== -1;
  }
  function sharedMatches(s, q) {
    if (!q) return true;
    var hay = [s.title || "", s.eg || "", s.ma || "", s.fr || "", s.note || "", s.prompt || "", sharedKindLabel(s.kind)].join(" ");
    return norm(hay).indexOf(q) !== -1;
  }
  function dictMatches(e, q) {
    if (!q) return true;
    var hay = [e.term, e.pron, e.meaning, e.example, e.exampleEg].join(" ");
    return norm(hay).indexOf(q) !== -1;
  }

  /* ---------------- shared card builders ---------------- */
  function makeLangBlock(label, text, lang, extraCls) {
    var block = el("div", "lq-lang-block" + (extraCls ? " " + extraCls : ""));
    var head = el("div", "lq-lang-head");
    head.appendChild(el("span", "lq-lang-label", label));
    if (TTS_OK) {
      var sp = el("button", "lq-mini lq-speak", "🔊");
      sp.type = "button";
      sp.setAttribute("aria-label", "اسمعي النص " + label);
      sp.setAttribute("data-act", "speak");
      sp.setAttribute("data-text", text);
      sp.setAttribute("data-lang", lang);
      head.appendChild(sp);
    }
    block.appendChild(head);
    var body = el("p", "lq-lang-text" + (lang === "fr" ? " lq-ltr" : ""));
    if (lang === "fr") body.setAttribute("dir", "ltr");
    body.textContent = text;
    block.appendChild(body);
    return block;
  }

  function makeActions(id, kind, item) {
    var actions = el("div", "lq-actions");
    var fav = el("button", "lq-act", isFav(id) ? "★ محفوظة" : "☆ مفضلة");
    fav.type = "button";
    fav.setAttribute("data-act", "fav");
    fav.setAttribute("data-id", id);
    fav.setAttribute("aria-pressed", isFav(id) ? "true" : "false");
    actions.appendChild(fav);

    var cp = el("button", "lq-act", "نسخ");
    cp.type = "button";
    cp.setAttribute("data-act", "copy");
    cp.setAttribute("data-kind", kind);
    cp.setAttribute("data-id", id);
    actions.appendChild(cp);

    var sh = el("button", "lq-act", "مشاركة");
    sh.type = "button";
    sh.setAttribute("data-act", "share");
    sh.setAttribute("data-kind", kind);
    sh.setAttribute("data-id", id);
    actions.appendChild(sh);

    if (TTS_OK) {
      var spk = itemSpeak(item, kind);
      var sp = el("button", "lq-act", "🔊 سماع");
      sp.type = "button";
      sp.setAttribute("data-act", "speak");
      sp.setAttribute("data-text", spk.text);
      sp.setAttribute("data-lang", spk.lang);
      actions.appendChild(sp);
    }
    return actions;
  }

  function makePieceCard(p) {
    var card = el("article", "lq-card" + (p.cat === "letter" ? " lq-letter-card" : "") + (p.cat === "poem" ? " lq-poem-card" : ""));
    card.setAttribute("data-id", p.id);

    var top = el("div", "lq-top");
    top.appendChild(el("span", "lq-badge", pieceLabel(p)));
    top.appendChild(el("span", "lq-num", "#" + p.id.slice(-2)));
    card.appendChild(top);

    var body = el("div", "lq-text" + (p.lang === "fr" ? " lq-ltr" : ""));
    if (p.lang === "fr") body.setAttribute("dir", "ltr");
    body.textContent = p.text;
    card.appendChild(body);

    if (p.eg) {
      var tr = el("div", "lq-tr");
      tr.appendChild(el("span", "lq-tr-label", "بالعربي المصري"));
      var tp = el("p", "lq-tr-text");
      tp.textContent = p.eg;
      tr.appendChild(tp);
      card.appendChild(tr);
    }

    card.appendChild(makeActions(p.id, "piece", p));
    return card;
  }

  function makeSharedCard(s) {
    var card = el("article", "lq-card lq-shared-card lq-kind-" + s.kind);
    card.setAttribute("data-id", s.id);

    var top = el("div", "lq-top");
    top.appendChild(el("span", "lq-badge", sharedKindLabel(s.kind)));
    top.appendChild(el("span", "lq-num", "#" + s.id.slice(-2)));
    card.appendChild(top);

    if (s.title) {
      var h3 = el("h3", "lq-shared-title");
      h3.textContent = s.title;
      card.appendChild(h3);
    }

    if (s.kind === "trio" || s.kind === "same") {
      card.appendChild(makeLangBlock("مصري", s.eg, "eg"));
      card.appendChild(makeLangBlock("دارجة مغربية", s.ma, "ma"));
      card.appendChild(makeLangBlock("فرنسي", s.fr, "fr"));
      if (s.note) {
        var n = el("p", "lq-note");
        n.textContent = s.note;
        card.appendChild(n);
      }
    } else if (s.kind === "compare") {
      var grid = el("div", "lq-compare");
      [
        ["مصري", s.eg, "eg"],
        ["دارجة مغربية", s.ma, "ma"],
        ["فرنسي", s.fr, "fr"]
      ].forEach(function (row) {
        var cell = el("div", "lq-compare-cell");
        cell.appendChild(el("span", "lq-lang-label", row[0]));
        var ex = el("p", "lq-compare-expr" + (row[2] === "fr" ? " lq-ltr" : ""));
        if (row[2] === "fr") ex.setAttribute("dir", "ltr");
        ex.textContent = row[1];
        cell.appendChild(ex);
        if (TTS_OK) {
          var sp = el("button", "lq-mini", "🔊");
          sp.type = "button";
          sp.setAttribute("aria-label", "اسمعي " + row[1]);
          sp.setAttribute("data-act", "speak");
          sp.setAttribute("data-text", row[1]);
          sp.setAttribute("data-lang", row[2]);
          cell.appendChild(sp);
        }
        grid.appendChild(cell);
      });
      card.appendChild(grid);
      if (s.note) {
        var n2 = el("p", "lq-note");
        n2.textContent = s.note;
        card.appendChild(n2);
      }
    } else if (s.kind === "choose") {
      var prompt = el("p", "lq-choose-prompt");
      prompt.textContent = s.prompt;
      card.appendChild(prompt);

      var btns = el("div", "lq-choose-btns");
      [["eg", "مصري"], ["ma", "دارجة مغربية"], ["fr", "فرنسي"]].forEach(function (lg) {
        var b = el("button", "lq-choose-btn", lg[1]);
        b.type = "button";
        b.setAttribute("data-act", "choose-lang");
        b.setAttribute("data-id", s.id);
        b.setAttribute("data-lang", lg[0]);
        var cur = state.chosen[s.id] || null;
        if (cur === lg[0]) b.classList.add("active");
        b.setAttribute("aria-pressed", cur === lg[0] ? "true" : "false");
        btns.appendChild(b);
      });
      card.appendChild(btns);

      var chosen = state.chosen[s.id] || null;
      var replyWrap = el("div", "lq-choose-reply" + (chosen ? "" : " hidden"));
      replyWrap.setAttribute("data-reply-for", s.id);
      if (chosen) {
        var rl = el("span", "lq-lang-label", langName(chosen));
        replyWrap.appendChild(rl);
        var rp = el("p", "lq-choose-text" + (chosen === "fr" ? " lq-ltr" : ""));
        if (chosen === "fr") rp.setAttribute("dir", "ltr");
        rp.textContent = s[chosen];
        replyWrap.appendChild(rp);
        if (TTS_OK) {
          var sp2 = el("button", "lq-mini", "🔊");
          sp2.type = "button";
          sp2.setAttribute("data-act", "speak");
          sp2.setAttribute("data-text", s[chosen]);
          sp2.setAttribute("data-lang", chosen);
          sp2.setAttribute("aria-label", "اسمعي الرد");
          replyWrap.appendChild(sp2);
        }
      }
      card.appendChild(replyWrap);

      if (!chosen) {
        var hint = el("p", "lq-note lq-choose-hint");
        hint.setAttribute("data-hint-for", s.id);
        hint.textContent = "اختاري لغة وهتظهر الرسالة على طول.";
        card.appendChild(hint);
      }
    } else if (s.kind === "paris") {
      card.appendChild(makeLangBlock("Français", s.fr, "fr"));
      card.appendChild(makeLangBlock("بالعربي المصري", s.eg, "eg"));
    } else if (s.kind === "moroccan") {
      card.appendChild(makeLangBlock("دارجة مغربية", s.ma, "ma"));
      card.appendChild(makeLangBlock("بالعربي المصري", s.eg, "eg"));
    }

    card.appendChild(makeActions(s.id, "shared", s));
    return card;
  }

  /* ---------------- view pieces ---------------- */
  function viewHead(backLabel) {
    var head = el("div", "lq-viewhead");
    var back = el("button", "lq-back", "→ " + (backLabel || "رجوع"));
    back.type = "button";
    back.setAttribute("data-act", "back");
    head.appendChild(back);
    head.appendChild(el("span", "lq-sign", SIGN));
    return head;
  }

  function sectionHero(latinKicker, title, sub) {
    var wrap = el("div", "lq-hero");
    wrap.appendChild(el("p", "lq-kicker", latinKicker));
    var h = el("h2", "lq-title");
    h.textContent = title;
    wrap.appendChild(h);
    if (sub) wrap.appendChild(el("p", "lq-sub", sub));
    wrap.appendChild(el("p", "lq-sign lq-sign-big", SIGN));
    return wrap;
  }

  /* ---------------- landing ---------------- */
  function allPool() {
    var pool = [];
    D.pieces.forEach(function (p) { pool.push({ kind: "piece", item: p }); });
    D.shared.forEach(function (s) { pool.push({ kind: "shared", item: s }); });
    return pool;
  }
  function hashStr(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function dailyEntry() {
    var pool = allPool();
    if (!pool.length) return null;
    return pool[hashStr("reem-lang-" + todayKey()) % pool.length];
  }
  function pickRandomEntry(excludeId) {
    var pool = allPool();
    if (!pool.length) return null;
    var list = excludeId ? pool.filter(function (x) { return x.item.id !== excludeId; }) : pool;
    if (!list.length) list = pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  function renderLanding() {
    root.innerHTML = "";
    var page = el("div", "lq-page lq-landing");

    page.appendChild(sectionHero(
      "REEM — THE WORLD IN THREE LANGUAGES",
      "عالم بثلاث لغات\nوقلب واحد",
      "ثلاثمائة رسالة أصلية: مصري، دارجة مغربية، وفرنسي — ومعاها قاموس مئة مفردة. كل حاجة مكتوبة هنا من الأول، ومفيش حاجة منقولة من حد."
    ));

    var stats = el("div", "lq-stats");
    [
      ["٣٠٠", "رسالة"],
      ["٣", "لغات"],
      ["١٠٠", "مفردة في القاموس"]
    ].forEach(function (s) {
      var st = el("div", "lq-stat");
      st.appendChild(el("strong", null, s[0]));
      st.appendChild(el("span", null, s[1]));
      stats.appendChild(st);
    });
    page.appendChild(stats);

    var chapters = el("div", "lq-chapters");
    var defs = [
      { view: "eg", num: "٦٠", name: "مصري", sub: "رسائل حب، صباح ومساء، اشتياق، خواطر، حوارات، رسائل طويلة، ومفاجآت", icon: "✉" },
      { view: "ma", num: "١٠٠", name: "دارجة مغربية", sub: "حب، صباح ومساء، اشتياق، دلال، خواطر، حوارات، رسائل، ومفاجآت — ومعاها ترجمة مصرية", icon: "❀" },
      { view: "fr", num: "١٠٠", name: "فرنسي", sub: "Amour, manque, pensées, poèmes, lettres, matin & soir, surprises — ومعاها ترجمة مصرية", icon: "✦" },
      { view: "shared", num: "٤٠", name: "ثلاث لغات وقلب واحد", sub: "رسائل بالثلاث لغات، مقارنات تعبيرات، اختاري لغتك، رسائل من باريس، وقلب بالمغربية", icon: "♡" }
    ];
    defs.forEach(function (d) {
      var b = el("button", "lq-chapter");
      b.type = "button";
      b.setAttribute("data-act", "open");
      b.setAttribute("data-view", d.view);

      var top = el("div", "lq-chapter-top");
      top.appendChild(el("span", "lq-chapter-icon", d.icon));
      top.appendChild(el("span", "lq-chapter-count", d.num));
      b.appendChild(top);

      var h3 = el("h3", null, d.name);
      b.appendChild(h3);
      b.appendChild(el("p", null, d.sub));
      var go = el("span", "lq-chapter-go", "افتحي الفصل ←");
      b.appendChild(go);
      chapters.appendChild(b);
    });
    page.appendChild(chapters);

    /* daily message */
    var daily = dailyEntry();
    var dailyBox = el("div", "lq-daily");
    var dhead = el("div", "lq-daily-head");
    dhead.appendChild(el("span", "lq-daily-title", "✦ رسالة اليوم"));
    dhead.appendChild(el("span", "lq-daily-date", todayKey()));
    dailyBox.appendChild(dhead);
    if (daily) {
      var slot = el("div", "lq-daily-slot");
      slot.appendChild(daily.kind === "shared" ? makeSharedCard(daily.item) : makePieceCard(daily.item));
      dailyBox.appendChild(slot);
    }
    page.appendChild(dailyBox);

    /* quick tools */
    var tools = el("div", "lq-tools");
    [
      ["random", "✧ رسالة عشوائية"],
      ["letter", "♡ رسالة من زياد"],
      ["dict", "⌕ القاموس"],
      ["favs", "★ مفضلتي (" + state.favs.size + ")"]
    ].forEach(function (t) {
      var b = el("button", "lq-tool-btn", t[1]);
      b.type = "button";
      b.setAttribute("data-act", t[0]);
      tools.appendChild(b);
    });
    page.appendChild(tools);

    /* language preference */
    var prefBox = el("div", "lq-pref");
    prefBox.appendChild(el("p", "lq-pref-title", "لغتها المفضلة — بتتحفظ على جهازها"));
    var row = el("div", "lq-pref-row");
    [["all", "الثلاثة"], ["eg", "مصري"], ["ma", "دارجة مغربية"], ["fr", "فرنسي"]].forEach(function (p) {
      var b = el("button", "lq-chip" + (state.pref === p[0] ? " active" : ""), p[1]);
      b.type = "button";
      b.setAttribute("data-act", "set-pref");
      b.setAttribute("data-pref", p[0]);
      b.setAttribute("aria-pressed", state.pref === p[0] ? "true" : "false");
      row.appendChild(b);
    });
    prefBox.appendChild(row);
    page.appendChild(prefBox);

    page.appendChild(el("p", "lq-foot", "المفضلة والاختيارات بتتحفظ على الجهاز بس. مفيش حاجة بتتبعت لأي مكان."));
    root.appendChild(page);
  }

  /* ---------------- language sections ---------------- */
  function feelingsFor(lang) {
    var seen = {};
    var out = [];
    D.pieces.forEach(function (p) {
      if (p.lang === lang && !seen[p.feel]) { seen[p.feel] = true; out.push(p.feel); }
    });
    return out;
  }

  function renderLang(lang) {
    root.innerHTML = "";
    var info = D.langs[lang] || { name: lang, count: 0 };
    var page = el("div", "lq-page lq-section-page");

    page.appendChild(viewHead("رجوع للفصول"));

    var head = el("div", "lq-head");
    var h2 = el("h2", null, info.name);
    page.appendChild(h2);
    page.appendChild(el("p", "lq-head-sub", info.count + " رسالة أصلية · " + (lang === "eg" ? "من غير ترجمة" : "ومع كل رسالة ترجمة بالمصري")));
    page.appendChild(el("span", "lq-sign", SIGN));

    var toolbar = el("div", "lq-toolbar");
    var search = el("input", "lq-search");
    search.type = "search";
    search.id = "langSearch";
    search.placeholder = "ابحثي في الرسائل...";
    search.setAttribute("aria-label", "بحث في رسائل " + info.name);
    search.autocomplete = "off";
    search.value = state.query;
    toolbar.appendChild(search);
    page.appendChild(toolbar);

    var chipsRow = el("div", "lq-tools lq-tools-small");
    var favBtn = el("button", "lq-chip" + (state.favOnly ? " active" : ""), "★ المفضلة (" + state.favs.size + ")");
    favBtn.type = "button";
    favBtn.setAttribute("data-act", "toggle-fav-filter");
    favBtn.setAttribute("aria-pressed", state.favOnly ? "true" : "false");
    chipsRow.appendChild(favBtn);

    var rndBtn = el("button", "lq-chip", "✧ عشوائية");
    rndBtn.type = "button";
    rndBtn.setAttribute("data-act", "random-section");
    rndBtn.setAttribute("data-lang", lang);
    chipsRow.appendChild(rndBtn);

    var dictBtn = el("button", "lq-chip", "⌕ القاموس");
    dictBtn.type = "button";
    dictBtn.setAttribute("data-act", "dict");
    chipsRow.appendChild(dictBtn);
    page.appendChild(chipsRow);

    var feelWrap = el("div", "lq-chips");
    var allChip = el("button", "lq-chip" + (state.feeling === "all" ? " active" : ""), "الكل");
    allChip.type = "button";
    allChip.setAttribute("data-act", "set-feeling");
    allChip.setAttribute("data-feel", "all");
    feelWrap.appendChild(allChip);
    feelingsFor(lang).forEach(function (f) {
      var c = el("button", "lq-chip" + (state.feeling === f ? " active" : ""), feelingLabel(f));
      c.type = "button";
      c.setAttribute("data-act", "set-feeling");
      c.setAttribute("data-feel", f);
      feelWrap.appendChild(c);
    });
    page.appendChild(feelWrap);

    var count = el("p", "lq-count");
    count.id = "langCount";
    count.setAttribute("aria-live", "polite");
    page.appendChild(count);

    var grid = el("div", "lq-grid");
    grid.id = "langGrid";
    page.appendChild(grid);

    var empty = el("div", "lq-empty hidden");
    empty.id = "langEmpty";
    empty.appendChild(el("span", null, "✧"));
    empty.appendChild(el("p", null, "مفيش رسائل مطابقة. جرّبي كلمة أقصر أو امسحي الفلتر."));
    page.appendChild(empty);

    root.appendChild(page);
    renderLangCards(lang);
  }

  function renderLangCards(lang) {
    var grid = document.getElementById("langGrid");
    if (!grid) return;
    var q = norm(state.query);
    var list = D.pieces.filter(function (p) {
      if (p.lang !== lang) return false;
      if (state.favOnly && !isFav(p.id)) return false;
      if (state.feeling !== "all" && p.feel !== state.feeling) return false;
      return pieceMatches(p, q);
    });

    clear(grid);
    var frag = document.createDocumentFragment();
    list.forEach(function (p) { frag.appendChild(makePieceCard(p)); });
    grid.appendChild(frag);

    var total = D.pieces.filter(function (p) { return p.lang === lang; }).length;
    var count = document.getElementById("langCount");
    if (count) count.textContent = "ظهر " + list.length + " من " + total + " رسالة";
    var empty = document.getElementById("langEmpty");
    if (empty) empty.classList.toggle("hidden", list.length !== 0);
  }

  /* ---------------- shared ---------------- */
  function renderShared() {
    root.innerHTML = "";
    var page = el("div", "lq-page lq-section-page");
    page.appendChild(viewHead("رجوع للفصول"));

    var head = el("div", "lq-head");
    head.appendChild(el("h2", null, "ثلاث لغات وقلب واحد"));
    page.appendChild(head);
    page.appendChild(el("p", "lq-head-sub", "أربعون تجربة مشتركة بين المصري والدارجة المغربية والفرنسي."));
    page.appendChild(el("span", "lq-sign", SIGN));

    var toolbar = el("div", "lq-toolbar");
    var search = el("input", "lq-search");
    search.type = "search";
    search.id = "langSharedSearch";
    search.placeholder = "ابحثي في الرسائل المشتركة...";
    search.setAttribute("aria-label", "بحث في الرسائل المشتركة");
    search.autocomplete = "off";
    search.value = state.query;
    toolbar.appendChild(search);
    page.appendChild(toolbar);

    var chips = el("div", "lq-chips");
    var kinds = ["all", "trio", "compare", "choose", "paris", "moroccan", "same"];
    kinds.forEach(function (k) {
      var label = k === "all" ? "الكل" : sharedKindLabel(k);
      var n = k === "all" ? D.shared.length : D.shared.filter(function (s) { return s.kind === k; }).length;
      var c = el("button", "lq-chip" + (state.sharedKind === k ? " active" : ""), label + " (" + n + ")");
      c.type = "button";
      c.setAttribute("data-act", "set-shared-kind");
      c.setAttribute("data-kind", k);
      chips.appendChild(c);
    });
    page.appendChild(chips);

    var count = el("p", "lq-count");
    count.id = "sharedCount";
    count.setAttribute("aria-live", "polite");
    page.appendChild(count);

    var list = el("div", "lq-grid lq-shared-grid");
    list.id = "sharedList";
    page.appendChild(list);

    var empty = el("div", "lq-empty hidden");
    empty.id = "sharedEmpty";
    empty.appendChild(el("span", null, "✧"));
    empty.appendChild(el("p", null, "مفيش حاجة مطابقة هنا."));
    page.appendChild(empty);

    root.appendChild(page);
    renderSharedList();
  }

  function renderSharedList() {
    var listEl = document.getElementById("sharedList");
    if (!listEl) return;
    var q = norm(state.query);
    var list = D.shared.filter(function (s) {
      if (state.sharedKind !== "all" && s.kind !== state.sharedKind) return false;
      return sharedMatches(s, q);
    });
    clear(listEl);
    var frag = document.createDocumentFragment();
    list.forEach(function (s) { frag.appendChild(makeSharedCard(s)); });
    listEl.appendChild(frag);

    var count = document.getElementById("sharedCount");
    if (count) count.textContent = "ظهر " + list.length + " من " + D.shared.length + " رسالة مشتركة";
    var empty = document.getElementById("sharedEmpty");
    if (empty) empty.classList.toggle("hidden", list.length !== 0);
  }

  /* ---------------- dictionary ---------------- */
  function renderDictionary() {
    root.innerHTML = "";
    var page = el("div", "lq-page lq-section-page");
    page.appendChild(viewHead("رجوع"));

    var head = el("div", "lq-head");
    head.appendChild(el("h2", null, "القاموس"));
    page.appendChild(head);
    page.appendChild(el("p", "lq-head-sub", "خمسون مفردة مغربية وخمسون فرنسية: المعنى بالمصري، النطق بحروف عربية، ومثال طبيعي."));
    page.appendChild(el("span", "lq-sign", SIGN));

    var toolbar = el("div", "lq-toolbar");
    var search = el("input", "lq-search");
    search.type = "search";
    search.id = "langDictSearch";
    search.placeholder = "ابحثي عن كلمة أو معنى...";
    search.setAttribute("aria-label", "بحث في القاموس");
    search.autocomplete = "off";
    search.value = state.dictQuery;
    toolbar.appendChild(search);
    page.appendChild(toolbar);

    var chips = el("div", "lq-chips");
    [["all", "الكل (١٠٠)"], ["ma", "دارجة مغربية (٥٠)"], ["fr", "فرنسي (٥٠)"]].forEach(function (c) {
      var b = el("button", "lq-chip" + (state.dictLang === c[0] ? " active" : ""), c[1]);
      b.type = "button";
      b.setAttribute("data-act", "set-dict-lang");
      b.setAttribute("data-lang", c[0]);
      chips.appendChild(b);
    });
    page.appendChild(chips);

    var count = el("p", "lq-count");
    count.id = "dictCount";
    count.setAttribute("aria-live", "polite");
    page.appendChild(count);

    var list = el("div", "lq-dict-list");
    list.id = "dictList";
    page.appendChild(list);

    var empty = el("div", "lq-empty hidden");
    empty.id = "dictEmpty";
    empty.appendChild(el("span", null, "✧"));
    empty.appendChild(el("p", null, "مش لاقية الكلمة دي. جرّبي كلمة تانية."));
    page.appendChild(empty);

    root.appendChild(page);
    renderDictList();
  }

  function makeDictItem(e) {
    var item = el("article", "lq-dict-item");
    var top = el("div", "lq-dict-top");
    var term = el("h3", "lq-dict-term" + (e.lang === "fr" ? " lq-ltr" : ""));
    if (e.lang === "fr") term.setAttribute("dir", "ltr");
    term.textContent = e.term;
    top.appendChild(term);
    top.appendChild(el("span", "lq-dict-lang", e.lang === "ma" ? "دارجة" : "Français"));
    if (TTS_OK) {
      var sp = el("button", "lq-mini", "🔊");
      sp.type = "button";
      sp.setAttribute("data-act", "speak");
      sp.setAttribute("data-text", e.term + ". " + e.example);
      sp.setAttribute("data-lang", e.lang);
      sp.setAttribute("aria-label", "اسمعي " + e.term);
      top.appendChild(sp);
    }
    item.appendChild(top);

    var pron = el("p", "lq-dict-pron");
    pron.appendChild(el("span", "lq-pron-label", "النطق: "));
    pron.appendChild(document.createTextNode(e.pron));
    item.appendChild(pron);

    var meaning = el("p", "lq-dict-meaning");
    meaning.appendChild(el("span", "lq-pron-label", "بالمصري: "));
    meaning.appendChild(document.createTextNode(e.meaning));
    item.appendChild(meaning);

    var ex = el("p", "lq-dict-example" + (e.lang === "fr" ? " lq-ltr" : ""));
    if (e.lang === "fr") ex.setAttribute("dir", "ltr");
    ex.textContent = e.example;
    item.appendChild(ex);

    var exEg = el("p", "lq-dict-example-eg");
    exEg.textContent = e.exampleEg;
    item.appendChild(exEg);

    return item;
  }

  function renderDictList() {
    var listEl = document.getElementById("dictList");
    if (!listEl) return;
    var q = norm(state.dictQuery);
    var list = D.dictionary.filter(function (e) {
      if (state.dictLang !== "all" && e.lang !== state.dictLang) return false;
      return dictMatches(e, q);
    });
    clear(listEl);
    var frag = document.createDocumentFragment();
    list.forEach(function (e) { frag.appendChild(makeDictItem(e)); });
    listEl.appendChild(frag);

    var count = document.getElementById("dictCount");
    if (count) count.textContent = "ظهر " + list.length + " من " + D.dictionary.length + " مفردة";
    var empty = document.getElementById("dictEmpty");
    if (empty) empty.classList.toggle("hidden", list.length !== 0);
  }

  /* ---------------- favorites ---------------- */
  function renderFavorites() {
    root.innerHTML = "";
    var page = el("div", "lq-page lq-section-page");
    page.appendChild(viewHead("رجوع"));
    var head = el("div", "lq-head");
    head.appendChild(el("h2", null, "مفضلتي"));
    page.appendChild(head);
    page.appendChild(el("p", "lq-head-sub", "كل الرسائل اللي حفظتيها من كل اللغات. بتفضل محفوظة على الجهاز."));
    page.appendChild(el("span", "lq-sign", SIGN));

    var list = el("div", "lq-grid");
    var ids = Array.from(state.favs);
    if (!ids.length) {
      var empty = el("div", "lq-empty");
      empty.appendChild(el("span", null, "☆"));
      empty.appendChild(el("p", null, "لسه مفيش حاجة في المفضلة. اضغطي ☆ على أي رسالة تحبيها."));
      page.appendChild(empty);
      root.appendChild(page);
      return;
    }
    var count = el("p", "lq-count", "محفوظ عندك " + ids.length + " رسالة");
    page.appendChild(count);

    ids.forEach(function (id) {
      if (PIECE_MAP[id]) list.appendChild(makePieceCard(PIECE_MAP[id]));
      else if (SHARED_MAP[id]) list.appendChild(makeSharedCard(SHARED_MAP[id]));
    });
    page.appendChild(list);
    root.appendChild(page);
  }

  /* ---------------- random ---------------- */
  function renderRandom() {
    if (!state.randomId) {
      var e = pickRandomEntry(null);
      if (e) state.randomId = e.item.id;
    }
    root.innerHTML = "";
    var page = el("div", "lq-page lq-section-page");
    page.appendChild(viewHead("رجوع"));
    var head = el("div", "lq-head");
    head.appendChild(el("h2", null, "رسالة عشوائية"));
    page.appendChild(head);
    page.appendChild(el("p", "lq-head-sub", "رسالة من أي لغة ومن أي نوع، وكل مرة مختلفة."));
    page.appendChild(el("span", "lq-sign", SIGN));

    var slot = el("div", "lq-random-slot");
    if (PIECE_MAP[state.randomId]) slot.appendChild(makePieceCard(PIECE_MAP[state.randomId]));
    else if (SHARED_MAP[state.randomId]) slot.appendChild(makeSharedCard(SHARED_MAP[state.randomId]));
    page.appendChild(slot);

    var again = el("button", "lq-tool-btn lq-center-btn", "✧ رسالة تانية");
    again.type = "button";
    again.setAttribute("data-act", "random-again");
    page.appendChild(again);

    root.appendChild(page);
  }

  /* ---------------- letter from Ziyad ---------------- */
  function lettersPool() {
    var pool = D.pieces.filter(function (p) { return p.cat === "letter"; });
    if (state.pref !== "all") {
      var filtered = pool.filter(function (p) { return p.lang === state.pref; });
      if (filtered.length) return filtered;
    }
    return pool;
  }
  function renderLetter(pickNew) {
    var pool = lettersPool();
    if (!pool.length) { renderLanding(); return; }
    if (pickNew || !state.letterId) {
      var list = pool.filter(function (p) { return p.id !== state.lastLetterId; });
      if (!list.length) list = pool;
      var chosen = list[Math.floor(Math.random() * list.length)];
      state.letterId = chosen.id;
      state.lastLetterId = chosen.id;
    }
    var letter = PIECE_MAP[state.letterId] || pool[0];

    root.innerHTML = "";
    var page = el("div", "lq-page lq-section-page");
    page.appendChild(viewHead("رجوع"));

    var head = el("div", "lq-head");
    head.appendChild(el("h2", null, "رسالة من زياد"));
    page.appendChild(head);
    page.appendChild(el("p", "lq-head-sub", "رسالة طويلة بلغة واحدة من اللغات الثلاث" + (state.pref !== "all" ? " (اللغة المختارة: " + langName(state.pref) + ")" : "") + "."));
    page.appendChild(el("span", "lq-sign", SIGN));

    var wrap = el("div", "lq-letter-wrap");
    var card = el("article", "lq-letter-paper");
    card.setAttribute("data-id", letter.id);

    var top = el("div", "lq-top");
    top.appendChild(el("span", "lq-badge", langName(letter.lang) + " · " + catLabel(letter.lang, letter.cat)));
    top.appendChild(el("span", "lq-num", "#" + letter.id.slice(-2)));
    card.appendChild(top);

    var body = el("div", "lq-letter-text" + (letter.lang === "fr" ? " lq-ltr" : ""));
    if (letter.lang === "fr") body.setAttribute("dir", "ltr");
    body.textContent = letter.text;
    card.appendChild(body);

    if (letter.eg) {
      var tr = el("div", "lq-tr lq-letter-tr");
      tr.appendChild(el("span", "lq-tr-label", "بالعربي المصري"));
      var tp = el("p", "lq-tr-text");
      tp.textContent = letter.eg;
      tr.appendChild(tp);
      card.appendChild(tr);
    }

    var sig = el("p", "lq-letter-sign", "— زياد ♡ ريم");
    card.appendChild(sig);
    card.appendChild(makeActions(letter.id, "piece", letter));
    wrap.appendChild(card);
    page.appendChild(wrap);

    var again = el("button", "lq-tool-btn lq-center-btn", "✧ رسالة تانية من زياد");
    again.type = "button";
    again.setAttribute("data-act", "letter-again");
    page.appendChild(again);

    root.appendChild(page);
  }

  /* ---------------- router ---------------- */
  function go(view, rememberPrev) {
    if (rememberPrev && state.view && state.view !== view) state.prevView = state.view;
    state.view = view;
    state.query = "";
    state.favOnly = false;
    state.feeling = "all";
    if (view !== "shared") { state.sharedKind = "all"; }
    if (view !== "dictionary") { state.dictLang = "all"; state.dictQuery = ""; }

    if (view === "landing") renderLanding();
    else if (view === "eg" || view === "ma" || view === "fr") renderLang(view);
    else if (view === "shared") renderShared();
    else if (view === "dictionary") renderDictionary();
    else if (view === "favorites") renderFavorites();
    else if (view === "letter") renderLetter(true);
    else if (view === "random") { state.randomId = null; renderRandom(); }
    else renderLanding();

    scrollTop();
  }
  function goBack() {
    var target = state.prevView && state.prevView !== state.view ? state.prevView : "landing";
    if (target === "random" || target === "letter") target = "landing";
    go(target, false);
  }
  function scrollTop() {
    try {
      var sec = document.getElementById("sec-languages");
      if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: "smooth", block: "start" });
      else window.scrollTo(0, 0);
    } catch (e) {}
  }

  /* ---------------- events ---------------- */
  function onRootClick(e) {
    var btn = e.target.closest ? e.target.closest("[data-act]") : null;
    if (!btn) return;
    var act = btn.getAttribute("data-act");

    if (act === "open") {
      go(btn.getAttribute("data-view"), true);
    } else if (act === "back") {
      goBack();
    } else if (act === "set-pref") {
      var pref = btn.getAttribute("data-pref");
      state.pref = (pref === "eg" || pref === "ma" || pref === "fr") ? pref : "all";
      saveJSON(KEY.pref, state.pref);
      toast("اتحفظت لغتها المفضلة: " + (state.pref === "all" ? "الثلاثة" : langName(state.pref)));
      renderLanding();
    } else if (act === "random") {
      state.randomId = null;
      go("random", true);
    } else if (act === "random-again") {
      var cur = state.randomId;
      var nxt = pickRandomEntry(cur);
      state.randomId = nxt ? nxt.item.id : null;
      renderRandom();
    } else if (act === "random-section") {
      var lg = btn.getAttribute("data-lang");
      var pool = D.pieces.filter(function (p) { return p.lang === lg; });
      if (pool.length) {
        var pick = pool[Math.floor(Math.random() * pool.length)];
        /* show in the random view, but keep the section as return point */
        var backView = state.view;
        state.randomId = pick.id;
        state.view = "random";
        state.prevView = backView;
        root.innerHTML = "";
        var page = el("div", "lq-page lq-section-page");
        page.appendChild(viewHead("رجوع"));
        var h = el("div", "lq-head");
        h.appendChild(el("h2", null, "رسالة عشوائية · " + langName(lg)));
        page.appendChild(h);
        page.appendChild(el("span", "lq-sign", SIGN));
        var slot = el("div", "lq-random-slot");
        slot.appendChild(makePieceCard(pick));
        page.appendChild(slot);
        var again = el("button", "lq-tool-btn lq-center-btn", "✧ رسالة تانية");
        again.type = "button";
        again.setAttribute("data-act", "random-section-again");
        again.setAttribute("data-lang", lg);
        page.appendChild(again);
        root.appendChild(page);
        scrollTop();
      }
    } else if (act === "random-section-again") {
      var lg2 = btn.getAttribute("data-lang");
      var pool2 = D.pieces.filter(function (p) { return p.lang === lg2; });
      if (pool2.length) {
        var pick2 = pool2[Math.floor(Math.random() * pool2.length)];
        state.randomId = pick2.id;
        renderRandom();
        /* restore section random heading? simple rerender random view with back to section */
      }
    } else if (act === "letter") {
      go("letter", true);
    } else if (act === "letter-again") {
      renderLetter(true);
      scrollTop();
    } else if (act === "dict") {
      go("dictionary", true);
    } else if (act === "favs") {
      go("favorites", true);
    } else if (act === "toggle-fav-filter") {
      state.favOnly = !state.favOnly;
      if (state.view === "eg" || state.view === "ma" || state.view === "fr") {
        renderLang(state.view);
      }
    } else if (act === "set-feeling") {
      state.feeling = btn.getAttribute("data-feel") || "all";
      var lang = state.view;
      if (lang === "eg" || lang === "ma" || lang === "fr") renderLang(lang);
    } else if (act === "set-shared-kind") {
      state.sharedKind = btn.getAttribute("data-kind") || "all";
      renderShared();
    } else if (act === "set-dict-lang") {
      state.dictLang = btn.getAttribute("data-lang") || "all";
      renderDictionary();
    } else if (act === "fav") {
      var id = btn.getAttribute("data-id");
      var on = toggleFav(id);
      btn.textContent = on ? "★ محفوظة" : "☆ مفضلة";
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      toast(on ? "اتضافت للمفضلة" : "اتشالت من المفضلة");
      if (state.view === "favorites") renderFavorites();
      else if (state.favOnly && (state.view === "eg" || state.view === "ma" || state.view === "fr")) renderLangCards(state.view);
    } else if (act === "copy") {
      var cid = btn.getAttribute("data-id");
      var ckind = btn.getAttribute("data-kind");
      var citem = ckind === "shared" ? SHARED_MAP[cid] : PIECE_MAP[cid];
      if (citem) {
        copyText(itemPlainText(citem, ckind)).then(function (ok) {
          toast(ok ? "اتنسخت الرسالة" : "المتصفح منع النسخ");
        });
      }
    } else if (act === "share") {
      var sid = btn.getAttribute("data-id");
      var skind = btn.getAttribute("data-kind");
      var sitem = skind === "shared" ? SHARED_MAP[sid] : PIECE_MAP[sid];
      if (sitem) shareText(itemPlainText(sitem, skind));
    } else if (act === "speak") {
      speak(btn.getAttribute("data-text") || "", btn.getAttribute("data-lang") || "eg");
    } else if (act === "choose-lang") {
      var sid2 = btn.getAttribute("data-id");
      var lg3 = btn.getAttribute("data-lang");
      state.chosen[sid2] = lg3;
      state.pref = lg3;
      saveJSON(KEY.pref, lg3);
      /* update card in place */
      var card = btn.closest ? btn.closest(".lq-shared-card") : null;
      if (card) {
        var allBtns = card.querySelectorAll(".lq-choose-btn");
        Array.prototype.forEach.call(allBtns, function (b) {
          var on2 = b === btn;
          b.classList.toggle("active", on2);
          b.setAttribute("aria-pressed", on2 ? "true" : "false");
        });
        var reply = card.querySelector('[data-reply-for="' + sid2 + '"]');
        var hint = card.querySelector('[data-hint-for="' + sid2 + '"]');
        if (hint) hint.classList.add("hidden");
        if (reply) {
          clear(reply);
          reply.classList.remove("hidden");
          var shared = SHARED_MAP[sid2];
          reply.appendChild(el("span", "lq-lang-label", langName(lg3)));
          var rp = el("p", "lq-choose-text" + (lg3 === "fr" ? " lq-ltr" : ""));
          if (lg3 === "fr") rp.setAttribute("dir", "ltr");
          rp.textContent = shared[lg3];
          reply.appendChild(rp);
          if (TTS_OK) {
            var sp = el("button", "lq-mini", "🔊");
            sp.type = "button";
            sp.setAttribute("data-act", "speak");
            sp.setAttribute("data-text", shared[lg3]);
            sp.setAttribute("data-lang", lg3);
            sp.setAttribute("aria-label", "اسمعي الرد");
            reply.appendChild(sp);
          }
        }
      }
      toast("لغتها المفضلة بقت: " + langName(lg3));
    }
  }

  function onRootInput(e) {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === "langSearch") {
      state.query = t.value || "";
      if (state.view === "eg" || state.view === "ma" || state.view === "fr") renderLangCards(state.view);
    } else if (t.id === "langSharedSearch") {
      state.query = t.value || "";
      renderSharedList();
    } else if (t.id === "langDictSearch") {
      state.dictQuery = t.value || "";
      renderDictList();
    }
  }

  function init() {
    if (state.started) return;
    state.started = true;
    root = document.getElementById("langRoot");
    if (!root) return;
    root.addEventListener("click", onRootClick);
    root.addEventListener("input", onRootInput);
  }

  function open() {
    if (!root) {
      root = document.getElementById("langRoot");
      if (root) {
        root.addEventListener("click", onRootClick);
        root.addEventListener("input", onRootInput);
      }
    }
    state.view = "landing";
    state.prevView = "landing";
    renderLanding();
  }

  window.REEM_LANG = {
    init: init,
    open: open,
    _state: state,
    _go: go,
    _daily: dailyEntry
  };
})();

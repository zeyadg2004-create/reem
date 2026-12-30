/* REEM — مساحة من الاحتمالات | منطق الموقع */
(function () {
  "use strict";

  var DATA = window.REEM_DATA || { categories: [], ideas: [], surprises: [], dailyChallenges: [] };
  var CAT_NAME = {};
  DATA.categories.forEach(function (c) { CAT_NAME[c.id] = c.name; });

  var KEY = {
    fav: "reem.favourites",
    notes: "reem.notes",
    moments: "reem.moments",
    wishes: "reem.wishes",
    challenge: "reem.challenge",
    surprises: "reem.surprises",
    random: "reem.randomLast"
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2800);
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      toast("المساحة المحلية في المتصفح اتملّت. امسحي شوية صور أو ملاحظات قديمة.");
      return false;
    }
  }

  function normAr(s) {
    s = String(s == null ? "" : s);
    s = s.replace(/[\u064B-\u0652\u0640]/g, "");
    s = s.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
    return s.replace(/\s+/g, " ").trim().toLowerCase();
  }
  function pad3(n) { return ("000" + n).slice(-3); }
  function todayStr(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function fmtDateTime(ts) {
    try {
      return new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(ts));
    } catch (e) {
      return new Date(ts).toLocaleString();
    }
  }
  function fmtDateOnly(d) {
    try {
      return new Intl.DateTimeFormat("ar-EG", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
    } catch (e) {
      return d.toDateString();
    }
  }

  var state = {
    cat: "all",
    favOnly: false,
    query: "",
    shown: 48,
    favs: new Set((function () { var f = load(KEY.fav, []); return Array.isArray(f) ? f : []; })()),
    randomId: null,
    notes: load(KEY.notes, []),
    editingNoteId: null,
    moments: load(KEY.moments, []),
    wishes: load(KEY.wishes, []),
    challenge: load(KEY.challenge, {}) || {},
    currentSection: "home"
  };
  if (!Array.isArray(state.notes)) state.notes = [];
  if (!Array.isArray(state.moments)) state.moments = [];
  if (!Array.isArray(state.wishes)) state.wishes = [];

  /* ================= التنقل ================= */
  var SECTIONS = ["home", "ideas", "languages", "random", "surprises", "notes", "moments", "wishes", "today"];

  function go(name, fromHash) {
    if (SECTIONS.indexOf(name) === -1) name = "home";
    state.currentSection = name;

    $$(".section").forEach(function (sec) {
      sec.classList.toggle("active", sec.dataset.section === name);
    });
    $$("#nav a").forEach(function (a) {
      var on = a.dataset.nav === name;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });

    if (!fromHash && location.hash !== "#" + name) {
      try { history.replaceState(null, "", "#" + name); } catch (e) { location.hash = name; }
    }

    if (name === "languages" && window.REEM_LANG && typeof window.REEM_LANG.open === "function") window.REEM_LANG.open();
    if (name === "random" && state.randomId == null) pickRandom();
    if (name === "today") renderToday();
    if (name === "notes") renderNotesList();
    if (name === "moments") renderMoments();
    if (name === "wishes") renderWishes();

    try { window.scrollTo(0, 0); } catch (e) {}
  }

  window.addEventListener("hashchange", function () {
    go((location.hash || "").replace("#", ""), true);
  });

  /* ================= المفضلة ================= */
  function toggleFav(id) {
    id = Number(id);
    if (state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
    save(KEY.fav, Array.from(state.favs));
    updateFavUI();
    if (state.favOnly) renderIdeas();
  }
  function updateFavUI() {
    var favs = state.favs;
    $$(".fav-btn").forEach(function (btn) {
      var id = Number(btn.dataset.id);
      var on = favs.has(id);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.textContent = on ? "★" : "☆";
    });
    var rnd = $("#randomFav");
    if (rnd && rnd.dataset.id) {
      var ron = favs.has(Number(rnd.dataset.id));
      rnd.setAttribute("aria-pressed", ron ? "true" : "false");
      rnd.textContent = ron ? "★" : "☆";
    }
    var fc = $("#favCount");
    if (fc) fc.textContent = String(favs.size);
  }

  /* ================= مكتبة الأفكار ================= */
  function buildChips() {
    var wrap = $("#catChips");
    if (!wrap) return;
    wrap.innerHTML = "";
    var all = document.createElement("button");
    all.type = "button"; all.className = "chip active"; all.dataset.cat = "all";
    all.textContent = "الكل (" + DATA.ideas.length + ")";
    wrap.appendChild(all);
    DATA.categories.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.dataset.cat = c.id;
      b.textContent = c.name + " (" + c.count + ")";
      wrap.appendChild(b);
    });
    wrap.addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      state.cat = btn.dataset.cat;
      state.shown = 48;
      $$(".chip", wrap).forEach(function (c) { c.classList.toggle("active", c === btn); });
      renderIdeas();
    });
  }

  function filteredIdeas() {
    var q = normAr(state.query);
    return DATA.ideas.filter(function (it) {
      if (state.cat !== "all" && it.cat !== state.cat) return false;
      if (state.favOnly && !state.favs.has(it.id)) return false;
      if (q) {
        var inText = normAr(it.text).indexOf(q) !== -1;
        var inCat = normAr(CAT_NAME[it.cat] || "").indexOf(q) !== -1;
        var inNum = String(it.id).indexOf(q.replace(/^#/, "")) !== -1 && /^#?\d+$/.test(q);
        if (!inText && !inCat && !inNum) return false;
      }
      return true;
    });
  }

  function makeIdeaCard(it) {
    var card = document.createElement("article");
    card.className = "idea-card";

    var top = document.createElement("div");
    top.className = "idea-top";

    var num = document.createElement("span");
    num.className = "idea-num";
    num.textContent = "#" + pad3(it.id);

    var cat = document.createElement("span");
    cat.className = "idea-cat";
    cat.textContent = CAT_NAME[it.cat] || it.cat;

    top.appendChild(cat);
    top.appendChild(num);
    card.appendChild(top);

    var p = document.createElement("p");
    p.className = "idea-text";
    p.textContent = it.text;
    card.appendChild(p);

    var foot = document.createElement("div");
    foot.className = "idea-foot";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fav-btn";
    btn.dataset.id = String(it.id);
    var on = state.favs.has(it.id);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", "أضيفي الفكرة " + it.id + " للمفضلة");
    btn.textContent = on ? "★" : "☆";
    btn.addEventListener("click", function () { toggleFav(it.id); });
    foot.appendChild(btn);
    card.appendChild(foot);

    return card;
  }

  function renderIdeas() {
    var grid = $("#ideasGrid");
    if (!grid) return;
    var list = filteredIdeas();
    var slice = list.slice(0, state.shown);

    grid.innerHTML = "";
    var frag = document.createDocumentFragment();
    slice.forEach(function (it) { frag.appendChild(makeIdeaCard(it)); });
    grid.appendChild(frag);

    var count = $("#ideaCount");
    if (count) count.textContent = "عدد النتائج: " + list.length + " من " + DATA.ideas.length + " فكرة";

    var empty = $("#ideasEmpty");
    var emptyText = $("#ideasEmptyText");
    if (list.length === 0) {
      empty.classList.remove("hidden");
      if (emptyText) {
        if (state.favOnly) emptyText.textContent = "لسه مفيش أفكار في المفضلة. اضغطي على النجمة ☆ في أي فكرة تحبيها.";
        else if (state.query) emptyText.textContent = "مفيش فكرة فيها الكلمات دي. جرّبي كلمة أقصر أو امسحي البحث.";
        else emptyText.textContent = "مفيش أفكار في المجال ده.";
      }
    } else {
      empty.classList.add("hidden");
    }

    var more = $("#loadMore");
    if (more) {
      var rest = list.length - slice.length;
      if (rest > 0) {
        more.classList.remove("hidden");
        more.textContent = "عرض المزيد (باقي " + rest + ")";
      } else {
        more.classList.add("hidden");
      }
    }
  }

  /* ================= فكرة عشوائية ================= */
  function pickRandom() {
    var pool = DATA.ideas;
    if (!pool.length) return;
    var last = load(KEY.random, []);
    if (!Array.isArray(last)) last = [];
    var candidates = pool.filter(function (it) { return last.indexOf(it.id) === -1; });
    if (!candidates.length) candidates = pool;
    var it = candidates[Math.floor(Math.random() * candidates.length)];
    last.push(it.id);
    if (last.length > 8) last = last.slice(last.length - 8);
    save(KEY.random, last);

    state.randomId = it.id;
    var num = $("#randomNum"), cat = $("#randomCat"), txt = $("#randomText"), fav = $("#randomFav");
    if (num) num.textContent = "#" + pad3(it.id);
    if (cat) cat.textContent = CAT_NAME[it.cat] || it.cat;
    if (txt) txt.textContent = it.text;
    if (fav) {
      fav.dataset.id = String(it.id);
      var on = state.favs.has(it.id);
      fav.setAttribute("aria-pressed", on ? "true" : "false");
      fav.textContent = on ? "★" : "☆";
    }
    var card = $("#randomCard");
    if (card) {
      card.classList.remove("pop");
      void card.offsetWidth;
      card.classList.add("pop");
    }
  }

  /* ================= صندوق المفاجآت ================= */
  function getSurpriseState() {
    var s = load(KEY.surprises, null);
    var today = todayStr();
    if (!s || s.date !== today || !Array.isArray(s.opened)) s = { date: today, opened: [] };
    return s;
  }

  function renderSurprises() {
    var grid = $("#surpriseGrid");
    if (!grid) return;
    var s = getSurpriseState();
    grid.innerHTML = "";

    (DATA.surprises || []).forEach(function (sp, idx) {
      var card = document.createElement("button");
      card.type = "button";
      card.className = "surprise-card" + (s.opened.indexOf(idx) !== -1 ? " opened" : "");
      card.dataset.idx = String(idx);
      card.setAttribute("aria-expanded", s.opened.indexOf(idx) !== -1 ? "true" : "false");

      var closed = document.createElement("span");
      closed.className = "s-closed";
      var mark = document.createElement("span");
      mark.className = "s-mark"; mark.textContent = "؟";
      var lab = document.createElement("span");
      lab.className = "s-label"; lab.textContent = "بطاقة رقم " + (idx + 1) + " · اضغطي للفتح";
      closed.appendChild(mark); closed.appendChild(lab);

      var body = document.createElement("span");
      body.className = "s-body";
      var type = document.createElement("span");
      type.className = "s-type"; type.textContent = sp.type || "مفاجأة";
      var title = document.createElement("span");
      title.className = "s-title"; title.textContent = sp.title || "";
      var text = document.createElement("span");
      text.className = "s-text"; text.textContent = sp.text || "";
      body.appendChild(type); body.appendChild(title); body.appendChild(text);

      card.appendChild(closed); card.appendChild(body);

      card.addEventListener("click", function () {
        var st = getSurpriseState();
        var i = st.opened.indexOf(idx);
        if (i === -1) { st.opened.push(idx); card.classList.add("opened"); card.setAttribute("aria-expanded", "true"); }
        else { st.opened.splice(i, 1); card.classList.remove("opened"); card.setAttribute("aria-expanded", "false"); }
        save(KEY.surprises, st);
      });

      grid.appendChild(card);
    });
  }

  /* ================= مساحة الكتابة ================= */
  function renderNotesList() {
    var list = $("#notesList");
    if (!list) return;
    list.innerHTML = "";
    var sorted = state.notes.slice().sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
    var empty = $("#notesEmpty");
    var count = $("#notesCount");
    if (count) count.textContent = String(state.notes.length);

    if (!sorted.length) {
      if (empty) empty.classList.remove("hidden");
      return;
    }
    if (empty) empty.classList.add("hidden");

    sorted.forEach(function (n) {
      var li = document.createElement("li");
      li.className = "note-item" + (state.editingNoteId === n.id ? " active" : "");

      var open = document.createElement("button");
      open.type = "button"; open.className = "note-open";
      var t = document.createElement("span");
      t.className = "n-title"; t.textContent = n.title || "بدون عنوان";
      var prev = document.createElement("span");
      prev.className = "n-preview";
      prev.textContent = (n.body || "").replace(/\s+/g, " ").slice(0, 60) || "فاضية";
      var d = document.createElement("span");
      d.className = "n-date"; d.textContent = fmtDateTime(n.updated || Date.now());
      open.appendChild(t); open.appendChild(prev); open.appendChild(d);
      open.addEventListener("click", function () { loadNote(n.id); });

      var del = document.createElement("button");
      del.type = "button"; del.className = "note-del"; del.setAttribute("aria-label", "حذف الملاحظة");
      del.textContent = "✕";
      del.addEventListener("click", function () {
        if (!window.confirm("تحبي تمسحي الملاحظة «" + (n.title || "بدون عنوان") + "»؟")) return;
        state.notes = state.notes.filter(function (x) { return x.id !== n.id; });
        if (state.editingNoteId === n.id) { state.editingNoteId = null; clearEditor(); }
        save(KEY.notes, state.notes);
        renderNotesList();
        toast("اتمسحت الملاحظة");
      });

      li.appendChild(open); li.appendChild(del);
      list.appendChild(li);
    });
  }

  function clearEditor() {
    var tt = $("#noteTitle"), tb = $("#noteBody"), st = $("#noteStatus");
    if (tt) tt.value = "";
    if (tb) tb.value = "";
    if (st) st.textContent = "";
  }

  function loadNote(id) {
    var n = state.notes.filter(function (x) { return x.id === id; })[0];
    if (!n) return;
    state.editingNoteId = id;
    var tt = $("#noteTitle"), tb = $("#noteBody"), st = $("#noteStatus");
    if (tt) tt.value = n.title || "";
    if (tb) tb.value = n.body || "";
    if (st) st.textContent = "بتقرأي ملاحظة محفوظة";
    renderNotesList();
    if (tb) tb.focus();
  }

  function saveNote() {
    var tt = $("#noteTitle"), tb = $("#noteBody"), st = $("#noteStatus");
    var title = (tt ? tt.value : "").trim();
    var body = (tb ? tb.value : "").trim();
    if (!title && !body) { toast("اكتبي حاجة الأول"); return; }
    var now = Date.now();
    if (state.editingNoteId != null) {
      var found = state.notes.filter(function (x) { return x.id === state.editingNoteId; })[0];
      if (found) {
        found.title = title || "بدون عنوان";
        found.body = body;
        found.updated = now;
      } else {
        state.editingNoteId = null;
      }
    }
    if (state.editingNoteId == null) {
      var note = { id: now, title: title || "بدون عنوان", body: body, updated: now };
      state.notes.unshift(note);
      state.editingNoteId = note.id;
    }
    if (save(KEY.notes, state.notes)) {
      if (st) st.textContent = "اتحفظت ✓ " + fmtDateTime(now);
      renderNotesList();
      toast("الملاحظة اتحفظت");
    }
  }

  /* ================= معرض اللحظات ================= */
  function compressImage(file, maxDim, quality) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("read")); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("img")); };
        img.onload = function () {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var scale = Math.min(1, maxDim / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
          var canvas = document.createElement("canvas");
          canvas.width = cw; canvas.height = ch;
          var ctx = canvas.getContext("2d");
          ctx.fillStyle = "#0a1b2e";
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          try {
            resolve(canvas.toDataURL("image/jpeg", quality));
          } catch (e) { reject(e); }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderMoments() {
    var grid = $("#momentsGrid");
    if (!grid) return;
    grid.innerHTML = "";
    var empty = $("#momentsEmpty");
    if (!state.moments.length) {
      if (empty) empty.classList.remove("hidden");
      return;
    }
    if (empty) empty.classList.add("hidden");

    state.moments.forEach(function (m) {
      var card = document.createElement("figure");
      card.className = "moment-card";
      card.style.margin = "0";

      var wrap = document.createElement("div");
      wrap.className = "moment-photo-wrap";

      var img = document.createElement("img");
      img.src = m.src;
      img.alt = m.caption || "صورة من معرض اللحظات";
      img.loading = "lazy";
      wrap.appendChild(img);

      var del = document.createElement("button");
      del.type = "button"; del.className = "moment-del"; del.setAttribute("aria-label", "حذف الصورة");
      del.textContent = "✕";
      del.addEventListener("click", function () {
        if (!window.confirm("تحبي تمسحي الصورة دي من المعرض؟")) return;
        state.moments = state.moments.filter(function (x) { return x.id !== m.id; });
        save(KEY.moments, state.moments);
        renderMoments();
      });
      wrap.appendChild(del);
      card.appendChild(wrap);

      var cap = document.createElement("input");
      cap.type = "text";
      cap.className = "moment-caption";
      cap.placeholder = "اكتبي تعليقًا على الصورة...";
      cap.value = m.caption || "";
      cap.maxLength = 200;
      var timer = null;
      cap.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          m.caption = cap.value.trim();
          img.alt = m.caption || "صورة من معرض اللحظات";
          save(KEY.moments, state.moments);
        }, 500);
      });
      card.appendChild(cap);

      grid.appendChild(card);
    });
  }

  function handleMomentFiles(files) {
    var list = Array.prototype.slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); });
    if (!list.length) return;
    var room = 36 - state.moments.length;
    if (room <= 0) { toast("المعرض وصل للحد الأقصى (36 صورة). امسحي صورة قديمة الأول."); return; }
    if (list.length > room) {
      list = list.slice(0, room);
      toast("هنضيف أول " + room + " صور بس عشان المساحة المحلية.");
    }
    var added = [];
    var chain = Promise.resolve();
    list.forEach(function (file) {
      chain = chain.then(function () {
        return compressImage(file, 1000, 0.78).then(function (dataUrl) {
          added.push({ id: Date.now() + Math.random(), src: dataUrl, caption: "", added: Date.now() });
        }).catch(function () { /* نتجاهل الصورة اللي مش هتتقري */ });
      });
    });
    chain.then(function () {
      if (!added.length) { toast("مقدرناش نقرأ الصور دي"); return; }
      var before = state.moments.slice();
      state.moments = added.concat(state.moments);
      if (!save(KEY.moments, state.moments)) {
        state.moments = before;
        toast("المساحة المحلية مش كفاية للصور دي. جرّبي صور أقل أو امسحي صور قديمة.");
      } else {
        toast("اتضافت " + added.length + " صورة للمعرض");
      }
      renderMoments();
    });
  }

  /* ================= ركن الأمنيات ================= */
  function renderWishes() {
    var near = $("#wishNear"), far = $("#wishFar");
    if (!near || !far) return;
    near.innerHTML = ""; far.innerHTML = "";

    var nNear = 0, nFar = 0;
    state.wishes.forEach(function (w) {
      if (w.scope === "far") nFar++; else nNear++;
      var ul = w.scope === "far" ? far : near;
      var li = document.createElement("li");
      li.className = "wish-item" + (w.done ? " done" : "");

      var cb = document.createElement("input");
      cb.type = "checkbox"; cb.checked = !!w.done;
      cb.setAttribute("aria-label", "الأمنية اتحققت: " + w.text);
      cb.addEventListener("change", function () {
        w.done = cb.checked;
        save(KEY.wishes, state.wishes);
        renderWishes();
      });

      var span = document.createElement("span");
      span.className = "w-text"; span.textContent = w.text;

      var del = document.createElement("button");
      del.type = "button"; del.className = "wish-del"; del.setAttribute("aria-label", "حذف الأمنية");
      del.textContent = "✕";
      del.addEventListener("click", function () {
        state.wishes = state.wishes.filter(function (x) { return x.id !== w.id; });
        save(KEY.wishes, state.wishes);
        renderWishes();
      });

      li.appendChild(cb); li.appendChild(span); li.appendChild(del);
      ul.appendChild(li);
    });

    if (!nNear) {
      var p1 = document.createElement("p"); p1.className = "wish-empty"; p1.textContent = "لسه مفيش أمنيات قريبة. اكتبي أول واحدة فوق.";
      near.appendChild(p1);
    }
    if (!nFar) {
      var p2 = document.createElement("p"); p2.className = "wish-empty"; p2.textContent = "لسه مفيش أمنيات بعيدة. خليها للحاجات اللي مستنية وقتها.";
      far.appendChild(p2);
    }
    $("#nearCount").textContent = String(nNear);
    $("#farCount").textContent = String(nFar);
  }

  /* ================= تحدي اليوم ================= */
  function challengeForDate(d) {
    var list = DATA.dailyChallenges || [];
    if (!list.length) return "امشي عشر دقايق في الهوا واشربي مية.";
    var dayIndex = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return list[((dayIndex % list.length) + list.length) % list.length];
  }

  function renderToday() {
    var now = new Date();
    var today = todayStr(now);
    var txt = $("#todayText"), dt = $("#todayDate"), btn = $("#todayDone"), stt = $("#todayState");
    if (txt) txt.textContent = challengeForDate(now);
    if (dt) dt.textContent = "تحدي " + fmtDateOnly(now);
    var done = !!state.challenge[today];
    if (btn) {
      btn.setAttribute("aria-pressed", done ? "true" : "false");
      btn.textContent = done ? "خلصتيه ✓ (اضغطي للتراجع)" : "أنجزته النهارده";
    }
    if (stt) stt.textContent = done ? "برافو عليكي، علامة النهارده محفوظة." : "";

    var dots = $("#dayDots");
    if (dots) {
      dots.innerHTML = "";
      var count = 0;
      for (var i = 13; i >= 0; i--) {
        var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        var ds = todayStr(d);
        var on = !!state.challenge[ds];
        if (on) count++;
        var dot = document.createElement("span");
        dot.className = "day-dot" + (on ? " on" : "") + (i === 0 ? " today" : "");
        dot.textContent = String(d.getDate());
        dot.title = fmtDateOnly(d) + (on ? " — تم" : "");
        dots.appendChild(dot);
      }
      var total = $("#todayTotal");
      if (total) total.textContent = "أنجزتي " + count + " يوم من آخر 14 يوم.";
    }
  }

  /* ================= التهيئة ================= */
  var started = false;
  function start() {
    if (started) return;
    started = true;

    buildChips();
    renderIdeas();
    renderSurprises();
    renderNotesList();
    renderMoments();
    renderWishes();
    renderToday();
    updateFavUI();
    if (window.REEM_LANG && typeof window.REEM_LANG.init === "function") window.REEM_LANG.init();

    var search = $("#ideaSearch");
    if (search) {
      var sTimer = null;
      search.addEventListener("input", function () {
        clearTimeout(sTimer);
        sTimer = setTimeout(function () {
          state.query = search.value || "";
          state.shown = 48;
          renderIdeas();
        }, 120);
      });
    }

    var favFilter = $("#favFilter");
    if (favFilter) {
      favFilter.addEventListener("click", function () {
        state.favOnly = !state.favOnly;
        state.shown = 48;
        favFilter.setAttribute("aria-pressed", state.favOnly ? "true" : "false");
        favFilter.classList.toggle("active", state.favOnly);
        renderIdeas();
      });
    }

    var loadMore = $("#loadMore");
    if (loadMore) loadMore.addEventListener("click", function () {
      state.shown += 48;
      renderIdeas();
    });

    var randomBtn = $("#randomBtn");
    if (randomBtn) randomBtn.addEventListener("click", pickRandom);
    var randomFav = $("#randomFav");
    if (randomFav) randomFav.addEventListener("click", function () {
      if (state.randomId != null) toggleFav(state.randomId);
    });

    var resetS = $("#resetSurprises");
    if (resetS) resetS.addEventListener("click", function () {
      save(KEY.surprises, { date: todayStr(), opened: [] });
      renderSurprises();
    });

    var noteSave = $("#noteSave");
    if (noteSave) noteSave.addEventListener("click", saveNote);
    var noteNew = $("#noteNew");
    if (noteNew) noteNew.addEventListener("click", function () {
      state.editingNoteId = null;
      clearEditor();
      renderNotesList();
      var tt = $("#noteTitle"); if (tt) tt.focus();
      var st = $("#noteStatus"); if (st) st.textContent = "ملاحظة جديدة — لسه متحفظتش";
    });
    ["noteTitle", "noteBody"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", function () {
        var noteStatus = $("#noteStatus");
        if (noteStatus) noteStatus.textContent = "فيه تغييرات لسه متحفظتش";
      });
      el.addEventListener("keydown", function (e) {
        if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
          e.preventDefault();
          saveNote();
        }
      });
    });

    var fileInput = $("#momentFile");
    if (fileInput) fileInput.addEventListener("change", function () {
      handleMomentFiles(fileInput.files);
      fileInput.value = "";
    });

    var wishForm = $("#wishForm");
    if (wishForm) wishForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = $("#wishText"), scopeSel = $("#wishScope");
      var text = (input ? input.value : "").trim();
      if (!text) return;
      state.wishes.unshift({
        id: Date.now() + Math.random(),
        text: text,
        scope: scopeSel && scopeSel.value === "far" ? "far" : "near",
        done: false,
        created: Date.now()
      });
      save(KEY.wishes, state.wishes);
      if (input) input.value = "";
      renderWishes();
    });

    var doneBtn = $("#todayDone");
    if (doneBtn) doneBtn.addEventListener("click", function () {
      var today = todayStr();
      if (state.challenge[today]) delete state.challenge[today];
      else state.challenge[today] = true;
      save(KEY.challenge, state.challenge);
      renderToday();
    });

    var initial = (location.hash || "").replace("#", "");
    if (SECTIONS.indexOf(initial) === -1) {
      try { history.replaceState(null, "", "#home"); } catch (e) {}
      initial = "home";
    }
    go(initial, true);
  }

  window.REEM_APP = { start: start };
})();

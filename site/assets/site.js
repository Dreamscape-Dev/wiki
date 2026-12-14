// Dreamscape Wiki: search, the Normal/Shiny toggle, table filters and event status.
(function () {
  "use strict";

  var GLYPHS = {
    t: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#7fe0f2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"></path><circle cx="7.5" cy="7.5" r="1.5"></circle></svg>',
    g: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#b48cff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z"></path><path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"></path></svg>',
    e: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#ffb09d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M3 10h18M8 3v4M16 3v4"></path></svg>',
    u: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#3ee48c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"></path><path d="m7 10 5 5 5-5"></path><path d="M5 21h14"></path></svg>',
    b: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#f0b84f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"></path><path d="M3 8l9 5 9-5"></path><path d="M12 13v8"></path></svg>'
  };
  var ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path></svg>';

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/['’`]/g, "").trim();
  }
  function initials(name) {
    var words = String(name || "?").replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
    return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || "?").slice(0, 2)).toUpperCase();
  }

  // ------------------------------------------------------------ search
  var indexCache = {};
  function loadIndex(url) {
    if (!indexCache[url]) {
      indexCache[url] = fetch(url, { headers: { accept: "application/json" } })
        .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
        .then(function (data) {
          data.entries.forEach(function (e) {
            e.n = norm(e[0]);
            e.m = norm(e[1]);
            e.w = e.n.split(/[^a-z0-9]+/).filter(Boolean);
          });
          return data;
        })
        .catch(function () { delete indexCache[url]; return null; });
    }
    return indexCache[url];
  }
  var KIND_ORDER = { t: 0, g: 1, r: 2, b: 3, e: 4, u: 5, i: 6 };
  function score(e, q, words) {
    for (var i = 0; i < words.length; i++) {
      if (e.n.indexOf(words[i]) < 0 && e.m.indexOf(words[i]) < 0) return -1;
    }
    if (e.n === q) return 0;
    if (e.n.indexOf(q) === 0) return 1;
    for (var j = 0; j < e.w.length; j++) if (e.w[j].indexOf(words[0]) === 0) return 2;
    if (e.n.indexOf(q) >= 0) return 3;
    return 4;
  }
  function search(data, raw) {
    var q = norm(raw);
    if (!q) return [];
    var words = q.split(/\s+/).filter(Boolean);
    var hits = [];
    data.entries.forEach(function (e) {
      var s = score(e, q, words);
      if (s >= 0) hits.push({ e: e, s: s });
    });
    hits.sort(function (a, b) {
      return a.s - b.s || KIND_ORDER[a.e[3]] - KIND_ORDER[b.e[3]] || a.e[0].length - b.e[0].length || a.e[0].localeCompare(b.e[0]);
    });
    return hits.map(function (h) { return h.e; });
  }
  function art(data, base, e) {
    var kind = e[3];
    if (kind === "i" || (kind === "b" && e[5])) {
      var g = kind === "i" ? data.tiers[e[4]] || "#3a4d6b" : "linear-gradient(135deg,#ffb09d,#7fe0f2)";
      var inner = e[5]
        ? '<img src="' + esc(base) + "icons/" + esc(e[5]) + '.png" alt="" width="150" height="150">'
        : '<span class="ph" aria-hidden="true">' + esc(initials(e[0])) + "</span>";
      return '<span class="ring r-40" style="--g:' + esc(g) + '">' + inner + "</span>";
    }
    if (kind === "r") return '<span class="glyph" style="background:' + esc(data.tiers[e[4]] || "#3a4d6b") + '"></span>';
    return '<span class="glyph">' + (GLYPHS[kind] || GLYPHS.t) + "</span>";
  }

  function setupSearch(form) {
    var input = form.querySelector("input");
    var box = form.querySelector(".results");
    var base = form.getAttribute("data-base");
    var url = form.getAttribute("data-index");
    var limit = parseInt(form.getAttribute("data-limit"), 10) || 6;
    var hero = form.hasAttribute("data-hero");
    var listId = input.getAttribute("aria-controls");
    var active = -1;
    var shown = [];
    var seq = 0;

    function close() {
      box.hidden = true;
      box.innerHTML = "";
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      shown = [];
      active = -1;
    }
    function highlight(i) {
      var opts = box.querySelectorAll('[role="option"]');
      active = i;
      for (var k = 0; k < opts.length; k++) opts[k].setAttribute("aria-selected", k === i ? "true" : "false");
      if (i >= 0 && opts[i]) {
        input.setAttribute("aria-activedescendant", opts[i].id);
        opts[i].scrollIntoView({ block: "nearest" });
      } else input.removeAttribute("aria-activedescendant");
    }
    function render(data, q) {
      var hits = search(data, q);
      shown = hits.slice(0, limit);
      if (!q.trim()) return close();
      var html;
      if (!hits.length) {
        html = '<p class="empty">No page matches “' + esc(q.trim()) + '”. Item names, tag names and guide titles all work.</p>';
      } else {
        html = '<ul role="listbox" id="' + esc(listId) + '" aria-label="Search results">' + shown.map(function (e, i) {
          return '<li role="option" id="' + esc(listId) + "-" + i + '" aria-selected="false"><a href="' + esc(base + e[2]) + '" tabindex="-1">' + art(data, base, e) +
            '<span class="txt"><span class="name">' + esc(e[0]) + '</span><span class="meta">' + esc(e[1]) + "</span></span>" + ARROW + "</a></li>";
        }).join("") + "</ul>" + (hits.length > limit ? '<p class="more">And ' + (hits.length - limit) + " more. Keep typing to narrow it down.</p>" : "");
      }
      box.innerHTML = html;
      box.hidden = false;
      input.setAttribute("aria-expanded", hits.length ? "true" : "false");
      active = -1;
    }
    function update() {
      var q = input.value;
      var mine = ++seq;
      if (!q.trim()) return close();
      loadIndex(url).then(function (data) {
        if (mine !== seq) return;
        if (!data) {
          box.innerHTML = '<p class="empty">Search isn\'t available right now.</p>';
          box.hidden = false;
          return;
        }
        render(data, input.value);
      });
    }
    input.addEventListener("input", update);
    input.addEventListener("focus", function () { loadIndex(url); if (input.value.trim()) update(); });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown" && shown.length) { ev.preventDefault(); highlight(active + 1 >= shown.length ? 0 : active + 1); }
      else if (ev.key === "ArrowUp" && shown.length) { ev.preventDefault(); highlight(active - 1 < 0 ? shown.length - 1 : active - 1); }
      else if (ev.key === "Escape") {
        if (!box.hidden) { ev.preventDefault(); close(); }
        else if (input.value) { input.value = ""; }
      }
    });
    form.addEventListener("submit", function (ev) {
      var target = shown[active >= 0 ? active : 0];
      if (target) { ev.preventDefault(); location.href = base + target[2]; }
      else if (!input.value.trim()) ev.preventDefault();
    });
    if (!hero) {
      document.addEventListener("click", function (ev) { if (!form.contains(ev.target)) close(); });
      form.addEventListener("focusout", function () {
        setTimeout(function () { if (!form.contains(document.activeElement)) close(); }, 0);
      });
    }
    var tries = form.parentNode.querySelectorAll("[data-try]");
    for (var i = 0; i < tries.length; i++) {
      tries[i].addEventListener("click", function () {
        input.value = this.getAttribute("data-try");
        input.focus();
        update();
      });
    }
  }

  // ------------------------------------------------------------ Normal / Shiny toggle
  function setupToggle(group) {
    var buttons = group.querySelectorAll("button[data-show]");
    var scope = group.closest("main") || document;
    function show(which) {
      for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-show") === which ? "true" : "false");
      var panels = scope.querySelectorAll("[data-variant]");
      for (var j = 0; j < panels.length; j++) panels[j].hidden = panels[j].getAttribute("data-variant") !== which;
    }
    for (var k = 0; k < buttons.length; k++) {
      buttons[k].addEventListener("click", function () { show(this.getAttribute("data-show")); });
    }
  }

  // ------------------------------------------------------------ type filters and "show all"
  // A list is a table's body rows or a grid's items.
  function listRows(list) {
    return list.tBodies && list.tBodies.length ? list.tBodies[0].rows : list.children;
  }
  function setupTypeFilter(group) {
    var table = document.getElementById(group.getAttribute("data-filter"));
    if (!table) return;
    var buttons = group.querySelectorAll("button[data-type]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function () {
        var type = this.getAttribute("data-type");
        for (var k = 0; k < buttons.length; k++) buttons[k].setAttribute("aria-pressed", buttons[k] === this ? "true" : "false");
        var rows = listRows(table);
        for (var j = 0; j < rows.length; j++) rows[j].classList.toggle("out", !!type && rows[j].getAttribute("data-type") !== type);
        if (type) {
          table.classList.add("all");
          var more = document.querySelector('[data-show-all="' + table.id + '"]');
          if (more) more.hidden = true;
        }
      });
    }
  }
  function setupShowAll(button) {
    button.addEventListener("click", function () {
      var table = document.getElementById(button.getAttribute("data-show-all"));
      if (table) table.classList.add("all");
      button.hidden = true;
    });
  }

  // ------------------------------------------------------------ items index filters
  function setupItemsFilter(form) {
    var table = document.getElementById("all-items");
    if (!table) return;
    var q = form.elements.q;
    var tier = form.elements.tier;
    var type = form.elements.type;
    var count = document.querySelector("[data-items-count]");
    var none = document.querySelector("[data-items-none]");
    var rows = listRows(table);
    var params = new URLSearchParams(location.search);
    if (params.get("q")) q.value = params.get("q");
    if (params.get("tier")) tier.value = params.get("tier");
    if (params.get("type")) {
      var want = params.get("type").toLowerCase();
      for (var o = 0; o < type.options.length; o++) if (type.options[o].value.toLowerCase() === want) type.value = type.options[o].value;
    }
    function apply() {
      var text = norm(q.value);
      var n = 0;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var ok = (!tier.value || r.getAttribute("data-tier") === tier.value) &&
          (!type.value || r.getAttribute("data-type") === type.value) &&
          (!text || r.getAttribute("data-name").indexOf(text) >= 0);
        r.classList.toggle("out", !ok);
        if (ok) n++;
      }
      count.textContent = n === rows.length ? rows.length.toLocaleString("en-US") + " items" : "Showing " + n.toLocaleString("en-US") + " of " + rows.length.toLocaleString("en-US") + " items";
      none.hidden = n > 0;
      var p = new URLSearchParams();
      if (q.value.trim()) p.set("q", q.value.trim());
      if (tier.value) p.set("tier", tier.value);
      if (type.value) p.set("type", type.value);
      var s = p.toString();
      history.replaceState(null, "", location.pathname + (s ? "?" + s : ""));
    }
    q.addEventListener("input", apply);
    tier.addEventListener("change", apply);
    type.addEventListener("change", apply);
    apply();
  }

  // ------------------------------------------------------------ event status, kept current
  function day(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function fmt(iso) {
    var t = day(iso);
    return t === null ? "" : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(t));
  }
  function setupStatus(el) {
    var start = el.getAttribute("data-start");
    var end = el.getAttribute("data-end");
    var s = day(start);
    var e = day(end);
    var now = Date.now();
    var key = "";
    var text = el.textContent;
    if (s !== null && now < s) { key = "soon"; text = "Starts " + fmt(start); }
    else if (e !== null && now >= e + 86400000) { key = ""; text = "Ended " + fmt(end); }
    else if (s !== null && e !== null) { key = "on"; text = "Running until " + fmt(end); }
    else return;
    el.textContent = text;
    el.classList.toggle("on", key === "on");
    el.classList.toggle("soon", key === "soon");
  }

  function init() {
    var i;
    var forms = document.querySelectorAll("form[data-search]");
    for (i = 0; i < forms.length; i++) setupSearch(forms[i]);
    var toggles = document.querySelectorAll("[data-toggle]");
    for (i = 0; i < toggles.length; i++) setupToggle(toggles[i]);
    var filters = document.querySelectorAll("[data-filter]");
    for (i = 0; i < filters.length; i++) setupTypeFilter(filters[i]);
    var alls = document.querySelectorAll("[data-show-all]");
    for (i = 0; i < alls.length; i++) setupShowAll(alls[i]);
    var itemsFilter = document.querySelector("[data-items-filter]");
    if (itemsFilter) setupItemsFilter(itemsFilter);
    var statuses = document.querySelectorAll("[data-event-status]");
    for (i = 0; i < statuses.length; i++) setupStatus(statuses[i]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

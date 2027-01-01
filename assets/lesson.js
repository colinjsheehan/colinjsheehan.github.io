/* Epsom KS3 lesson page runtime.

   One page per lesson. The lesson itself arrives as window.LESSON, written into
   the page by build_site.py. This file does four jobs:

     1. shows one step at a time, with the step's own code in the editor
     2. runs Python in the browser with Skulpt, the engine epsom_turtle.html uses
     3. keeps every answer and every step's code in this browser (localStorage),
        so a refresh or a closed tab loses nothing
     4. HAND IN: builds one PDF of everything - answers, code, output, whether the
        output matched, which hints were opened, the drawing - and posts it to
        the teacher (Send to my teacher), or, for Google Classroom, downloads it.
        A page with a hand-in address has both buttons, the download first.

   The editor, symbol bar, input() handling and Skulpt settings are carried over
   from epsom_turtle.html unchanged, because each of those is a BYOD decision
   that was tested on iPads and Chromebooks. */
(function () {
  "use strict";
  var L = window.LESSON;
  /* Expected outputs are shipped base64-encoded so they are not sitting in plain
     text in the page source. This stops a casual look, not a determined one. */
  L.steps.forEach(function (s) {
    if (s.expected_b64 != null) {
      try { s.expected = decodeURIComponent(escape(window.atob(s.expected_b64))); }
      catch (e) { s.expected = window.atob(s.expected_b64); }
    }
    /* REQUIRED LINES (4 Oct 2026). Same bargain as the expected output: the
       fragments a step insists on are shipped encoded, and the page never shows
       them. A student who has the output but not the lines is told exactly that,
       and nothing more, so the fix is still theirs to find. */
    if (s.req_b64 != null) {
      try { s.requires = JSON.parse(decodeURIComponent(escape(window.atob(s.req_b64)))); }
      catch (e) { s.requires = null; }
    }
  });
  /* The version is part of the key. Bump it whenever a lesson's steps are
     renumbered, or work saved under the old numbering lands on the wrong steps.
     v2: arrays gained a separate prediction step, 19 Sep 2026. */
  var KEY = "epsom-lesson:" + L.id + ":v" + (L.version || 1);

  /* SIMPLE ENGLISH. A lesson with "simple": true (the Year 7 (i) pages) gets
     these words instead of the page's usual ones. They are short, they use words
     the class has been taught, and the symbols carry the meaning where no taught
     word fits. The hand-in PDF is not affected: it is for the teacher and keeps
     the full wording. With "simple" absent, every string below is the one the
     page has always shown, so the Year 8 to 10 pages do not change. */
  var SIMPLE = !!L.simple;
  /* The hand-in address. build_site.py writes window.HANDIN = {url, word} into a
     page only when handin_receiver/handin_config.json holds an address. A page
     with one has the download button and then Send to my teacher (Colin, 16 Nov
     2026: only his classes send, and a page cannot tell which class it is open
     for). A page without one has the download button alone. */
  var HANDIN = (window.HANDIN && typeof window.HANDIN.url === "string"
                && window.HANDIN.url) ? window.HANDIN : null;
  var TX = SIMPLE ? {
    remember: "Look: ", hint: "?", drawOnly: "", drill: "Say it: ",
    predictOff: function (label) { return "First: " + label; },
    locked: "\uD83D\uDD12",
    yes: "\u2713 Same", no: "\u2717 Different", err: "\u2717 Stop. Look at the line.",
    ok: "\u2713", waiting: "\u25B6",
    reset: "\u21BA Again", resetArm: "Again?",
    noPdf: "\u2717", saved: function (f) { return "\u2713 " + f; },
    /* The send button, symbols only. The key stands for the class word and the
       envelope for sending. A tick with the time means it arrived. A cross means
       it did not. (No word may be quoted in this
       comment: the Year 7 word check reads string literals out of this block.) */
    sendLabel: "\u2709 \u2192", sendWordPh: "\uD83D\uDD11", sending: "\u23F3",
    sent: function (t) { return "\u2713 " + t; },
    sendNoName: "\u2717", sendNoWord: "\uD83D\uDD11 ?", sendBig: "\u2717",
    sendWord: "\uD83D\uDD11 \u2717", sendRefused: "\u2717", sendUnknown: "\u2717",
    /* Symbols only. Every word on a Year 7 (i) page has to be a word that course
       has taught, and none of the drag wording has been. Rather than smuggle
       English onto those pages, this side is symbols, and verify_site.py refuses
       a drag step on a Year 7 (i) page until Colin decides which words to teach
       for it. (No word may be quoted in this comment: the Year 7 word check reads
       string literals out of this block, and a comment is part of it.) */
    dragHow: "", dragDrop: "?", dragBank: "", dragEmpty: "?",
    dragAllPlaced: "\u2713", dragBoxes: "", dragCards: "", dragGroups: "",
    dragCheck: "\u2713?", dragOneCheck: "", dragPutIn: "\u2192 ",
    dragPutHere: "\u2192", dragTakeBack: "\u2190",
    dragRight: "\u2713", dragAnswer: "\u2192 ",
    dragScore: function (n, of) { return n + "/" + of + " \u2713"; },
    dragRecordedFirst: "",
    /* Question steps that can be checked. Symbols only, as above. (No word may
       be quoted in this comment: the Year 7 word check reads string literals out
       of this block, and a comment is part of it.) */
    qCheck: "\u2713?", qOneCheck: "", qProgress: function (n, of) { return n + "/" + of; },
    qScore: function (n, of) { return n + "/" + of + " \u2713"; },
    qWrittenDone: "\u2713", qRecordedFirst: "", qRight: "\u2713", qWrong: "\u2717",
    qRightAnswer: "\u2192", qModel: "\u2192",
    shut: function (label) { return label; },
    /* No word here either. The verifier refuses a code step with required lines
       on a simple page until Colin decides the wording for it, so this is the
       fallback and not something a class reads. (Nothing may be quoted in this
       comment: the Year 7 word check reads string literals out of this block,
       and a comment is part of it.) */
    missing: function (n) { return "✓ → ✗ " + n; }
  } : {
    remember: "Remember: ", hint: "Hint", drill: "Say it together",
    drawOnly: "This step draws a picture. There is no text output to check.",
    predictOff: function (label) { return "Run is switched off until " + label + " has an answer."; },
    locked: "Locked when Run was pressed.",
    yes: "Matches the expected output", no: "Does not match the expected output",
    err: "Stopped with an error", ok: "", waiting: "Shown after you run the code once.",
    /* The output is right and the work is not. Said plainly, because a student
       who reads "does not match" here goes looking for the wrong fault. */
    missing: function (n) {
      return "The output matches, but " + (n === 1 ? "a line" : n + " lines")
        + " you were asked to change " + (n === 1 ? "is" : "are")
        + " still missing from your code.";
    },
    checkpoint: "In class: ", homework: "Homework: ",
    handinNote: "Your work is saved in this browser on this device. Make the "
      + "hand-in PDF before the end of the lesson: it holds your code, so you can "
      + "paste it back in on another device and carry on.",
    sendNote: "Your work is saved in this browser on this device. When it is "
      + "finished, download it for Google Classroom or send it to your teacher.",
    /* The drag step's own wording lives here, not in the lesson files. It is the
       same sentence on every drag step, so a lesson that wrote its own would be
       repeating the interface at the student, which is what the reading-load work
       of 28 Sep took out of the cards. */
    dragHow: "Tap a card, then tap where it goes. You can drag instead if you prefer.",
    dragDrop: "drop here", dragBank: "Cards", dragEmpty: "Empty box",
    dragAllPlaced: "Every card is placed.",
    dragBoxes: " boxes filled", dragCards: " cards placed",
    dragGroups: " groups filled",
    dragCheck: "Check my answers",
    dragOneCheck: "You can check once everything is placed. You only get one check.",
    dragPutIn: "Put it in ", dragPutHere: "Tap to put the picked card here.",
    dragTakeBack: "Tap to take it back.", dragRight: "This is right.",
    dragAnswer: "Answer: ",
    dragScore: function (n, of) { return n + " out of " + of + " right"; },
    dragRecordedFirst: "Your answers were recorded before these were shown.",
    /* A questions step with "check": "once". The same rule as a drag step: one
       tap shuts every answer, writes them down with the time, and only then shows
       which choices were right and the model answer for each written question. */
    qCheck: "Check my answers",
    qOneCheck: "You can check once every question has an answer. You only get one check.",
    qProgress: function (n, of) { return n + " of " + of + " questions answered"; },
    qScore: function (n, of) { return n + " out of " + of + " right"; },
    qWrittenDone: "Your answers are shut. Compare each one with its model answer.",
    qRecordedFirst: "Your answers were recorded before these were shown.",
    qRight: "Right", qWrong: "Not right", qRightAnswer: "The right answer",
    qModel: "Model answer",
    /* A paper question ("paper": true): worked on paper, then opened and marked
       by the student. See paperEl(). */
    paperFinish: "I've finished on paper",
    paperFinishNote: "Work it out on paper first. Tapping the button records the time and shows the model answer.",
    paperModel: "Model answer",
    paperPoints: "Mark points",
    paperPointsNote: "Tick each mark point that your paper answer earned. Mark it as an examiner would.",
    paperSubmit: "Submit my mark",
    paperSubmitNote: "Once you submit, the ticks are locked.",
    paperMark: function (n, of) { return "Your mark: " + n + " / " + of; },
    shut: function (label) {
      return label + " is closed while you answer this step. Check your answers "
        + "to open it again.";
    },
    reset: "Reset this step", resetArm: "Tap again to reset",
    noPdf: "The PDF tool did not load. Reload the page and try again.",
    saved: function (f) { return "Saved as \"" + f + "\". Upload it to this lesson's Google Classroom assignment."; },
    sendLabel: "Send", sendWordPh: "Class word", sending: "Sending...",
    sent: function (t) { return "Sent to your teacher at " + t + "."; },
    sendNoName: "Type your name first.", sendNoWord: "Type the class word first.",
    sendBig: "The file is too big to send. Tell your teacher.",
    sendWord: "The class word is not right.",
    sendRefused: "Your teacher's inbox did not accept the file. Tell your teacher.",
    sendUnknown: "Could not reach your teacher's inbox, so it is not known whether the file arrived. Tell your teacher."
  };
  var NAMEKEY = "epsom:name";

  var $ = function (id) { return document.getElementById(id); };
  var mainEl = $("main"), cardEl = $("card"), codeEl = $("code"), consoleEl = $("console");
  /* STUDY-GUIDE LOOK (1 Nov 2026). A lesson with "look": "guide" is styled by
     guide-look.css, which only that page loads. The three hooks below add a class
     and nothing else, and only for that lesson or for a step marked "explain". */
  var GUIDE = L.look === "guide";
  var navEl = $("steps"), nameEl = $("student-name"), statusEl = $("status");
  var runBtn = $("run"), matchEl = $("match"), msgEl = $("handin-msg");
  var askRow = $("askrow"), askInput = $("askinput");

  /* ------------------------------------------------ line numbers and colours
     The plain textarea stays the thing students type into: on an iPad it is the
     only editor that behaves with the on-screen keyboard and keeps autocorrect
     off. Its text is made transparent, and a coloured copy of the same code is
     drawn in a <pre> exactly underneath it, with a line-number gutter beside.
     Both layers use identical font, size, line height, padding and tab size, and
     scroll together, so every character of the copy sits under the character
     typed. test_in_browser.py checks that alignment pixel by pixel. */
  var codeWrap = el("div"), gutter = el("div"), codeArea = el("div"), hl = el("pre");
  codeWrap.id = "codewrap"; gutter.id = "gutter"; codeArea.id = "codearea"; hl.id = "hl";
  gutter.setAttribute("aria-hidden", "true");
  hl.setAttribute("aria-hidden", "true");
  codeEl.parentNode.insertBefore(codeWrap, codeEl);
  codeWrap.appendChild(gutter);
  codeWrap.appendChild(codeArea);
  codeArea.appendChild(hl);
  codeArea.appendChild(codeEl);

  /* ------------------------------------------------ the card / editor divider
     A bar on the top edge of the editor. Dragging it up shrinks the card (which
     then scrolls) and gives the editor the room; dragging down does the reverse.
     Pointer events, so mouse, pen and touch (iPad, Chromebook) all work.
     Double-tap (or Enter) swaps between the normal split and the editor at full
     height. Arrow keys move it too. The position is kept per student in this
     browser under SPLITKEY, as a share of the window height, so it carries from
     page to page and survives a window resize.
     Only the card's height is set. #hl and #code both fill #codearea exactly,
     so they are resized together and stay aligned. */
  var SPLITKEY = "epsom:split";
  var CARD_MIN = 64;        // the step label and title stay in view
  var EDITOR_MIN = 150;     // toolbar and about four lines of code
  var NARROW_MIN = 320;     // editor height on narrow screens, as in lesson.css
  var splitter = el("div");
  splitter.id = "splitter";
  splitter.setAttribute("role", "separator");
  splitter.setAttribute("aria-orientation", "horizontal");
  splitter.setAttribute("aria-label", "Drag to make the code editor bigger or smaller");
  splitter.tabIndex = 0;
  var editorBlock = $("editor-block");
  editorBlock.parentNode.insertBefore(splitter, editorBlock);
  var split = null;         // null: normal split; "full": editor at full height; else a share
  try {
    var saved = localStorage.getItem(SPLITKEY);
    if (saved === "full") split = "full";
    else if (saved && isFinite(parseFloat(saved))) split = parseFloat(saved);
  } catch (e) {}
  function saveSplit() {
    try {
      if (split === null) localStorage.removeItem(SPLITKEY);
      else localStorage.setItem(SPLITKEY, String(split));
    } catch (e) {}
  }
  function isNarrow() { return window.matchMedia("(max-width: 860px)").matches; }
  function applySplit() {
    cardEl.style.height = ""; cardEl.style.maxHeight = ""; codeWrap.style.height = "";
    mainEl.classList.toggle("split-set", split !== null);
    if (split === null || mainEl.classList.contains("cardonly")) { syncScroll(); return; }
    cardEl.style.maxHeight = "none";
    var natural = cardEl.offsetHeight;         // the card at full length, no scrolling
    var want = split === "full" ? 0 : split * window.innerHeight;
    var h;
    if (isNarrow()) {
      h = Math.max(Math.min(CARD_MIN, natural), Math.min(want, natural));
      /* The page scrolls here, so the editor takes what the card gave up. */
      var grow = Math.max(0, natural - h);
      codeWrap.style.height = Math.round(Math.min(NARROW_MIN + grow,
        Math.max(NARROW_MIN, window.innerHeight * 0.75))) + "px";
    } else {
      var room = cardEl.parentNode.clientHeight - splitter.offsetHeight - EDITOR_MIN;
      h = Math.max(Math.min(CARD_MIN, natural), Math.min(want, natural, room));
    }
    cardEl.style.height = Math.round(h) + "px";
    syncScroll();
  }
  function setSplitPx(px) {
    split = Math.max(0, px) / window.innerHeight;
    applySplit();
  }
  /* The drag, the double-tap and the keys are the same on every splitter, so
     they live here once. get() reads the current height above the bar, set(px)
     moves it, end() saves, toggle() switches between the normal split and the
     one-sided view. Pointer events cover mouse, pen and touch. */
  function dragBar(bar, opts) {
    var drag = null, lastTap = 0;
    bar.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button > 0) return;
      e.preventDefault();
      drag = { y: e.clientY, h: opts.get(), moved: false, id: e.pointerId };
      try { bar.setPointerCapture(e.pointerId); } catch (x) {}
      bar.classList.add("dragging");
    });
    bar.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dy = e.clientY - drag.y;
      if (Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) opts.set(drag.h + dy);
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var moved = drag.moved;
      drag = null;
      bar.classList.remove("dragging");
      if (moved) { opts.end(); lastTap = 0; return; }
      var now = Date.now();
      if (now - lastTap < 400) { lastTap = 0; opts.toggle(); }
      else lastTap = now;
    }
    bar.addEventListener("pointerup", endDrag);
    bar.addEventListener("pointercancel", endDrag);
    bar.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        opts.set(opts.get() + (e.key === "ArrowUp" ? -30 : 30));
        opts.end();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        opts.toggle();
      }
    });
  }

  function toggleFull() {
    split = split === "full" ? null : "full";
    applySplit();
    saveSplit();
  }
  dragBar(splitter, { get: function () { return cardEl.offsetHeight; },
                      set: setSplitPx, end: saveSplit, toggle: toggleFull });

  window.addEventListener("resize", applySplit);
  /* Typing in an answer box can change the card's length. */
  cardEl.addEventListener("input", function () { if (split !== null && isNarrow()) applySplit(); });

  /* ------------------------------------------- the right pane's own divider
     On a turtle step it sits between the drawing and the output. On a step with
     an expected output and no drawing it sits between Expected output and Your
     output. It looks and behaves exactly like the left one, and it is kept per
     student in this browser under its own key, one for each of the two places.
     Only the box above the bar is given a height. The drawing is never redrawn
     or cropped: #turtle-canvas keeps its 7:5 shape and sizeStage() gives it the
     largest width that fits the room it has, so both canvases scale inside it.
     Hidden below 861px, where the page scrolls instead (see lesson.css). */
  var RKEYS = { draw: "epsom:rsplit-draw", exp: "epsom:rsplit-exp" };
  var DRAW_MIN = 120, EXP_MIN = 60, OUT_MIN = 90;
  var rsplitter = el("div");
  rsplitter.id = "rsplitter";
  rsplitter.setAttribute("role", "separator");
  rsplitter.setAttribute("aria-orientation", "horizontal");
  rsplitter.setAttribute("aria-label", "Drag to make the drawing or the output bigger or smaller");
  rsplitter.tabIndex = 0;
  var outHead = $("output-head"), drawBlock = $("drawing-block"), expBlock = $("expected-block");
  outHead.parentNode.insertBefore(rsplitter, outHead);
  var rsplit = { draw: null, exp: null };
  Object.keys(RKEYS).forEach(function (m) {
    try {
      var v = localStorage.getItem(RKEYS[m]);
      if (v === "full") rsplit[m] = "full";
      else if (v && isFinite(parseFloat(v))) rsplit[m] = parseFloat(v);
    } catch (e) {}
  });
  function rmode() {
    if (mainEl.classList.contains("cardonly")) return null;
    if (!drawBlock.hidden) return "draw";
    if (!expBlock.hidden) return "exp";
    return null;
  }
  function saveRSplit() {
    var m = rmode();
    if (!m) return;
    try {
      if (rsplit[m] === null) localStorage.removeItem(RKEYS[m]);
      else localStorage.setItem(RKEYS[m], String(rsplit[m]));
    } catch (e) {}
  }
  /* The drawing box: as wide as fits, never wider than 700, and never taller
     than the room above the bar. The canvases inside are pinned to it. */
  function sizeStage() {
    var stage = $("stage");
    if (!stage || drawBlock.hidden) return;
    var w = stage.clientWidth - 16, h = stage.clientHeight - 16;
    var box = $("turtle-canvas");
    if (w > 0 && h > 0) box.style.width = Math.max(60, Math.min(700, w, h * 1.4)) + "px";
  }
  function applyRSplit() {
    drawBlock.style.height = ""; expBlock.style.height = ""; expBlock.style.maxHeight = "";
    var m = rmode();
    rsplitter.hidden = !m;
    mainEl.classList.toggle("rsplit-set", !!m && rsplit[m] !== null && !isNarrow());
    if (!m || isNarrow() || rsplit[m] === null) { sizeStage(); return; }
    var target = m === "draw" ? drawBlock : expBlock;
    var pane = target.parentNode;
    var room = pane.clientHeight - rsplitter.offsetHeight - outHead.offsetHeight - OUT_MIN;
    if (askRow && askRow.style.display !== "none") room -= askRow.offsetHeight;
    var want = rsplit[m] === "full" ? 1e6 : rsplit[m] * window.innerHeight;
    var least = m === "draw" ? DRAW_MIN : EXP_MIN;
    var h = Math.max(least, Math.min(want, Math.max(least, room)));
    target.style.height = Math.round(h) + "px";
    if (m === "exp") target.style.maxHeight = "none";
    sizeStage();
  }
  function setRSplitPx(px) {
    var m = rmode();
    if (!m) return;
    rsplit[m] = Math.max(0, px) / window.innerHeight;
    applyRSplit();
  }
  function toggleRFull() {
    var m = rmode();
    if (!m) return;
    rsplit[m] = rsplit[m] === "full" ? null : "full";
    applyRSplit();
    saveRSplit();
  }
  dragBar(rsplitter, {
    get: function () { var m = rmode(); return m === "exp" ? expBlock.offsetHeight : drawBlock.offsetHeight; },
    set: setRSplitPx, end: saveRSplit, toggle: toggleRFull });
  window.addEventListener("resize", applyRSplit);

  /* ------------------------------------------------ looking at the drawing
     Fit crops to what the student drew and fills the box with it, the same
     rectangle the hand-in PDF uses. Pinch, a trackpad pinch or the wheel zoom,
     one finger or the mouse drags, and Whole canvas (or a double-tap) puts the
     plain view back. Nothing is redrawn: the box is moved and scaled with a CSS
     transform and #stage clips what falls outside, so every pixel the program
     drew is still there and the PDF is unaffected. */
  var view = { k: 1, tx: 0, ty: 0 };
  function applyView() {
    var box = $("turtle-canvas");
    box.style.transform = view.k === 1 && !view.tx && !view.ty
      ? "" : "translate(" + view.tx + "px," + view.ty + "px) scale(" + view.k + ")";
    var plainBtn = $("plain");
    if (plainBtn) plainBtn.disabled = (view.k === 1 && !view.tx && !view.ty);
  }
  function plainView() { view = { k: 1, tx: 0, ty: 0 }; applyView(); }
  /* The smallest rectangle holding everything that was drawn, in canvas pixels. */
  /* The turtle sprite sits on the top canvas. Fit measures what was DRAWN, so
     that layer is left out: otherwise a program that draws nothing yet would
     zoom the arrow to fill the box. */
  function drawnOnly() {
    var cs = $("turtle-canvas").querySelectorAll("canvas");
    if (!cs.length) return null;
    var list = [];
    for (var k = 0; k < cs.length; k++) list.push(cs[k]);
    if (list.length > 1) {
      list.sort(function (a, b) {
        return (parseInt(a.style.zIndex || 0, 10)) - (parseInt(b.style.zIndex || 0, 10));
      });
      list.pop();
    }
    var c = document.createElement("canvas");
    c.width = cs[0].width; c.height = cs[0].height;
    var g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    for (var j = 0; j < list.length; j++) { try { g.drawImage(list[j], 0, 0, c.width, c.height); } catch (e) {} }
    return c;
  }
  function inkBox() {
    var c = drawnOnly();
    if (!c) return null;
    var w = c.width, h = c.height, d;
    try { d = c.getContext("2d").getImageData(0, 0, w, h).data; } catch (e) { return null; }
    var x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    return { x0: x0, y0: y0, x1: x1 + 1, y1: y1 + 1, w: w, h: h };
  }
  function fitView() {
    var stage = $("stage"), box = $("turtle-canvas");
    var ink = inkBox();
    if (!ink || drawBlock.hidden) return false;
    plainView();
    var b = box.getBoundingClientRect(), st = stage.getBoundingClientRect();
    var sx = b.width / ink.w, sy = b.height / ink.h;          // canvas pixel to screen
    var iw = (ink.x1 - ink.x0) * sx, ih = (ink.y1 - ink.y0) * sy;
    var pad = 16;
    var k = Math.min((st.width - pad * 2) / Math.max(1, iw), (st.height - pad * 2) / Math.max(1, ih));
    k = Math.max(1, Math.min(6, k));
    var cx = (ink.x0 * sx + iw / 2), cy = (ink.y0 * sy + ih / 2);   // ink centre in the box
    view.k = k;
    view.tx = st.left - b.left + st.width / 2 - k * cx;
    view.ty = st.top - b.top + st.height / 2 - k * cy;
    applyView();
    return true;
  }
  function zoomAt(clientX, clientY, factor) {
    var box = $("turtle-canvas").getBoundingClientRect();
    var k2 = Math.max(0.5, Math.min(8, view.k * factor));
    /* keep the point under the fingers where it is */
    var px = (clientX - box.left) / view.k, py = (clientY - box.top) / view.k;
    view.tx += (view.k - k2) * px;
    view.ty += (view.k - k2) * py;
    view.k = k2;
    applyView();
  }
  var fitBtn = $("fit"), plainBtn = $("plain");
  if (fitBtn) fitBtn.addEventListener("click", function () { fitView(); });
  if (plainBtn) plainBtn.addEventListener("click", plainView);
  (function () {
    var stage = $("stage");
    if (!stage) return;
    var points = {}, last = null, pinch = null, tapAt = 0, moved = false;
    stage.addEventListener("pointerdown", function (e) {
      points[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(points);
      moved = false;
      if (ids.length === 1) { last = { x: e.clientX, y: e.clientY }; }
      else if (ids.length === 2) {
        var a = points[ids[0]], b = points[ids[1]];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
      }
      try { stage.setPointerCapture(e.pointerId); } catch (x) {}
    });
    stage.addEventListener("pointermove", function (e) {
      if (!points[e.pointerId]) return;
      points[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(points);
      if (ids.length >= 2 && pinch) {
        var a = points[ids[0]], b = points[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.d > 0 && Math.abs(d - pinch.d) > 1) {
          zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch.d);
          moved = true;
        }
        pinch.d = d;
      } else if (ids.length === 1 && last) {
        var dx = e.clientX - last.x, dy = e.clientY - last.y;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
        if (moved) { view.tx += dx; view.ty += dy; applyView(); }
        last = { x: e.clientX, y: e.clientY };
      }
    });
    function up(e) {
      delete points[e.pointerId];
      if (!Object.keys(points).length) { pinch = null; last = null; }
      if (moved) { tapAt = 0; return; }
      var now = Date.now();
      if (now - tapAt < 400) { tapAt = 0; plainView(); }
      else tapAt = now;
    }
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
    stage.addEventListener("dblclick", plainView);
    stage.addEventListener("wheel", function (e) {
      if (drawBlock.hidden) return;
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });
  })();

  var KEYWORDS = {};
  ("False None True and as break continue def elif else for from if import in is " +
   "not or pass return while with").split(" ").forEach(function (k) { KEYWORDS[k] = 1; });
  var BUILTINS = {};
  ("print input int float str len range list round abs min max sum").split(" ")
    .forEach(function (k) { BUILTINS[k] = 1; });

  function esc(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  /* One pass per line: comments, strings, numbers, names. KS3 code never uses
     triple-quoted strings, so nothing needs to carry from one line to the next.
     A run of three or more underscores is a GAP and is marked in amber. */
  var TOKEN = /(#.*$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/g;
  function highlightLine(line) {
    var out = "", last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(line)) !== null) {
      if (m.index === TOKEN.lastIndex) TOKEN.lastIndex++;   // never loop on an empty match
      out += esc(line.slice(last, m.index));
      var t = m[0], cls = "";
      if (m[1]) cls = "tk-com";
      else if (m[2]) cls = "tk-str";
      else if (m[3]) cls = "tk-num";
      else if (/^_{3,}$/.test(t)) cls = "tk-gap";
      else if (KEYWORDS[t]) cls = "tk-key";
      else if (BUILTINS[t]) cls = "tk-fn";
      out += cls ? '<span class="' + cls + '">' + esc(t) + "</span>" : esc(t);
      last = m.index + t.length;
    }
    return out + esc(line.slice(last));
  }

  /* PSEUDOCODE (20 Nov 2026). The model answer of a paper question is Cambridge
     pseudocode, not Python. Keywords are capitals, so the lists are case-sensitive
     and an identifier such as Total or Count is never coloured. The arrow is
     coloured with the keywords. Comments start with two slashes. */
  var PKEYS = {}, PFNS = {};
  ("IF THEN ELSE ELSEIF ENDIF FOR TO STEP NEXT WHILE DO ENDWHILE REPEAT UNTIL INPUT OUTPUT " +
   "CONSTANT DECLARE AND OR NOT DIV MOD FUNCTION ENDFUNCTION PROCEDURE ENDPROCEDURE CALL " +
   "RETURN RETURNS CASE OF OTHERWISE ENDCASE TRUE FALSE ARRAY INTEGER REAL STRING CHAR BOOLEAN " +
   "BYVAL BYREF").split(" ").forEach(function (k) { PKEYS[k] = 1; });
  ("ROUND INT LENGTH LCASE UCASE SUBSTRING LEFT RIGHT MID RAND").split(" ")
    .forEach(function (k) { PFNS[k] = 1; });
  var PTOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*"?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(\u2190)/g;
  function pseudoLine(line) {
    var out = "", last = 0, m;
    PTOKEN.lastIndex = 0;
    while ((m = PTOKEN.exec(line)) !== null) {
      if (m.index === PTOKEN.lastIndex) PTOKEN.lastIndex++;
      out += esc(line.slice(last, m.index));
      var t = m[0], cls = "";
      if (m[1]) cls = "tk-com";
      else if (m[2]) cls = "tk-str";
      else if (m[3]) cls = "tk-num";
      else if (m[5]) cls = "tk-key";
      else if (PKEYS[t]) cls = "tk-key";
      else if (PFNS[t]) cls = "tk-fn";
      out += cls ? '<span class="' + cls + '">' + esc(t) + "</span>" : esc(t);
      last = m.index + t.length;
    }
    return out + esc(line.slice(last));
  }

  /* "pcode": true on a lesson (1 Jan 2027, Year 11): the pseudocode shown on its
     cards is coloured. A lesson without it shows its blocks as it always did. */
  function showCode(tag, cls, text) {
    var e = el(tag, cls, text);
    if (L.pcode) e.innerHTML = String(text).split("\n").map(pseudoLine).join("\n");
    return e;
  }

  function syncScroll() {
    hl.scrollTop = codeEl.scrollTop;
    hl.scrollLeft = codeEl.scrollLeft;
    gutter.scrollTop = codeEl.scrollTop;
  }
  function syncEditor() {
    var lines = codeEl.value.split("\n");
    /* The extra line keeps the copy as tall as the textarea, which always lets
       the caret sit on one more line than the text has. */
    hl.innerHTML = lines.map(highlightLine).join("\n") + "\n ";
    var nums = [];
    for (var n = 1; n <= lines.length; n++) nums.push(n);
    gutter.textContent = nums.join("\n") + "\n ";
    syncScroll();
  }
  codeEl.addEventListener("scroll", syncScroll);
  codeEl.addEventListener("input", syncEditor);

  /* ------------------------------------------------------------------ state */
  function blank() { return { answers: {}, steps: {}, current: 0, locked: {} }; }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.steps && s.answers) return s;
    } catch (e) {}
    return blank();
  }
  var state = load();
  if (!(state.current >= 0 && state.current < L.steps.length)) state.current = 0;
  if (!state.locked) state.locked = {};
  if (!state.paper) state.paper = {};   // paper questions: { fin, ticks, sub, score, marks }

  function flag(text) {
    statusEl.innerHTML = '<span class="saved">' + (text || "saved") + "</span>";
    clearTimeout(flag.t);
    flag.t = setTimeout(function () { statusEl.textContent = ""; }, 1200);
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); flag(); }
    catch (e) {
      /* Storage full. Keep the work, drop the pictures: the PDF can still be made
         from what is on screen, and code matters more than a snapshot. */
      try {
        var lean = JSON.parse(JSON.stringify(state));
        Object.keys(lean.steps).forEach(function (k) { delete lean.steps[k].drawing; });
        localStorage.setItem(KEY, JSON.stringify(lean));
      } catch (e2) {}
    }
  }
  var saveTimer = null;
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }

  function st(i) {
    var k = String(i);
    if (!state.steps[k]) state.steps[k] = { code: L.steps[i].code || "", hint: false };
    return state.steps[k];
  }

  try { nameEl.value = localStorage.getItem(NAMEKEY) || ""; } catch (e) {}
  nameEl.addEventListener("input", function () {
    try { localStorage.setItem(NAMEKEY, nameEl.value); } catch (e) {}
    msgEl.textContent = "";
  });

  /* ------------------------------------------------------------ small helpers */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  /* MARKUP (27 Oct 2026). In the intro, remember, task and question prompt text of
     a step, words between ** and ** are shown bold and words between single
     backticks are shown in the code font on a light background. Text with neither
     is shown exactly as it was. The pieces are built as DOM nodes and never
     parsed as HTML, so a lesson cannot put a tag on the page this way. The two
     kinds do not nest. unmark() gives the same text without the marks, for the
     PDF, where bold inside a line is not worth the trouble. */
  function rich(node, text) {
    var s = String(text == null ? "" : text), re = /\*\*([^*]+)\*\*|`([^`]+)`/g, last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) node.appendChild(document.createTextNode(s.slice(last, m.index)));
      if (m[1] != null) node.appendChild(el("strong", "", m[1]));
      else node.appendChild(el("code", "inl", m[2]));
      last = re.lastIndex;
    }
    if (last < s.length) node.appendChild(document.createTextNode(s.slice(last)));
    return node;
  }
  function unmark(s) {
    return String(s == null ? "" : s).replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1");
  }
  function norm(s) {
    return String(s || "").replace(/\r/g, "").split("\n")
      .map(function (l) { return l.replace(/\s+$/, ""); }).join("\n")
      .replace(/^\n+/, "").replace(/\n+$/, "");
  }
  /* PAPER QUESTIONS (20 Nov 2026). "paper": true on a question in a normal page.
     No answer box is drawn: the work is on paper. A paper question counts as
     answered once the mark has been submitted. */
  function isPaper(q) { return !SIMPLE && q.paper === true; }
  function hasPaper(step) { return (step.questions || []).some(isPaper); }
  function paperOf(q) { return (state.paper && state.paper[q.id]) || null; }
  function paperTime(iso) { return String(iso || "").slice(11, 16); }
  function answered(q) {
    if (isPaper(q)) { var pp = paperOf(q); return !!(pp && pp.sub); }
    return !!(state.answers[q.id] || "").trim();
  }

  /* REQUIRED LINES (4 Oct 2026). Two Year 10 students reached the expected output
     of a debugging step without touching either error: one printed the answers,
     one rewrote the loop as three prints. The output was right, so the page said
     so, and the lesson had taught them nothing. A step may now list fragments that
     have to be in the code it is marking.

     The comparison collapses runs of whitespace on both sides, so a fragment
     matches however the student has spaced or indented it, and it is left
     case-sensitive, because Python is. It counts what is absent and no more: the
     page never says which fragment is missing, and never shows one. */
  function flat(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
  function reqMissing(step, code) {
    var want = (step && step.requires) || [];
    if (!want.length) return 0;
    var have = flat(code);
    return want.filter(function (f) { return have.indexOf(flat(f)) === -1; }).length;
  }

  /* FIRST ANSWERS (1 Oct 2026). The page cannot mark a typed answer, because it
     does not hold the right one. What it can keep is what the student thought
     first: the answer as it stood when they pressed Run or moved to another step.
     "first" is written once per question and never overwritten; "edits" counts
     the changes made after it. A predict-first question was already locked on
     Run, so for those the two are the same. The teacher's PDF shows the first
     answer only when it differs from the one handed in, which is where a
     misconception shows itself. Nothing new leaves the device. */
  function keepFirstAnswers(i) {
    var step = L.steps[i];
    if (!step || !step.questions) return;
    if (!state.first) state.first = {};
    if (!state.edits) state.edits = {};
    step.questions.forEach(function (q) {
      var now = (state.answers[q.id] || "").trim();
      if (!now) return;
      if (state.first[q.id] === undefined) state.first[q.id] = now;
      else if (state.first[q.id] !== now) state.edits[q.id] = (state.edits[q.id] || 0) + 1;
    });
  }

  function isDone(i) {
    var step = L.steps[i], s = state.steps[String(i)] || {};
    var qs = (step.questions || []).every(answered);
    if (step.kind === "convert") return qs && convDone(i);
    if (step.kind === "drag") return qs && dragDone(i);
    if (step.kind === "questions") return qs;
    var codeOk = step.expected != null ? !!s.matched : (!!s.ran && !s.error);
    if (codeOk && s.missing) codeOk = false;   // output right, required lines absent
    return qs && codeOk;
  }

  function predictBlocked(i) {
    var step = L.steps[i];
    return !!step.predict_first && !(state.answers[step.predict_first] || "").trim();
  }

  /* ---------------------------------------------------------------- the nav */
  function renderNav() {
    navEl.innerHTML = "";
    L.steps.forEach(function (step, i) {
      var b = el("button", "", step.nav);
      b.title = step.label + ": " + step.title;
      if (step.explain) b.classList.add("explain");   // an explainer step, not practice
      if (i === state.current) b.classList.add("current");
      if (isDone(i)) b.classList.add("done");
      if (isShut(i)) {
        b.classList.add("shut");
        b.disabled = true;
        b.title = TX.shut(step.label);
      } else {
        b.addEventListener("click", function () { go(i); });
      }
      navEl.appendChild(b);
    });
  }

  /* --------------------------------------------------------------- the card */
  /* SCROLL. A redraw of the step already on screen (a pick, a drop, a mark)
     keeps the panel where the student had it; moving to a step starts at the
     top. go() passes fresh = true; every other caller leaves it out. At laptop
     width #card is the scrolling element, so resetting it on a pick threw the
     student back above the cards they were using. */
  var lastRendered = null;
  function renderCard(i, fresh) {
    var step = L.steps[i];
    var keep = (!fresh && i === lastRendered) ? cardEl.scrollTop : 0;
    cardEl.innerHTML = "";
    cardEl.classList.toggle("explain", !!step.explain);
    cardEl.classList.toggle("pcode", !!L.pcode);
    cardEl.appendChild(el("div", "steplabel", step.label));
    cardEl.appendChild(el("h2", "", step.title));

    if (step.remember) {
      var r = el("div", "remember");
      r.appendChild(el("b", "", TX.remember));
      rich(r, step.remember);
      cardEl.appendChild(r);
    }
    /* WORD LIST: "wordlist": [["loop", "do it again and again."], ...]. Larger
       type, each new word in bold, one per line. Shown before the intro. */
    if (step.wordlist) {
      var wl = el("ul", "wordlist");
      step.wordlist.forEach(function (w) {
        var li = el("li");
        li.appendChild(el("b", "", w[0]));
        li.appendChild(document.createTextNode(": " + w[1]));
        wl.appendChild(li);
      });
      cardEl.appendChild(wl);
    }
    (step.intro || []).forEach(function (t, n) {
      cardEl.appendChild(rich(el("p", GUIDE && n === 0 ? "lead" : ""), t));
    });
    /* MAKE STEP (28 Sep 2026). The Make card used to be a free paragraph field and
       grew to 200 words, most of it repeating what the page itself says. It now
       has fixed places: one sentence saying what to make, an optional short list
       of ideas, then, under the table, what has to be done in class and what is
       homework, one warning line, and a standing line about saving. Nothing is
       written twice, and the card cannot grow. */
    if (step.make) {
      if (step.make.task) cardEl.appendChild(el("p", "", step.make.task));
      /* "rules" are the things every program must do, "choose" are ideas the
         student may take or ignore. Both are short lines, never paragraphs. */
      ["rules", "choose"].forEach(function (key) {
        if (!step.make[key]) return;
        var ul = el("ul", key === "rules" ? "ideas rules" : "ideas");
        step.make[key].forEach(function (t) { ul.appendChild(el("li", "", t)); });
        cardEl.appendChild(ul);
      });
    }
    if (step.images) cardEl.appendChild(pics(step.images));

    /* STEM (1 Jan 2027, Year 11): "stem": [...], the opening text of an exam question
       as Cambridge printed it. An entry that is a list is a list of bullet points. */
    if (step.stem) {
      var sm = el("div", "stem");
      step.stem.forEach(function (t) {
        if (typeof t === "string") { sm.appendChild(el("p", "", t)); return; }
        var sl = el("ul");
        t.forEach(function (x) { sl.appendChild(el("li", "", x)); });
        sm.appendChild(sl);
      });
      cardEl.appendChild(sm);
    }

    if (step.table) {
      /* Column alignment. Digits read best centred and words read best from the
         left, so each column is measured: a column whose longest body cell is
         more than four characters is left-aligned, the rest stay centred. The
         first column keeps its own left-aligned rule either way. */
      var LONG = 4, wide = [];
      /* "code_cols": [1] renders that column as code: monospace, and the line
         breaks in the cell are kept. Code written into a sentence is the hardest
         thing on a page to read, so a column of lines to type is a column of
         lines, not prose about them. Added 28 Sep 2026. */
      var codeCols = step.table.code_cols || [];
      step.table.rows.forEach(function (row) {
        row.forEach(function (c, ci) {
          if (String(c == null ? "" : c).length > LONG) wide[ci] = true;
        });
      });
      /* "scroll": true on a table too wide for a phone: it scrolls inside the card. */
      var t = el("table", step.table.scroll ? "idx scroll" : "idx"), tr = el("tr");
      step.table.headers.forEach(function (h, ci) {
        tr.appendChild(el("th", wide[ci] ? "lft" : "", h));
      });
      t.appendChild(tr);
      step.table.rows.forEach(function (row) {
        var r2 = el("tr");
        row.forEach(function (c, ci) {
          if (codeCols.indexOf(ci) >= 0) {
            var cell = el("td", "codecell");
            cell.appendChild(showCode("pre", "", c));
            r2.appendChild(cell);
          } else {
            r2.appendChild(el("td", wide[ci] ? "lft" : "", c));
          }
        });
        t.appendChild(r2);
      });
      cardEl.appendChild(t);
    }
    if (step.make) {
      var m = step.make;
      if (m.checkpoint || m.homework) {
        var box = el("div", "plan");
        if (m.checkpoint && TX.checkpoint) {
          var c1 = el("p");
          c1.appendChild(el("b", "", TX.checkpoint));
          c1.appendChild(document.createTextNode(m.checkpoint));
          box.appendChild(c1);
        }
        if (m.homework && TX.homework) {
          var h1 = el("p");
          h1.appendChild(el("b", "", TX.homework));
          h1.appendChild(document.createTextNode(m.homework));
          box.appendChild(h1);
        }
        cardEl.appendChild(box);
      }
      if (m.watch) cardEl.appendChild(el("p", "watch", m.watch));
      /* The standing line is the page's own wording, not the lesson's. Year 7 (i)
         pages are held to a taught-word list, so they do not show it. */
      if (!SIMPLE) cardEl.appendChild(el("p", "standing", HANDIN ? TX.sendNote : TX.handinNote));
    }
    if (step.readonly) cardEl.appendChild(showCode("pre", "show", step.readonly));
    /* POINTS: "points": [...], a short bullet list for a step that asks for several
       things. Below the intro and any code. In the lesson files since 28 Sep 2026,
       first drawn 1 Jan 2027. */
    if (step.points) {
      var pl = el("ul", "points");
      step.points.forEach(function (t) { pl.appendChild(rich(el("li"), t)); });
      cardEl.appendChild(pl);
    }
    if (step.kind === "convert") cardEl.appendChild(convertEl(step, i));
    if (step.kind === "drag") cardEl.appendChild(dragEl(step, i));

    /* TASK (27 Oct 2026): "task": "..." on any step. A highlighted panel, just
       above the questions, for the one thing the student has to do. It takes the
       same ** and ` marks as the intro. */
    if (step.task) cardEl.appendChild(rich(el("div", "task"), step.task));

    /* LINKS (1 Jan 2027, Year 11): "links": [["GCSE Kata: Countdown", "/gcse-kata/#kata-6"]].
       Addresses on this site only, opened in a new tab. */
    if (step.links) {
      var lk = el("div", "links");
      step.links.forEach(function (x) {
        var a = el("a", "btn", x[0]);
        a.href = (location.protocol === "file:" ? "https://cs.epsomcollege.edu.my" : "") + x[1];
        a.target = "_blank";
        a.rel = "noopener";
        lk.appendChild(a);
      });
      cardEl.appendChild(lk);
    }

    var chk = qCheckOn(step);
    var qm = chk ? (state.steps[String(i)] || {}).qmark : null;
    var qkey = qm ? (dragKey(step) || {}) : null;
    (step.questions || []).forEach(function (q) {
      var box = el("div", "q");
      box.appendChild(el("span", "qlabel", q.label));
      box.appendChild(rich(el("span", "qprompt"), q.prompt));
      if (q.code) box.appendChild(showCode("pre", "show", q.code));
      if (q.image) box.appendChild(pics([{ src: q.image }]));
      if (q.images) box.appendChild(pics(q.images));
      if (isPaper(q)) {
        box.appendChild(paperEl(q, i));
        cardEl.appendChild(box);
        return;
      }
      if (q.pick) {
        box.appendChild(pickEl(q, qm ? { chosen: qm.picks[q.id], right: qkey[q.id] } : null));
        if (state.locked[q.id] && !chk) box.appendChild(el("p", "locknote", TX.locked));
        cardEl.appendChild(box);
        return;
      }
      var ta = el("textarea");
      ta.id = "q-" + q.id;
      ta.rows = q.rows || 2;      /* "rows": 10 where the answer is an algorithm */
      /* Answers are often code (scores[0] = 5). iOS must not capitalise them. */
      ["autocapitalize", "autocorrect"].forEach(function (a) { ta.setAttribute(a, "off"); });
      ta.spellcheck = false;
      ta.value = state.answers[q.id] || "";
      if (state.locked[q.id]) {
        ta.readOnly = true;
        ta.classList.add("locked");
      }
      ta.addEventListener("input", function () {
        if (ta.readOnly) return;
        state.answers[q.id] = ta.value;
        saveSoon();
        updateRunGate();
        renderNavSoon();
        if (chk) refreshQCheck();
      });
      box.appendChild(ta);
      if (state.locked[q.id] && !chk) box.appendChild(el("p", "locknote", TX.locked));
      /* The model answer is only built once the check has been made. Before that
         it is in the page's data but not in the document. */
      if (qm && q.reveal) box.appendChild(revealEl(q));
      cardEl.appendChild(box);
    });
    if (chk && (!hasPaper(step) || qProgress(step).need > 0)) cardEl.appendChild(qCheckRow(step, i));

    /* DRILL: "drill": "A while loop needs ...". The key sentence of the lesson,
       said aloud together (choral drill). Last thing on the card.
       Marking (30 Sep 2026): words between ** and ** are shown bold and the rest
       of the sentence in normal weight, e.g. "We use **arguments** in the call".
       A drill with no ** is shown all bold, as before. */
    if (step.drill) {
      var dr = el("div", "drill");
      dr.appendChild(el("div", "drill-head", TX.drill));
      var parts = String(step.drill).split("**");
      var dp = el("p", parts.length > 1 ? "marked" : "", null);
      parts.forEach(function (part, i) {
        if (!part) return;
        if (i % 2) dp.appendChild(el("b", "", part));
        else dp.appendChild(document.createTextNode(part));
      });
      dr.appendChild(dp);
      cardEl.appendChild(dr);
    }
    if (step.kind === "code" && step.expected == null && step.turtle && TX.drawOnly) {
      cardEl.appendChild(el("p", "", TX.drawOnly));
    }
    if (step.predict_first) {
      var pn = el("p", "predict-note", "");
      pn.id = "predict-note";
      cardEl.appendChild(pn);
    }
    if (step.hint) {
      var d = el("details", "hint");
      d.appendChild(el("summary", "", TX.hint));
      d.appendChild(el("p", "", step.hint));
      if (st(i).hint) d.open = true;
      d.addEventListener("toggle", function () {
        if (d.open && !st(i).hint) { st(i).hint = true; save(); }
      });
      cardEl.appendChild(d);
    }
    cardEl.scrollTop = keep;
    lastRendered = i;
  }

  /* PICTURES. A row of images with an optional word under each. The src is
     written into the page by build_site.py: a file beside the page when hosted,
     a data: address in the offline single-file page. */
  function pics(list) {
    var row = el("div", "pics");
    list.forEach(function (p) {
      var f = el("figure");
      var im = el("img");
      im.src = p.src;
      /* "alt" is for a picture that needs describing to a reader who cannot see
         it but should not carry a caption on screen, such as a flowchart. With
         no "alt", the caption is the description, as it has always been. */
      im.alt = p.alt || p.label || "";
      im.loading = "eager";
      /* "big" is a picture that has to be read, not glanced at: it takes the
         whole row and is allowed to be tall. Added 26 Sep 2026 for the Year 10
         flowchart, which is unreadable at the icon size. */
      if (p.big) f.className = "big";
      f.appendChild(im);
      if (p.label) f.appendChild(el("figcaption", "", p.label));
      row.appendChild(f);
    });
    return row;
  }

  /* DRAG. Cards into boxes (added 3 Oct 2026, at Colin's request).

     A step with "kind": "drag" has "mode" (match, gapfill, sort or order),
     "cards" and "targets". Every card belongs in exactly one target, or in none
     when it is a spare. THE ANSWERS ARE NOT IN THE LESSON: they live in
     TEACHER["drag"][nav] and build_site.py copies them in as key_b64, encoded,
     and only when the step marks itself. A step with "check": "never" has no key
     on the page at all.

     HOW IT IS ANSWERED. Tap a card, then tap where it goes. Dragging does the
     same thing and is the second way, not the first: tapping is what works on an
     iPad without fighting the page, and because every card and every box is a
     real button it is also what works from the keyboard and with VoiceOver.

     WHAT MARKS IT. Nothing, until the student asks. "check": "once" (the default)
     gives a Check button that turns on when every box is filled. One tap writes
     the answers down with the time, shuts the step, and only then shows which
     were right and what the right ones were. The recorded answer is always the
     one the student reached on their own. "always" marks as they go, for a drill.
     "never" shows no answers at all.

     ON THE IPAD. touch-action:none is set on the cards alone, never on the page,
     so a finger anywhere else still scrolls the lesson. A drag is not claimed
     until the finger has moved DRAG_MOVED pixels, so a wobble is still a tap. The
     finger hides the box, so a drop counts from DRAG_SNAP pixels outside it and
     the nearest middle wins. */
  var DRAG_MOVED = 8;
  var DRAG_SNAP = 20;
  var dragging = null;      /* the live pointer drag */
  var picked = null;        /* {step: i, card: "c1"} waiting for a box */

  function dragKey(step) {
    if (!step.key_b64) return null;
    try { return JSON.parse(atob(step.key_b64)); } catch (e) { return null; }
  }
  function dragSingle(step) { return step.mode !== "sort"; }
  function dragMarks(step) { return (step.check || "once") !== "never"; }
  function dragState(i) {
    var s = st(i);
    if (!s.put) s.put = {};
    if (!s.first) s.first = {};
    if (!s.moves) s.moves = {};
    return s;
  }
  function dragShut(i) { return !!st(i).mark; }
  function dragCard(step, id) {
    return step.cards.filter(function (c) { return c.id === id; })[0];
  }
  function dragTargetText(step, id) {
    var t = step.targets.filter(function (x) { return x.id === id; })[0];
    return (t && t.text) || id;
  }
  /* SHUFFLED CARDS (31 Oct 2026). The cards are shown in a shuffled order, not
     the order the lesson file lists them, because a step written in answer order
     would otherwise hand over the answer. The shuffle is fixed: it is seeded from
     the lesson id, the step's nav and the step's optional "shuffle" number, so a
     reload, another device and the next pupil all see the same order. It never
     comes out in the written order. verify_site.py runs the same shuffle (same
     hash, same generator, same swaps) and refuses a step whose shown order is the
     answer order; a step that is unlucky takes "shuffle": 1 (or 2, 3...).
     The PDF and the teacher sheets keep the written order. */
  function dragCards(step) {
    if (step._shown) return step._shown;
    var seed = L.id + "|" + step.nav + "|" + (step.shuffle || 0), h = 2166136261, k;
    for (k = 0; k < seed.length; k++) { h ^= seed.charCodeAt(k); h = Math.imul(h, 16777619) >>> 0; }
    var a = h >>> 0;
    function rnd() {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    var out = step.cards.slice(), i, j, x;
    for (i = out.length - 1; i > 0; i--) {
      j = Math.floor(rnd() * (i + 1)); x = out[i]; out[i] = out[j]; out[j] = x;
    }
    if (out.length > 1 && out.every(function (c, n) { return c === step.cards[n]; })) out.push(out.shift());
    step._shown = out;
    return out;
  }
  function dragHeld(step, i, tid) {
    var put = dragState(i).put;
    return dragCards(step).filter(function (c) { return put[c.id] === tid; }).map(function (c) { return c.id; });
  }
  function dragProgress(step, i) {
    var s = dragState(i);
    if (dragSingle(step)) {
      return { done: step.targets.filter(function (t) {
                 return dragHeld(step, i, t.id).length > 0; }).length,
               need: step.targets.length, what: TX.dragBoxes };
    }
    return { done: step.targets.filter(function (t) {
               return dragHeld(step, i, t.id).length > 0; }).length,
             need: step.targets.length, what: TX.dragGroups };
  }
  /* A drag step counts as answered when everything is placed. Being right has
     nothing to do with it: the nav tick means the work is done, not correct. */
  function dragDone(i) {
    var p = dragProgress(L.steps[i], i);
    return p.done >= p.need;
  }

  function dragPlace(i, cardId, targetId) {
    var step = L.steps[i], s = dragState(i);
    if (dragShut(i)) return;
    if (targetId && dragSingle(step)) {
      Object.keys(s.put).forEach(function (k) {       /* one card to a box */
        if (s.put[k] === targetId && k !== cardId) delete s.put[k];
      });
    }
    if (targetId) {
      /* The first answer is kept and every change after it counted, the same way
         a typed answer is, so the hand-in shows the thinking and not just the end. */
      if (s.first[cardId] === undefined) s.first[cardId] = targetId;
      else if (s.put[cardId] !== targetId) s.moves[cardId] = (s.moves[cardId] || 0) + 1;
      s.put[cardId] = targetId;
    } else {
      delete s.put[cardId];
    }
    picked = null;
    if ((step.check || "once") === "always") dragMark(i, true);
    saveSoon();
    renderNavSoon();
    renderCard(i);          /* ALWAYS. See the note above: a drop that does not
                               repaint looks to a student like it did not work. */
  }

  /* THE ORDER IS THE POINT. The answers are written down first, with the time,
     and the key is only read after that. The step is shut in the same breath, so
     nothing that happens once the answers are on screen can change the record. */
  function dragMark(i, quiet) {
    var step = L.steps[i], s = dragState(i);
    if (!dragMarks(step)) return;
    var answers = {};
    step.cards.forEach(function (c) { if (s.put[c.id]) answers[c.id] = s.put[c.id]; });
    var key = dragKey(step) || {};
    var score = step.cards.filter(function (c) {
      return key[c.id] === undefined ? !answers[c.id] : answers[c.id] === key[c.id];
    }).length;
    s.mark = { at: new Date().toISOString(), answers: answers,
               score: score, of: step.cards.length };
    picked = null;
    openThem(i);                       // the reference it closed comes back
    save();
    if (!quiet) renderCard(i);
    renderNavSoon();
  }

  /* THE DRAG IS ENDED FROM THE DOCUMENT, NOT FROM THE CARD (4 Oct 2026).

     A card only hears a pointerup that happens over it, and the ghost follows the
     pointer away from it. Pointer capture is meant to cover that, but it is
     released the moment the card is replaced in a redraw, and a capture that is
     not held leaves the ghost floating with the drag never ending: the card stays
     faded, nothing can be picked up afterwards, and because the ghost lives on
     document.body it survives moving to another step. Colin hit exactly that.
     Listening on the document ends the drag wherever the button comes up, and
     dragSweep clears anything left behind by a drag that got away. */
  function dragSweep() {
    Array.prototype.forEach.call(document.querySelectorAll(".dcard.ghost"),
                                 function (g) { g.remove(); });
    Array.prototype.forEach.call(document.querySelectorAll(".dcard, .dslot"),
                                 function (n) { if (n.style.opacity) n.style.opacity = ""; });
  }

  /* dragEsc, NOT dragKey: dragKey(step) decodes the answer key, and a second
     function of that name quietly replaced it and made every step mark 0 out of 0. */
  function dragEsc(e) {                       /* Escape drops what is being dragged */
    if (e.key === "Escape" || e.key === "Esc") dragAbort();
  }

  function dragListen(on) {
    var f = on ? "addEventListener" : "removeEventListener";
    document[f]("pointermove", dragMove, true);
    document[f]("pointerup", dragEnd, true);
    document[f]("pointercancel", dragEnd, true);
    document[f]("keydown", dragEsc, true);
    window[f]("blur", dragAbort);
  }

  /* Stop without placing anything: the window lost focus, or Escape was pressed. */
  function dragAbort() {
    if (!dragging) return;
    dragging = null;
    dragListen(false);
    dragSweep();
    dragOver(null);
  }

  function dragMove(e) {
    if (!dragging || e.pointerId !== dragging.id) return;
    var i = dragging.step, node = dragging.node;
    if (!dragging.moved) {
      if (Math.abs(e.clientX - dragging.x) < DRAG_MOVED &&
          Math.abs(e.clientY - dragging.y) < DRAG_MOVED) return;
      dragging.moved = true;
      var r = node.getBoundingClientRect(), w = Math.max(r.width, 110);
      var g = document.createElement("div");
      g.className = "dcard ghost";
      g.textContent = dragCard(L.steps[i], dragging.card).text;
      g.style.width = w + "px";
      dragging.dx = Math.min(e.clientX - r.left, w / 2);
      dragging.dy = e.clientY - r.top;
      dragging.ghost = g;
      document.body.appendChild(g);
      node.style.opacity = ".35";
    }
    dragging.ghost.style.left = (e.clientX - dragging.dx) + "px";
    dragging.ghost.style.top = (e.clientY - dragging.dy) + "px";
    dragOver(dragNearest(e.clientX, e.clientY, L.steps[i], i));
  }

  function dragEnd(e) {
    if (!dragging || e.pointerId !== dragging.id) return;
    var i = dragging.step, node = dragging.node;
    var moved = dragging.moved, held = dragging.card;
    var hit = moved ? dragNearest(e.clientX, e.clientY, L.steps[i], i) : null;
    dragging = null;
    dragListen(false);
    dragSweep();
    dragOver(null);
    if (!moved) return;                /* a tap: the click handler has it */
    node.dataset.justDragged = "1";
    setTimeout(function () { try { delete node.dataset.justDragged; } catch (x) {} }, 400);
    if (hit) dragPlace(i, held, hit);
    else if (dragState(i).put[held]) dragPlace(i, held, null);
    else renderCard(i);
  }

  function dragArm(node, whichCard, i) {
    node.addEventListener("pointerdown", function (e) {
      var id = whichCard();
      if (dragging || !id || dragShut(i)) return;
      dragging = { id: e.pointerId, card: id, step: i, x: e.clientX, y: e.clientY,
                   moved: false, node: node, ghost: null };
      dragListen(true);
    });
  }

  function dragNearest(x, y, step, i) {
    var best = null, bestD = Infinity;
    step.targets.forEach(function (t) {
      var node = document.querySelector('[data-drop="' + i + ":" + t.id + '"]');
      if (!node) return;
      var r = node.getBoundingClientRect();
      if (x < r.left - DRAG_SNAP || x > r.right + DRAG_SNAP ||
          y < r.top - DRAG_SNAP || y > r.bottom + DRAG_SNAP) return;
      var d = Math.pow(x - (r.left + r.right) / 2, 2) + Math.pow(y - (r.top + r.bottom) / 2, 2);
      if (d < bestD) { bestD = d; best = t.id; }
    });
    return best;
  }
  function dragOver(tid) {
    Array.prototype.forEach.call(document.querySelectorAll(".dover"), function (n) {
      n.classList.remove("dover");
    });
    if (!tid) return;
    var n = document.querySelector('[data-drop$=":' + tid + '"]');
    if (n) n.classList.add("dover");
  }

  function dragCardEl(step, i, card) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "dcard";
    b.textContent = card.text;
    b.dataset.card = card.id;
    var s = dragState(i), mark = s.mark;
    if (mark) {
      var key = dragKey(step) || {}, right = key[card.id], where = s.put[card.id];
      if (right !== undefined) {
        b.classList.add(where === right ? "dok" : "dbad");
        if (where !== right && !dragSingle(step)) {
          b.appendChild(el("span", "dans", TX.dragAnswer + dragTargetText(step, right)));
        }
      } else {
        /* A card that belongs nowhere: right to leave it in the bank, wrong to
           have put it in a group. Every card gets a verdict, so the colours and
           the score agree. */
        b.classList.add(where ? "dbad" : "dok");
      }
      b.disabled = true;
      return b;
    }
    if (picked && picked.step === i && picked.card === card.id) {
      b.classList.add("dpicked");
      b.setAttribute("aria-pressed", "true");
    } else {
      b.setAttribute("aria-pressed", "false");
    }
    b.addEventListener("click", function () {
      if (b.dataset.justDragged) { delete b.dataset.justDragged; return; }
      /* A card already in a group is part of that group's drop area while another
         card is picked up. Found in class use: a group fills with cards until its
         middle IS a card, so a student aiming at the group hits one, and treating
         that as "take this card out" undoes work they did not mean to touch. With
         a card in hand the whole group accepts it, cards included. */
      if (picked && picked.step === i && picked.card !== card.id && s.put[card.id]) {
        dragPlace(i, picked.card, s.put[card.id]);
        return;
      }
      if (s.put[card.id]) { dragPlace(i, card.id, null); return; }
      picked = (picked && picked.card === card.id && picked.step === i)
        ? null : { step: i, card: card.id };
      renderCard(i);
    });
    dragArm(b, function () { return card.id; }, i);
    return b;
  }

  function dragSlot(step, i, t, inner) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "dslot";
    b.dataset.drop = i + ":" + t.id;
    var held = dragHeld(step, i, t.id), s = dragState(i);
    var well = el("span", "dwell" + (held.length ? " dfull" : ""),
                  held.length ? dragCard(step, held[0]).text : TX.dragDrop);
    b.appendChild(well);
    if (inner) b.appendChild(el("span", "dwhat", inner));
    if (held.length) b.classList.add("dfilled");
    if (s.mark) {
      var key = dragKey(step) || {};
      var wants = Object.keys(key).filter(function (cid) { return key[cid] === t.id; })[0];
      var ok = wants !== undefined && held[0] === wants;
      b.classList.add(ok ? "dok" : "dbad");
      if (!ok && wants !== undefined) {
        b.appendChild(el("span", "dans", TX.dragAnswer + dragCard(step, wants).text));
      }
      b.setAttribute("aria-label",
        (held.length ? dragCard(step, held[0]).text + ". " : TX.dragEmpty + ". ") + (inner || "")
        + (ok ? " " + TX.dragRight
             : (wants !== undefined ? " " + TX.dragAnswer + dragCard(step, wants).text : "")));
      b.disabled = true;
      return b;
    }
    b.setAttribute("aria-label",
      (held.length ? dragCard(step, held[0]).text + ". " + (inner || "") + " " + TX.dragTakeBack
                   : TX.dragEmpty + ". " + (inner || "") + " " + TX.dragPutHere));
    b.addEventListener("click", function () {
      if (b.dataset.justDragged) { delete b.dataset.justDragged; return; }
      if (picked && picked.step === i) { dragPlace(i, picked.card, t.id); return; }
      if (held.length) { dragPlace(i, held[0], null); return; }
    });
    dragArm(b, function () {
      var now = dragHeld(step, i, t.id);
      return now.length ? now[0] : null;
    }, i);
    return b;
  }

  /* The longest a match box's label may be and still be laid out as a tile. A
     label longer than this is a sentence, and a sentence needs its own row. */
  var DRAG_TILE_CHARS = 24;

  function dragEl(step, i) {
    dragSweep();                 /* a ghost from a drag that got away is on body */
    var wrap = el("div", "drag drag-" + (step.mode || "match"));
    var s = dragState(i);
    if (!SIMPLE) wrap.appendChild(el("p", "dhow", TX.dragHow));

    if (step.mode === "sort") {
      var groups = el("div", "dgroups");
      step.targets.forEach(function (t) {
        var box = el("div", "dgroup");
        box.dataset.drop = i + ":" + t.id;
        box.appendChild(el("h3", "", t.text || t.id));
        var held = el("div", "dheld");
        dragHeld(step, i, t.id).forEach(function (cid) {
          held.appendChild(dragCardEl(step, i, dragCard(step, cid)));
        });
        box.appendChild(held);
        if (!s.mark) {
          /* A strip that never fills, so there is always somewhere in the group
             safe to tap once cards are sitting in it. */
          var zone = document.createElement("button");
          zone.type = "button";
          zone.className = "dzone";
          zone.textContent = picked && picked.step === i
            ? TX.dragPutIn + (t.text || t.id) : TX.dragDrop;
          zone.setAttribute("aria-label", TX.dragPutIn + (t.text || t.id));
          box.appendChild(zone);
          box.addEventListener("click", function (e) {
            if (e.target.closest(".dcard")) return;
            if (picked && picked.step === i) dragPlace(i, picked.card, t.id);
          });
        }
        groups.appendChild(box);
      });
      wrap.appendChild(groups);
    } else if (step.mode === "gapfill") {
      var sent = el("p", "dsentence");
      String(step.sentence || "").split(/(\{[A-Za-z0-9_]+\})/).forEach(function (bit) {
        var m = bit.match(/^\{([A-Za-z0-9_]+)\}$/);
        if (!m) { sent.appendChild(document.createTextNode(bit)); return; }
        var t = step.targets.filter(function (x) { return x.id === m[1]; })[0];
        if (t) sent.appendChild(dragSlot(step, i, t, ""));
      });
      wrap.appendChild(sent);
    } else {
      var slots = el("div", "dslots");
      /* TILES (6 Oct 2026). A match step with eight boxes drew eight full width
         rows, about 520px of them, which pushed the card tray below the fold on a
         1366x768 Chromebook: the student tapped a card they could see, then
         scrolled back up to find the box. Where the boxes are short labels, they
         are laid out as a grid instead and the whole step fits one screen. The
         CSS turns it off below 700px, so a phone still gets one column.

         Only MATCH. An order step is a sequence and reads down the page; putting
         First to Fifth across a grid would be a different instruction. And only
         where every label is short: a box holding a sentence does not belong in a
         220px column, so those steps keep their rows. */
      var dmode = step.mode || "match";
      var tiles = dmode === "match" && step.targets.length >= 4
        && step.targets.every(function (t) {
          return String(t.text || t.id).length <= DRAG_TILE_CHARS;
        });
      if (tiles) slots.classList.add("dtiles");
      step.targets.forEach(function (t) {
        slots.appendChild(dragSlot(step, i, t, t.text || ""));
      });
      wrap.appendChild(slots);
    }

    /* the bank sits in the page, under its own step. It is never pinned to the
       bottom of the screen: a bar down there covers the boxes being dropped into. */
    var bank = el("div", "dbank");
    bank.appendChild(el("p", "dbankname", TX.dragBank));
    var loose = 0;
    dragCards(step).forEach(function (c) {
      if (s.put[c.id]) return;
      loose++;
      bank.appendChild(dragCardEl(step, i, c));
    });
    if (!loose) bank.appendChild(el("p", "dempty", TX.dragAllPlaced));
    wrap.appendChild(bank);

    var row = el("div", "drow");
    if (s.mark) {
      row.appendChild(el("p", "dtally" + (s.mark.score === s.mark.of ? " all" : ""),
                         TX.dragScore(s.mark.score, s.mark.of)));
      row.appendChild(el("p", "dnote", TX.dragRecordedFirst));
    } else {
      var p = dragProgress(step, i);
      row.appendChild(el("p", "dtally" + (p.done === p.need ? " all" : ""),
                         p.done + " of " + p.need + p.what));
      if ((step.check || "once") === "once") {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn";
        btn.dataset.check = String(i);
        btn.textContent = TX.dragCheck;
        btn.disabled = p.done < p.need;
        btn.addEventListener("click", function () { dragMark(i); });
        row.appendChild(btn);
        if (btn.disabled) row.appendChild(el("p", "dnote", TX.dragOneCheck));
      }
    }
    wrap.appendChild(row);
    return wrap;
  }

  /* CONVERT. Self-correcting conversions (added 19 Sep 2026, extended 4 Oct
     2026 for Year 10). A step with "kind": "convert" has "bits" (4, 8 or 16),
     "direction", and "items" (the numbers, written in DENARY whichever way round
     the question is asked). The column headings sit above every question. The
     answer box turns green the moment the answer is right, and amber when a
     complete answer is wrong, so the student corrects it there and then. Every
     attempt is saved: what is in the box, whether it is right, and how many
     complete wrong answers came first.

     DIRECTION names a pair: what is shown, and what the student types. The two
     names from 19 Sep are kept exactly as they were, so no lesson written
     against them changes.

     HEXADECIMAL answers are the full width, one digit per nibble: 10 in 8 bits is
     0A, not A. That is how 0478 writes them, and the width is the point of the
     exercise, so a short answer is not accepted. Nothing is accepted with 0x on
     the front either.

     TWO'S COMPLEMENT is "signed": true, on 8 or 16 bits. The items may then be
     negative, the denary box takes a minus sign, and the top column heading is
     -128 rather than 128, which is the whole idea written where the student is
     looking. Hexadecimal of a signed number is the hexadecimal of its bit
     pattern, so FB is -5 in 8 bits. */
  var CONV_WAYS = {
    to_denary: ["bin", "den"], to_binary: ["den", "bin"],   /* the 19 Sep names */
    bin_to_den: ["bin", "den"], den_to_bin: ["den", "bin"],
    den_to_hex: ["den", "hex"], hex_to_den: ["hex", "den"],
    bin_to_hex: ["bin", "hex"], hex_to_bin: ["hex", "bin"]
  };
  function convWay(step) { return CONV_WAYS[step.direction] || CONV_WAYS.to_denary; }
  function convPattern(n, bits) {
    /* The bit pattern, which for a negative number is its two's complement. */
    return n < 0 ? n + Math.pow(2, bits) : n;
  }
  function toBin(n, bits) {
    var b = convPattern(n, bits).toString(2);
    while (b.length < bits) b = "0" + b;
    return b;
  }
  function toHex(n, bits) {
    var h = convPattern(n, bits).toString(16).toUpperCase();
    while (h.length < bits / 4) h = "0" + h;
    return h;
  }
  function convSide(step, j, which) {
    var n = step.items[j];
    if (which === "bin") return toBin(n, step.bits);
    if (which === "hex") return toHex(n, step.bits);
    return String(n);
  }
  function convShown(step, j) { return convSide(step, j, convWay(step)[0]); }
  function convAnswer(step, j) { return convSide(step, j, convWay(step)[1]); }
  function convDone(i) {
    var step = L.steps[i], s = state.steps[String(i)] || {}, c = s.conv || {};
    return step.items.every(function (n, j) { return c[j] === convAnswer(step, j); });
  }
  function convertEl(step, i) {
    var s = st(i);
    if (!s.conv) s.conv = {};
    if (!s.tries) s.tries = {};
    var way = convWay(step), from = way[0], to = way[1];
    var hexw = step.bits / 4;
    var heads = [];
    for (var k = step.bits - 1; k >= 0; k--) {
      /* The sign column, where there is one, is the only negative heading. */
      heads.push(step.signed && k === step.bits - 1 ? -Math.pow(2, k) : Math.pow(2, k));
    }
    var wrap = el("div", "conv conv-" + step.bits);
    var tally = el("p", "conv-tally");
    function recount() {
      var right = step.items.filter(function (n, j) { return s.conv[j] === convAnswer(step, j); }).length;
      tally.textContent = right + " of " + step.items.length + " correct";
      tally.classList.toggle("all", right === step.items.length);
    }
    function mark(box, j, value, complete) {
      var ok = value === convAnswer(step, j);
      /* conv-ok / conv-bad, not "right" / "wrong": main.cardonly .right is the
         hidden output pane, so a class called "right" would hide the answer. */
      var wasWrong = box.classList.contains("conv-bad");
      box.classList.toggle("conv-ok", ok);
      box.classList.toggle("conv-bad", !ok && complete);
      if (!ok && complete && !wasWrong) s.tries[j] = (s.tries[j] || 0) + 1;
      s.conv[j] = value;
      recount();
      saveSoon();
      renderNavSoon();
    }
    function headRow(grid) {
      heads.forEach(function (h, k) {
        grid.appendChild(el("div", "conv-h" + (k && k % 4 === 0 ? " nb" : ""), String(h)));
      });
    }
    step.items.forEach(function (n, j) {
      var row = el("div", "conv-q");
      row.id = "conv-" + i + "-" + j;
      row.appendChild(el("span", "qlabel", (j + 1) + "."));
      var saved = s.conv[j] || "", want = convAnswer(step, j);
      /* ---- the side that is SHOWN */
      var grid = el("div", "conv-grid");
      grid.style.gridTemplateColumns = "repeat(" + step.bits + ", minmax(0, 1fr))";
      if (from === "bin" || to === "bin") headRow(grid);
      if (from === "bin") {
        convShown(step, j).split("").forEach(function (c, k) {
          grid.appendChild(el("div", "conv-b" + (k && k % 4 === 0 ? " nb" : ""), c));
        });
        row.appendChild(grid);
      } else {
        row.appendChild(el("span", "conv-n", convShown(step, j)));
      }
      /* ---- the side the student TYPES */
      if (to === "den") {
        var line = el("div", "conv-ans");
        line.appendChild(el("span", "", "Denary:"));
        var inp = el("input", "conv-in");
        inp.type = "text";
        inp.setAttribute("inputmode", step.signed ? "text" : "numeric");
        ["autocapitalize", "autocorrect", "autocomplete"].forEach(function (a) { inp.setAttribute(a, "off"); });
        inp.spellcheck = false;
        inp.value = saved;
        inp.addEventListener("input", function () {
          inp.value = step.signed
            ? inp.value.replace(/[^0-9-]/g, "").replace(/(?!^)-/g, "")
            : inp.value.replace(/[^0-9]/g, "");
          mark(inp, j, inp.value, inp.value.replace("-", "").length >= want.replace("-", "").length);
        });
        line.appendChild(inp);
        row.appendChild(line);
        if (saved) mark(inp, j, saved,
                        saved.replace("-", "").length >= want.replace("-", "").length);
      } else if (to === "hex") {
        /* One box per nibble, so the digits line up with what they came from. */
        var hline = el("div", "conv-ans");
        hline.appendChild(el("span", "", "Hex:"));
        var hgrid = el("div", "conv-grid conv-hex");
        hgrid.style.gridTemplateColumns = "repeat(" + hexw + ", minmax(0, 1fr))";
        var hcells = [];
        for (var k4 = 0; k4 < hexw; k4++) {
          var hc = el("input", "conv-cell");
          hc.type = "text";
          hc.maxLength = 1;
          hc.setAttribute("aria-label", "hexadecimal digit " + (k4 + 1) + " of " + hexw);
          ["autocapitalize", "autocorrect", "autocomplete"].forEach(function (a) { hc.setAttribute(a, "off"); });
          hc.spellcheck = false;
          hc.value = /^[0-9A-F]$/.test(saved.charAt(k4)) ? saved.charAt(k4) : "";
          hcells.push(hc);
          hgrid.appendChild(hc);
        }
        var readHex = function () {
          return hcells.map(function (x) { return x.value || " "; }).join("").replace(/\s+$/, "");
        };
        hcells.forEach(function (hc2, k5) {
          hc2.addEventListener("input", function () {
            hc2.value = hc2.value.replace(/[^0-9A-Fa-f]/g, "").slice(-1).toUpperCase();
            if (hc2.value && k5 + 1 < hcells.length) hcells[k5 + 1].focus();
            mark(hgrid, j, readHex(), hcells.every(function (x) { return x.value; }));
          });
          hc2.addEventListener("keydown", function (e) {
            if (e.key === "Backspace" && !hc2.value && k5 > 0) hcells[k5 - 1].focus();
          });
        });
        hline.appendChild(hgrid);
        row.appendChild(hline);
        if (saved) mark(hgrid, j, readHex(), hcells.every(function (x) { return x.value; }));
      } else {
        var cells = [];
        for (var k2 = 0; k2 < step.bits; k2++) {
          var c = el("input", "conv-cell" + (k2 && k2 % 4 === 0 ? " nb" : ""));
          c.type = "text";
          c.maxLength = 1;
          c.setAttribute("inputmode", "numeric");
          c.setAttribute("aria-label", "column " + heads[k2]);
          ["autocapitalize", "autocorrect", "autocomplete"].forEach(function (a) { c.setAttribute(a, "off"); });
          c.value = saved.charAt(k2) === "0" || saved.charAt(k2) === "1" ? saved.charAt(k2) : "";
          cells.push(c);
          grid.appendChild(c);
        }
        var readCells = function () {
          return cells.map(function (x) { return x.value || " "; }).join("").replace(/\s+$/, "");
        };
        cells.forEach(function (c, k3) {
          c.addEventListener("input", function () {
            c.value = c.value.replace(/[^01]/g, "").slice(-1);
            if (c.value && k3 + 1 < cells.length) cells[k3 + 1].focus();
            var v = readCells();
            mark(grid, j, v, cells.every(function (x) { return x.value; }));
          });
          c.addEventListener("keydown", function (e) {
            if (e.key === "Backspace" && !c.value && k3 > 0) cells[k3 - 1].focus();
          });
        });
        row.appendChild(grid);
        if (saved) mark(grid, j, readCells(), cells.every(function (x) { return x.value; }));
      }
      wrap.appendChild(row);
    });
    recount();
    wrap.appendChild(tally);
    return wrap;
  }

  /* PICK ONE. Tap a word or a picture instead of typing. The choice is saved as
     the answer like any typed answer, so the nav tick, the lock on a prediction
     and the hand-in PDF all work unchanged. The box carries readOnly like a
     textarea does, so one test works for both. */
  function pickEl(q, mk) {
    var box = el("div", "pick");
    box.id = "q-" + q.id;
    q.pick.forEach(function (o) {
      var b = el("button", "opt");
      b.type = "button";
      b.setAttribute("data-v", o.v);
      if (o.img) { var im = el("img"); im.src = o.img; im.alt = o.label || o.v; b.appendChild(im); }
      var cap = o.label != null ? o.label : (o.img ? "" : o.v);
      if (cap) b.appendChild(el("span", "", cap));
      if (state.answers[q.id] === o.v) b.classList.add("sel");
      /* MARKED (check "once"). Said in words as well as colour: the chosen option
         is Right or Not right, and the right option is named when it was missed. The
         class names are pk-ok, pk-bad and pk-key, never "right": main.cardonly
         .right is the hidden output pane, and a class of that name hides the
         option. */
      if (mk) {
        if (o.v === mk.chosen) {
          b.classList.add(o.v === mk.right ? "pk-ok" : "pk-bad");
          b.appendChild(el("span", "flag", o.v === mk.right ? TX.qRight : TX.qWrong));
        }
        if (o.v === mk.right) {
          b.classList.add("pk-key");
          if (o.v !== mk.chosen) b.appendChild(el("span", "flag", TX.qRightAnswer));
        }
      }
      b.addEventListener("click", function () {
        if (box.readOnly) return;
        state.answers[q.id] = o.v;
        Array.prototype.forEach.call(box.children, function (c) {
          c.classList.toggle("sel", c.getAttribute("data-v") === o.v);
        });
        saveSoon();
        updateRunGate();
        renderNavSoon();
        refreshQCheck();
      });
      box.appendChild(b);
    });
    if (state.locked[q.id]) lockEl(box);
    return box;
  }

  /* CHECK ONCE ON A QUESTIONS STEP (6 Nov 2026, Year 10 request). The same rule
     as a drag step. "check": "once" on a step of kind "questions" adds a Check
     button. It turns on when every question in the step has an answer. One tap
     shuts every answer (the existing locked state), writes down the time, and
     only then marks the choices and opens the model answers.

     THE KEY. Pick questions are marked against TEACHER["answers"][id], which
     build_site.py copies into the page as key_b64, encoded, for such a step
     only. A written question is never scored: it carries an optional "reveal"
     (a short model answer the year chat paraphrases, public by design) that is
     not built into the card until the check has been made, so the student marks
     their own. The recorded answer is always the one given before the check. */
  function qCheckOn(step) {
    return !SIMPLE && step.kind === "questions" && step.check === "once";
  }
  function qProgress(step) {
    var qs = (step.questions || []).filter(function (q) { return !isPaper(q); });
    return { done: qs.filter(answered).length, need: qs.length };
  }
  function qCheckRow(step, i) {
    var s = state.steps[String(i)] || {};
    var row = el("div", "drow qrow");
    if (s.qmark) {
      var m = s.qmark;
      row.appendChild(el("p", "dtally" + (m.of && m.score === m.of ? " all" : ""),
                         m.of ? TX.qScore(m.score, m.of) : TX.qWrittenDone));
      row.appendChild(el("p", "dnote", TX.qRecordedFirst));
      return row;
    }
    var p = qProgress(step);
    var tally = el("p", "dtally" + (p.done === p.need ? " all" : ""), TX.qProgress(p.done, p.need));
    tally.id = "qtally";
    row.appendChild(tally);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.id = "qcheck";
    btn.dataset.check = String(i);
    btn.textContent = TX.qCheck;
    btn.disabled = p.done < p.need;
    btn.addEventListener("click", function () { qMark(i); });
    row.appendChild(btn);
    var note = el("p", "dnote", TX.qOneCheck);
    note.id = "qnote";
    note.hidden = p.done >= p.need;
    row.appendChild(note);
    return row;
  }
  function refreshQCheck() {
    var i = state.current, step = L.steps[i], btn = $("qcheck");
    if (!btn || !qCheckOn(step) || (state.steps[String(i)] || {}).qmark) return;
    var p = qProgress(step);
    btn.disabled = p.done < p.need;
    $("qtally").textContent = TX.qProgress(p.done, p.need);
    $("qtally").className = "dtally" + (p.done === p.need ? " all" : "");
    $("qnote").hidden = p.done >= p.need;
  }
  /* THE ORDER IS THE POINT, as for a drag step: the answers are shut and written
     down with the time first, and the key is only read after that. */
  function qMark(i) {
    var step = L.steps[i];
    if (!qCheckOn(step)) return;
    var s = st(i);
    if (s.qmark) return;
    var p = qProgress(step);
    if (p.done < p.need) return;
    keepFirstAnswers(i);
    var picks = {}, hasReveal = 0;
    step.questions.forEach(function (q) {
      if (isPaper(q)) return;
      state.locked[q.id] = true;
      if (q.pick) picks[q.id] = state.answers[q.id];
      else if (q.reveal) hasReveal++;
    });
    var at = new Date().toISOString();
    var key = dragKey(step) || {}, score = 0, of = 0;
    step.questions.forEach(function (q) {
      if (!q.pick) return;
      of++;
      if (picks[q.id] === key[q.id]) score++;
    });
    s.qmark = { at: at, picks: picks, score: score, of: of, models: hasReveal };
    save();
    renderCard(i);
    renderNavSoon();
  }
  function revealEl(q) {
    var d = el("div", "reveal");
    d.appendChild(el("b", "", TX.qModel));
    d.appendChild(rich(el("p"), q.reveal));
    return d;
  }

  /* A PAPER QUESTION. Before the tap the card holds the prompt and one button; the
     model answer and the mark points are in the page's data but not in the
     document. The tap records the time and shows the model answer as pseudocode,
     then the mark points as tick boxes. "Submit my mark" locks the ticks and
     records score = ticks, capped at the marks. Both locks are saved, so a reload
     keeps the question where it was. */
  function paperEl(q, i) {
    var wrap = el("div", "paper");
    var p = paperOf(q);
    if (!p || !p.fin) {
      var go1 = el("button", "btn", TX.paperFinish);
      go1.type = "button";
      go1.id = "pf-" + q.id;
      go1.addEventListener("click", function () {
        if (paperOf(q)) return;
        state.paper[q.id] = { fin: new Date().toISOString(), ticks: [] };
        save();
        renderCard(i);
        renderNavSoon();
      });
      wrap.appendChild(go1);
      wrap.appendChild(el("p", "dnote", TX.paperFinishNote));
      return wrap;
    }
    var done = !!p.sub;
    var model = el("div", "reveal pmodel");
    model.appendChild(el("b", "", TX.paperModel));
    var pre = el("pre", "show pcode");
    pre.innerHTML = String(q.reveal || "").replace(/\r/g, "").split("\n").map(pseudoLine).join("\n");
    model.appendChild(pre);
    wrap.appendChild(model);

    var pts = el("div", "reveal pmarks");
    pts.appendChild(el("b", "", TX.paperPoints));
    if (!done) pts.appendChild(el("p", "dnote", TX.paperPointsNote));
    var list = el("div", "ptlist");
    (q.points || []).forEach(function (t, k) {
      var lab = el("label", "pt" + (p.ticks.indexOf(k) !== -1 ? " on" : "") + (done ? " shut" : ""));
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = p.ticks.indexOf(k) !== -1;
      cb.disabled = done;
      cb.addEventListener("change", function () {
        var cur = paperOf(q);
        if (!cur || cur.sub) { cb.checked = !cb.checked; return; }
        var at = cur.ticks.indexOf(k);
        if (cb.checked && at === -1) cur.ticks.push(k);
        if (!cb.checked && at !== -1) cur.ticks.splice(at, 1);
        cur.ticks.sort(function (a, b) { return a - b; });
        lab.classList.toggle("on", cb.checked);
        save();
      });
      lab.appendChild(cb);
      lab.appendChild(rich(el("span", "pttext"), t));
      list.appendChild(lab);
    });
    pts.appendChild(list);
    wrap.appendChild(pts);

    if (done) {
      wrap.appendChild(el("p", "pmark" + (p.score === p.marks ? " all" : ""), TX.paperMark(p.score, p.marks)));
    } else {
      var sub = el("button", "btn", TX.paperSubmit);
      sub.type = "button";
      sub.id = "ps-" + q.id;
      sub.addEventListener("click", function () {
        var cur = paperOf(q);
        if (!cur || cur.sub) return;
        cur.sub = new Date().toISOString();
        cur.marks = q.marks;
        cur.score = Math.min(cur.ticks.length, q.marks);
        save();
        renderCard(i);
        renderNavSoon();
      });
      wrap.appendChild(sub);
      wrap.appendChild(el("p", "dnote", TX.paperSubmitNote));
    }
    return wrap;
  }

  function lockEl(e) {
    e.readOnly = true;
    e.classList.add("locked");
    if (e.tagName !== "TEXTAREA") {
      Array.prototype.forEach.call(e.querySelectorAll("button"), function (b) { b.disabled = true; });
    }
  }

  var navTimer = null;
  function renderNavSoon() { clearTimeout(navTimer); navTimer = setTimeout(renderNav, 250); }

  function updateRunGate() {
    var i = state.current, step = L.steps[i];
    if (step.kind !== "code") return;
    var blocked = predictBlocked(i);
    runBtn.disabled = blocked;
    var pn = $("predict-note");
    if (pn) {
      var q = (step.questions || []).filter(function (x) { return x.id === step.predict_first; })[0];
      pn.textContent = blocked ? TX.predictOff(q ? q.label : "the prediction") : "";
    }
  }

  /* ---------------------------------------------------------------- output */
  function out(text, cls) {
    var span = el("span", cls || "", text);
    consoleEl.appendChild(span);
    consoleEl.scrollTop = consoleEl.scrollHeight;
  }
  function clearConsole() { consoleEl.textContent = ""; }

  function showMatch(i) {
    var step = L.steps[i], s = state.steps[String(i)] || {};
    matchEl.className = "";
    matchEl.textContent = "";
    if (step.kind !== "code" || !s.ran) return;
    if (s.missing && !s.error && (step.expected == null || s.matched)) {
      /* The one case where the output is no longer the whole verdict. */
      matchEl.className = "no";
      matchEl.textContent = TX.missing(s.missing);
    } else if (step.expected != null) {
      matchEl.className = s.matched ? "yes" : "no";
      matchEl.textContent = s.matched ? TX.yes : TX.no;
    } else if (s.error) {
      matchEl.className = "no";
      matchEl.textContent = TX.err;
    } else if (TX.ok) {
      matchEl.className = "yes";
      matchEl.textContent = TX.ok;
    }
  }

  /* The expected output stays hidden until the step has been run once, so it is
     never on screen before the student has attempted the step. */
  function showExpected(i) {
    var step = L.steps[i], s = state.steps[String(i)] || {}, box = $("expected");
    if (step.expected == null) { box.textContent = ""; return; }
    box.textContent = s.ran ? step.expected : TX.waiting;
    box.classList.toggle("waiting", !s.ran);
  }

  /* Show a step's last result again when the student comes back to it. */
  function replay(i) {
    clearConsole();
    var s = state.steps[String(i)] || {};
    if (s.output) {
      var text = s.output;
      if (s.error && s.errmsg) {
        var cut = text.lastIndexOf(s.errmsg);
        if (cut >= 0) { out(text.slice(0, cut)); out(s.errmsg, "err"); }
        else out(text);
      } else out(text);
    }
    var host = $("turtle-canvas");
    host.innerHTML = "";
    if (L.steps[i].turtle && s.drawing) {
      var img = el("img");
      img.src = s.drawing;
      img.alt = "Your last drawing for this step";
      img.style.maxWidth = "100%";
      host.appendChild(img);
    }
    showMatch(i);
  }

  /* ------------------------------------------------------------ navigation */
  var runToken = 0;
  /* CLOSING AN EARLIER STEP (4 Oct 2026, Colin's request).

     A step may carry "closes": ["Parts"], naming EARLIER steps by their nav. The
     first use is Year 8 Lesson 10: the Label step closes Parts, which shows the
     same diagram with the answers on it, so the labelling is done from memory.

     Opening the closing step shuts the named ones: they show a lock in the step
     bar and cannot be opened. Checking the closing step opens them again, so a
     student is never stuck. Any card can go in any box and the check only needs
     everything placed, so committing an answer is always possible and is the way
     back to the reference. That is the bargain: look again once you have put your
     name to something.

     Shut steps are kept in the saved state, so a reload does not reopen them.
     This is a bar and not a lock: clearing site data or another browser reopens
     the step, exactly as with the drag answer key. It suits a classroom and is
     not an exam condition.

     A step is closed whenever the closing step is opened, whether or not the
     student has been to it. The alternative, only closing what they have already
     seen, rewards going straight to the closing step and leaves the reference
     open for the rest of the lesson. */
  function closedBy(step) { return (step && step.closes) || []; }

  function isShut(i) {
    return !!(state.shut && state.shut[L.steps[i].nav]);
  }

  function shutThem(i) {
    var list = closedBy(L.steps[i]);
    if (!list.length) return;
    if (!state.shut) state.shut = {};
    var changed = false;
    list.forEach(function (nav) {
      if (!state.shut[nav]) { state.shut[nav] = true; changed = true; }
    });
    if (changed) save();
  }

  function openThem(i) {
    var list = closedBy(L.steps[i]);
    if (!list.length || !state.shut) return;
    list.forEach(function (nav) { delete state.shut[nav]; });
    save();
  }

  function go(i) {
    if (isShut(i)) return;             // a closed step cannot be opened
    keepFirstAnswers(state.current);   // what they thought on the step they are leaving
    killed = true;           // stop anything still running on the old step
    runToken++;
    askRow.style.display = "none";
    state.current = i;
    save();
    var step = L.steps[i];
    mainEl.classList.toggle("cardonly", step.kind !== "code");
    mainEl.classList.toggle("has-drawing", !!step.turtle);
    $("drawing-block").hidden = !step.turtle;
    $("expected-block").hidden = !(step.kind === "code" && step.expected != null);
    showExpected(i);
    if (step.kind === "code") {
      codeEl.value = st(i).code;
      codeEl.scrollTop = 0; codeEl.scrollLeft = 0;
      syncEditor();
      $("reset").textContent = TX.reset;
    }
    shutThem(i);                       // this step may close earlier ones
    renderCard(i, true);
    applySplit();
    applyRSplit();
    plainView();
    renderNav();
    updateRunGate();
    replay(i);
  }

  codeEl.addEventListener("input", function () {
    st(state.current).code = codeEl.value;
    saveSoon();
  });
  codeEl.addEventListener("keydown", function (e) {
    if (e.key === "Tab") { e.preventDefault(); insert("    "); }
  });
  function insert(text, caretBack) {
    var s = codeEl.selectionStart, en = codeEl.selectionEnd, v = codeEl.value;
    codeEl.value = v.slice(0, s) + text + v.slice(en);
    syncEditor();
    var pos = s + text.length - (caretBack || 0);
    codeEl.selectionStart = codeEl.selectionEnd = pos;
    codeEl.focus();
    st(state.current).code = codeEl.value;
    saveSoon();
  }

  /* Reset needs two taps, so one stray tap cannot wipe a student's work. */
  var resetArmed = false, resetTimer = null;
  $("reset").addEventListener("click", function () {
    var b = $("reset");
    if (!resetArmed) {
      resetArmed = true;
      b.textContent = TX.resetArm;
      resetTimer = setTimeout(function () { resetArmed = false; b.textContent = TX.reset; }, 3000);
      return;
    }
    clearTimeout(resetTimer);
    resetArmed = false;
    b.textContent = TX.reset;
    var i = state.current;
    state.steps[String(i)] = { code: L.steps[i].code || "", hint: st(i).hint };
    codeEl.value = L.steps[i].code || "";
    syncEditor();
    save();
    replay(i);
    renderNav();
  });

  /* ------------------------------------------------------------ symbol bar */
  var SYMBOLS = [
    ["(", "()", 1], [")", ")", 0], ["[", "[]", 1], ["]", "]", 0], ['"', '""', 1],
    [":", ":", 0], ["=", " = ", 0], [",", ", ", 0], ["_", "_", 0], ["+", " + ", 0],
    ["#", "# ", 0], ["    ", "    ", 0]
  ];
  var bar = $("symbols");
  SYMBOLS.forEach(function (s) {
    var b = el("button", "", s[0] === "    " ? "tab" : s[0]);
    b.addEventListener("click", function (e) { e.preventDefault(); insert(s[1], s[2]); });
    bar.appendChild(b);
  });

  /* ------------------------------------------------------------ Skulpt */
  function builtinRead(x) {
    if (Sk.builtinFiles === undefined || Sk.builtinFiles["files"][x] === undefined) {
      throw "File not found: '" + x + "'";
    }
    return Sk.builtinFiles["files"][x];
  }
  function inputFun(promptText) {
    out(promptText || "", "ask");
    askRow.style.display = "flex";
    askInput.value = "";
    askInput.focus();
    return new Promise(function (resolve) {
      var sendBtn = $("asksend");
      function done() {
        var v = askInput.value;
        askRow.style.display = "none";
        askInput.removeEventListener("keydown", onKey);
        sendBtn.removeEventListener("click", done);
        out(v + "\n");
        resolve(v);
      }
      function onKey(e) { if (e.key === "Enter") { e.preventDefault(); done(); } }
      askInput.addEventListener("keydown", onKey);
      sendBtn.addEventListener("click", done);
    });
  }

  function resetCanvas() {
    $("turtle-canvas").innerHTML = "";
    plainView();                       // a new drawing always starts on the plain view
    if (window.Sk && Sk.TurtleGraphics && Sk.TurtleGraphics.reset) {
      try { Sk.TurtleGraphics.reset(); } catch (e) {}
    }
  }

  /* Flatten Skulpt's stacked turtle canvases into one white-backed image. JPEG
     keeps it small enough to live in localStorage beside the code. */
  function snapshot() {
    var cs = $("turtle-canvas").querySelectorAll("canvas");
    if (!cs.length) return null;
    var w = cs[0].width, h = cs[0].height;
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
    for (var k = 0; k < cs.length; k++) { try { g.drawImage(cs[k], 0, 0, w, h); } catch (e) {} }
    return c;
  }

  /* The whole canvas, for showing the drawing again when a student comes back
     to the step. */
  function fullImage(c) { return c ? c.toDataURL("image/jpeg", 0.85) : null; }

  /* The drawing cut down to what the student actually drew, for the PDF. A small
     shape in the middle of a 700 x 500 canvas would otherwise print as a dot in
     a big empty box. Ink is any pixel that is not near-white. */
  function croppedImage(c) {
    if (!c) return null;
    var w = c.width, h = c.height, d;
    try { d = c.getContext("2d").getImageData(0, 0, w, h).data; } catch (e) { return null; }
    var x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;                        // nothing drawn
    var pad = 24, minSide = 160;
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    var cw = x1 - x0, ch = y1 - y0;
    if (cw < minSide) { x0 -= (minSide - cw) / 2; cw = minSide; }
    if (ch < minSide) { y0 -= (minSide - ch) / 2; ch = minSide; }
    x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0));
    cw = Math.min(w - x0, Math.round(cw)); ch = Math.min(h - y0, Math.round(ch));
    var out = document.createElement("canvas");
    out.width = cw; out.height = ch;
    var g = out.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, cw, ch);
    g.drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
    return {src: out.toDataURL("image/jpeg", 0.9), w: cw, h: ch};
  }

  var running = false, killed = false;

  function run() {
    var i = state.current, step = L.steps[i];
    if (running || step.kind !== "code" || predictBlocked(i)) return;
    keepFirstAnswers(i);               // pressing Run commits what is written now
    running = true; killed = false;
    var token = ++runToken;
    clearConsole(); resetCanvas();
    matchEl.className = ""; matchEl.textContent = "";
    var buf = "";

    Sk.configure({
      output: function (t) { buf += t; out(t); },
      read: builtinRead,
      inputfun: inputFun,
      inputfunTakesPrompt: true,
      __future__: Sk.python3,
      execLimit: null,
      yieldLimit: 100
    });
    Sk.TurtleGraphics = Sk.TurtleGraphics || {};
    Sk.TurtleGraphics.target = "turtle-canvas";
    Sk.TurtleGraphics.width = 700;
    Sk.TurtleGraphics.height = 500;
    Sk.TurtleGraphics.animate = true;

    var code = codeEl.value;
    st(i).code = code;
    if (step.predict_first && !state.locked[step.predict_first]) {
      state.locked[step.predict_first] = true;
      var pta = $("q-" + step.predict_first);
      if (pta) {
        lockEl(pta);
        pta.parentNode.appendChild(el("p", "locknote", TX.locked));
      }
      save();
    }

    function finish(errMsg) {
      running = false;
      if (token !== runToken) return;          // the student moved to another step
      var s = st(i);
      s.ran = true;
      s.error = !!errMsg;
      s.errmsg = errMsg || "";
      s.output = buf + (errMsg ? (buf && !/\n$/.test(buf) ? "\n" : "") + errMsg : "");
      s.matched = step.expected != null ? (!errMsg && norm(buf) === norm(step.expected)) : null;
      /* Counted against the code that was actually run, not whatever is in the
         editor by the time the student reads the verdict. */
      s.missing = errMsg ? 0 : reqMissing(step, code);
      showMatch(i);
      showExpected(i);
      var after = function () {
        if (step.turtle) {
          var snap = snapshot();
          s.drawing = fullImage(snap);
          s.crop = croppedImage(snap);
        }
        save();
        renderNav();
      };
      /* Let the last turtle frame paint before the picture is taken. */
      requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(after, 120); }); });
    }

    Sk.misceval.asyncToPromise(
      function () { return Sk.importMainWithBody("<stdin>", false, code, true); },
      { "*": function () { if (killed) throw new Sk.builtin.SystemExit("stopped"); } }
    ).then(
      function () { finish(""); },
      function (err) {
        var msg = (err && err.toString) ? err.toString() : String(err);
        if (killed) msg = "-- stopped --";
        out((buf && !/\n$/.test(buf) ? "\n" : "") + msg + "\n", "err");
        finish(msg);
      }
    );
  }

  runBtn.addEventListener("click", run);
  $("stop").addEventListener("click", function () { killed = true; askRow.style.display = "none"; });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); }
  });

  /* ------------------------------------------------------------- HAND IN */
  /* jsPDF's built-in fonts only cover Latin-1. Anything outside it would print
     as rubbish, so it is swapped for the nearest plain character first. */
  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/←/g, "<-").replace(/→/g, "->")
      .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/[–—]/g, "-").replace(/…/g, "...")
      .replace(/\t/g, "    ").replace(/\r/g, "")
      .replace(/[^\x00-\xFF]/g, "?");
  }

  function buildPdf() {
    var name = nameEl.value.trim();
    var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    var M = 15, W = 210 - 2 * M, BOTTOM = 297 - 16, y = M;
    var PT = 0.3528;

    function need(h) { if (y + h > BOTTOM) { doc.addPage(); y = M; } }
    function text(s, size, style, font, indent) {
      font = font || "helvetica"; indent = indent || 0;
      doc.setFont(font, style || "normal");
      doc.setFontSize(size);
      var lh = size * PT * 1.3;
      var lines = [];
      clean(s).split("\n").forEach(function (raw) {
        if (font === "courier") {
          /* Code is wrapped by character count, never by word, so indentation
             survives. 9pt Courier fits 94 characters in 180mm. */
          var per = Math.floor((W - indent) / (size * PT * 0.6));
          if (raw.length === 0) lines.push("");
          for (var k = 0; k < raw.length; k += per) lines.push(raw.slice(k, k + per));
        } else {
          var parts = doc.splitTextToSize(raw, W - indent);
          if (!parts.length) parts = [""];
          lines = lines.concat(parts);
        }
      });
      lines.forEach(function (ln) { need(lh); doc.text(ln, M + indent, y + size * PT); y += lh; });
    }
    function gap(h) { y += h; }
    function rule() { need(3); doc.setDrawColor(200); doc.line(M, y, M + W, y); y += 3; }

    var now = new Date();
    var when = now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) +
               ", " + now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

    var codeSteps = 0, matched = 0, hints = 0, qTotal = 0, qDone = 0, cvTotal = 0, cvRight = 0;
    var reqSteps = 0, reqShort = 0;
    L.steps.forEach(function (step, i) {
      var s = state.steps[String(i)] || {};
      if (step.kind === "convert") step.items.forEach(function (n, j) {
        cvTotal++; if ((s.conv || {})[j] === convAnswer(step, j)) cvRight++;
      });
      if (step.kind === "code" && step.expected != null) { codeSteps++; if (s.matched) matched++; }
      if (step.kind === "code" && (step.requires || []).length) {
        reqSteps++; if (s.missing) reqShort++;
      }
      if (s.hint) hints++;
      (step.questions || []).forEach(function (q) { qTotal++; if (answered(q)) qDone++; });
    });

    doc.setTextColor(31, 111, 107);
    text("Epsom College Malaysia  |  Computer Science", 9, "bold");
    doc.setTextColor(34, 41, 43);
    text(L.year + ": " + L.title, 16, "bold");
    gap(1);
    text("Name: " + name, 11, "bold");
    text("Handed in: " + when, 10);
    text("Lesson page: " + location.origin + location.pathname, 9);
    gap(2);
    text("Steps with the expected output: " + matched + " of " + codeSteps +
         "     Questions answered: " + qDone + " of " + qTotal +
         "     Hints opened: " + hints +
         (cvTotal ? "     Conversions correct: " + cvRight + " of " + cvTotal : "")
         + (reqSteps ? "     Steps short of a required line: " + reqShort + " of " + reqSteps : ""),
         10, "bold");
    gap(2); rule();

    L.steps.forEach(function (step, i) {
      var s = state.steps[String(i)] || {};
      need(14);
      text(step.label === step.title ? step.title : step.label + ": " + step.title, 12, "bold");
      if (step.kind === "code") {
        var result;
        if (!s.ran) result = "Not run";
        else if (step.expected != null) result = s.matched ? "Output matched the expected output"
                                                           : "Output did not match the expected output";
        else result = s.error ? "Stopped with an error" : "Ran without an error";
        if (s.ran && (step.requires || []).length) {
          result += s.missing
            ? "     Required lines missing: " + s.missing + " of " + step.requires.length
            : "     All " + step.requires.length + " required lines present";
        }
        text("Result: " + result + (step.hint ? "     Hint opened: " + (s.hint ? "yes" : "no") : ""), 10);
      }
      if (step.kind === "convert") {
        var cv = s.conv || {}, tr = s.tries || {};
        step.items.forEach(function (n, j) {
          var shown = convShown(step, j);
          var got = (cv[j] || "").trim(), ok = got === convAnswer(step, j);
          var how = ok ? (tr[j] ? "correct after " + tr[j] + " wrong " + (tr[j] === 1 ? "try" : "tries")
                                : "correct first time")
                       : (got ? "not correct" : "not answered");
          text((j + 1) + ".  " + shown + "  ->  " + (got || "(blank)") + "     " + how,
               10, "normal", "courier", 4);
        });
      }
      if (step.kind === "drag") {
        /* Every card, where it was put, and whether that was right. The mark is
           the one taken at the check, not whatever is on screen now, and the line
           says so, so the sheet can be trusted. An unchecked step still prints
           the answers, with no mark. */
        var dm = s.mark, dput = dm ? dm.answers : (s.put || {});
        var dkey = dragKey(step) || {};
        if (dm) text("Checked at " + dm.at.slice(11, 16) + ".  " + dm.score
                     + " out of " + dm.of + " right.", 10, "bold");
        else text("Not checked. The answers below were not marked.", 10, "bold");
        step.cards.forEach(function (c) {
          var where = dput[c.id];
          var line = c.text + "  ->  "
            + (where ? dragTargetText(step, where) : "(left out)");
          if (dm) {
            var ok = dkey[c.id] === undefined ? !where : where === dkey[c.id];
            line += ok ? "     right" : "     wrong";
          }
          text(line, 10, "normal", "helvetica", 4);
          var fz = (s.first || {})[c.id];
          if (fz && fz !== where) {
            text("First answer: " + dragTargetText(step, fz) + "     changed "
                 + ((s.moves || {})[c.id] || 1) + " time"
                 + (((s.moves || {})[c.id] || 1) === 1 ? "" : "s"),
                 9, "italic", "helvetica", 8);
          }
        });
      }
      /* A questions step that can be checked says whether it was, and when. The
         time is the one taken at the check, before any mark or model answer was
         on screen. Written answers are not scored; the line says so. */
      var pq = qCheckOn(step) ? s.qmark : null, pkey = pq ? (dragKey(step) || {}) : null;
      if (qCheckOn(step) && (!hasPaper(step) || qProgress(step).need > 0)) {
        if (pq) {
          var nm = pq.models || 0;
          text("Checked at " + pq.at.slice(11, 16) + "." + (pq.of ? "  " + pq.score + " out of "
               + pq.of + " right." : "")
               + (nm ? "  Model answers opened at " + pq.at.slice(11, 16)
                       + ". Written answers are not scored." : ""), 10, "bold");
        } else text("Not checked. The answers below were not marked.", 10, "bold");
      }
      (step.questions || []).forEach(function (q) {
        gap(1);
        text(q.label + "  " + unmark(q.prompt), 10, "bold");
        if (q.code) text(q.code, 9, "normal", "courier", 4);
        if (isPaper(q)) {
          var pp = paperOf(q);
          text(!pp || !pp.fin ? "Worked on paper: not finished."
               : "Finished on paper at " + paperTime(pp.fin) + " UTC."
                 + (pp.sub ? "  Mark submitted at " + paperTime(pp.sub) + " UTC.  Mark: " + pp.score
                             + " out of " + pp.marks + ".  Points ticked (numbered from 1): "
                             + (pp.ticks.length ? pp.ticks.map(function (k) { return k + 1; }).join(", ") : "none") + "."
                           : "  Mark not submitted."),
               10, "normal", "helvetica", 4);
          return;
        }
        var a = (state.answers[q.id] || "").trim();
        var tagged = state.locked[q.id] && !qCheckOn(step)
          ? "  (prediction, locked before the code was run)" : "";
        if (pq && q.pick) tagged = (pq.picks[q.id] === pkey[q.id]) ? "     right" : "     wrong";
        text("Answer: " + (a || "(blank)") + tagged, 10, "normal", "helvetica", 4);
        var f0 = ((state.first || {})[q.id] || "").trim();
        if (f0 && f0 !== a) {
          text("First answer: " + f0 + "     changed " +
               ((state.edits || {})[q.id] || 1) + " time" +
               (((state.edits || {})[q.id] || 1) === 1 ? "" : "s"),
               9, "normal", "helvetica", 4);
        }
      });
      if (step.kind === "code") {
        gap(1.5);
        text("Code", 9, "bold");
        text(s.code != null ? s.code.replace(/\n+$/, "") : step.code, 9, "normal", "courier", 4);
        if (s.ran && norm(s.output || "")) {
          gap(1);
          text("Output", 9, "bold");
          var lines = norm(s.output || "").split("\n");
          var cut = lines.length > 60;
          text((cut ? lines.slice(0, 60) : lines).join("\n") + (cut ? "\n(output cut to 60 lines)" : ""),
               9, "normal", "courier", 4);
        }
        if (step.turtle && (s.crop || s.drawing)) {
          /* The student's own drawing, cut to what they drew and as large as fits
             in a 120 x 90 mm box. Older saves have only the full canvas. */
          var src = s.crop ? s.crop.src : s.drawing;
          var pw = s.crop ? s.crop.w : 700, ph = s.crop ? s.crop.h : 500;
          var scale = Math.min(120 / pw, 90 / ph);
          var iw = pw * scale, ih = ph * scale;
          gap(1.5); need(ih + 8);
          text("Drawing", 9, "bold");
          try { doc.addImage(src, "JPEG", M + 4, y, iw, ih); doc.setDrawColor(200); doc.rect(M + 4, y, iw, ih); }
          catch (e) {}
          y += ih + 2;
        }
      }
      gap(2); rule();
    });

    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p);
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(110);
      doc.text(clean(name + "  |  " + L.year + " " + L.short + "  |  page " + p + " of " + n), M, 297 - 8);
    }
    doc.setProperties({
      title: L.year + " " + L.short + " - " + name,
      subject: "Epsom Computer Science hand-in",
      author: name,
      keywords: digest(name)
    });
    return doc;
  }

  /* THE DIGEST (1 Oct 2026). The same facts the pages above print, written once
     more in a form a script can read exactly: lesson, student, and for each step
     the result and every answer, with the first answer and the wrong tries where
     the page knows them. It goes in the PDF's own properties, not on a page, so
     the document a student reads is unchanged and nothing is added to the look of
     it. Read it back with pdfinfo, or any reader that shows document properties.
     Nothing new is collected: every item here is already printed in the PDF, and
     the file belongs to the student either way.

     VERSION 2 (4 Oct 2026) adds, for each code step, the student's own code, the
     same text the PDF prints a page or two below, capped at CODE_CAP characters
     with "cut": true where it was cut. It also carries "need" and "missing" for a
     step with required lines. Nothing was removed and nothing changed meaning, so
     a reader written against v1 works unaltered on a v2 digest; a reader that
     wants the code checks the v field first. */
  var CODE_CAP = 2000;
  function digest(name) {
    var d = {
      v: 2, id: L.id, ver: L.version || 1, year: L.year, short: L.short,
      name: name, at: new Date().toISOString(), page: location.pathname, steps: []
    };
    L.steps.forEach(function (step, i) {
      var s = state.steps[String(i)] || {}, row = { nav: step.nav, kind: step.kind };
      if (step.kind === "code") {
        row.ran = !!s.ran;
        if (step.expected != null) row.matched = !!s.matched;
        if (s.error) row.err = String(s.error).slice(0, 120);
        if ((step.requires || []).length) {
          row.need = step.requires.length;
          row.missing = s.ran ? (s.missing || 0) : null;
        }
        /* The same source the PDF's Code block prints, so the two cannot differ:
           what the student has in the editor, or the step's starter where they
           never touched it. */
        var ct = (s.code != null ? s.code : (step.code || "")).replace(/\n+$/, "");
        if (ct.length > CODE_CAP) { ct = ct.slice(0, CODE_CAP); row.cut = true; }
        row.code = ct;
      }
      if (step.hint) row.hint = !!s.hint;
      if (step.kind === "convert") {
        var cv = s.conv || {}, tr = s.tries || {};
        row.conv = step.items.map(function (n, j) {
          return { want: convAnswer(step, j), got: (cv[j] || "").trim(), tries: tr[j] || 0 };
        });
      }
      if (step.kind === "drag") {
        var dm2 = s.mark;
        row.drag = { mode: step.mode, put: dm2 ? dm2.answers : (s.put || {}),
                     first: s.first || {}, moved: s.moves || {},
                     checked: dm2 ? dm2.at : null,
                     score: dm2 ? dm2.score : null, of: dm2 ? dm2.of : null };
      }
      if (qCheckOn(step) && (!hasPaper(step) || qProgress(step).need > 0)) {
        var qm2 = s.qmark;
        row.qcheck = { checked: qm2 ? qm2.at : null, score: qm2 ? qm2.score : null,
                       of: qm2 ? qm2.of : null, models: qm2 ? (qm2.models || 0) : 0 };
      }
      if (step.questions && step.questions.length) {
        var dkey2 = (qCheckOn(step) && s.qmark) ? (dragKey(step) || {}) : null;
        row.qs = step.questions.map(function (q) {
          var a = (state.answers[q.id] || "").trim();
          var f0 = ((state.first || {})[q.id] || "").trim();
          var o = { id: q.id, label: q.label, a: a };
          if (isPaper(q)) {
            var pd = paperOf(q);
            o.paper = { fin: pd ? pd.fin : null, sub: pd ? (pd.sub || null) : null,
                        ticks: pd ? pd.ticks : [], score: pd && pd.sub ? pd.score : null,
                        marks: q.marks };
            return o;
          }
          if (f0 && f0 !== a) { o.first = f0; o.edits = (state.edits || {})[q.id] || 1; }
          if (state.locked[q.id]) o.locked = true;
          if (dkey2 && q.pick) o.right = (s.qmark.picks[q.id] === dkey2[q.id]);
          return o;
        });
      }
      d.steps.push(row);
    });
    var json = JSON.stringify(d);
    /* base64 so the properties field holds no quotes, newlines or accents, and a
       length so a truncated copy is obvious rather than silently short. */
    var b64;
    try { b64 = window.btoa(unescape(encodeURIComponent(json))); }
    catch (e) { return "epsom-digest v2 unavailable"; }
    return "epsom-digest v2 len=" + json.length + " " + b64;
  }

  function fileName() {
    var n = nameEl.value.trim().replace(/[^A-Za-z0-9 _-]/g, "").replace(/\s+/g, " ").trim() || "student";
    return L.year + " " + L.short + " - " + n + ".pdf";
  }

  if ($("handin")) $("handin").addEventListener("click", function () {
    if (!nameEl.value.trim()) {
      msgEl.textContent = "Type your name first.";
      nameEl.focus();
      return;
    }
    if (!window.jspdf || !window.jspdf.jsPDF) {
      msgEl.textContent = TX.noPdf;
      return;
    }
    save();
    var doc = buildPdf(), f = fileName();
    doc.save(f);
    msgEl.textContent = TX.saved(f);
  });

  /* SEND TO MY TEACHER (13 Oct 2026). The same PDF the download button makes is
     posted to a Google Apps Script web app (handin_receiver/receiver.js), which
     saves it into a Drive folder that belongs to the teacher. From 28 Oct to
     15 Nov 2026 this was the only way to hand in on a page that had an address.
     From 16 Nov 2026 the download button stays on such a page, in front of Send,
     for the classes that upload to Google Classroom. When sending fails the pupil
     is still told to tell the teacher.

     OFF UNLESS CONFIGURED. build_site.py writes window.HANDIN = {url, word} into
     a page only when handin_receiver/handin_config.json holds an address. Without
     one nothing below runs and no send button is added.
     The Year 7 (i) pages (SIMPLE) get it too, with symbols in place of words (see
     the send entries in TX): that course has taught no word for it.

     HOW IT TALKS. One POST with Content-Type text/plain, because that is a
     "simple" request and the browser sends no preflight, which an Apps Script
     web app cannot answer. The body is JSON: {v, lesson, name, pdf (base64),
     word?}. The reply is JSON: {ok: true} or {ok: false, error: <short code>}.
     The reply says nothing about the pupil, and the page tells the pupil nothing
     the reply did not say. A reply that cannot be read (no network, a Google
     error page) is reported as "not known whether it arrived", never as sent.
     The server keeps every hand-in with a time stamp, so sending twice is safe. */
  if (HANDIN) (function () {
    var SEND_MAX = 4 * 1024 * 1024;           /* PDF bytes; the server's limit is 5 MB */
    var WORDKEY = "epsom:handin-word";
    var sendBtn = document.createElement("button");
    sendBtn.className = "btn amber"; sendBtn.id = "send"; sendBtn.textContent = TX.sendLabel;
    /* The word box (if any) and the button go in front of the status line, in one
       group, so that they wrap together. Without it the word box could sit beside
       the download button while Send wrapped onto the next row (16 Nov 2026). */
    var grp = document.createElement("span");
    grp.className = "sendgrp";
    grp.appendChild(sendBtn);
    msgEl.parentNode.insertBefore(grp, msgEl);

    /* THE CHOICE COMES FIRST (19 Nov 2026, Colin's 18 Nov 19:49 decision). The same
       two-button choice as the hand-in panel on the Unit 2 pages: Download a PDF or
       Send to my teacher. Until one is chosen the name box and both hand-in buttons
       are hidden; after it only that way's boxes show. The choice is kept on the
       device under the same key the Unit 2 pages use (epsom:handin-mode), so a
       class that sends chooses once for the whole site. The ids #student-name,
       #handin, #send and #send-word are unchanged. The wording is the same on a
       simple page: it is the wording the Unit 2 pages use. */
    var HM = { ask: "How does your teacher want your work?",
               pdf: "Download a PDF", pdfSub: "Then attach it in Classroom",
               send: "Send to my teacher", sendSub: "Needs the class word",
               wordLab: "Class word" };
    var MODEKEY = "epsom:handin-mode";
    var hdr = document.querySelector("header");
    hdr.className = (hdr.className ? hdr.className + " " : "") + "hand";
    var choose = document.createElement("div");
    choose.className = "hchoose";
    var ask = document.createElement("span");
    ask.className = "hask"; ask.textContent = HM.ask;
    var modes = document.createElement("div");
    modes.className = "hmodes"; modes.setAttribute("role", "group");
    modes.setAttribute("aria-label", HM.ask);
    [["pdf", HM.pdf, HM.pdfSub], ["send", HM.send, HM.sendSub]].forEach(function (m) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "hmode"; b.setAttribute("data-hm", m[0]);
      b.setAttribute("aria-pressed", "false");
      var t = document.createElement("b"); t.textContent = m[1];
      var u = document.createElement("small"); u.textContent = m[2];
      b.appendChild(t); b.appendChild(u); b.title = m[2]; modes.appendChild(b);
      b.addEventListener("click", function () { setMode(m[0], true); });
    });
    choose.appendChild(ask); choose.appendChild(modes);
    hdr.insertBefore(choose, hdr.querySelector(".hname"));
    function setMode(m, keep) {
      hdr.setAttribute("data-hm", m);
      Array.prototype.forEach.call(modes.children, function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-hm") === m));
      });
      msgEl.textContent = "";
      if (keep) { try { localStorage.setItem(MODEKEY, m); } catch (e) {} }
    }
    try {
      var savedMode = localStorage.getItem(MODEKEY);
      if (savedMode === "pdf" || savedMode === "send") setMode(savedMode, false);
    } catch (e) {}

    var wordEl = null;
    if (HANDIN.word) {
      var wordLab = document.createElement("label");
      wordLab.setAttribute("for", "send-word"); wordLab.textContent = HM.wordLab;
      grp.insertBefore(wordLab, sendBtn);
      wordEl = document.createElement("input");
      wordEl.id = "send-word"; wordEl.placeholder = TX.sendWordPh;
      wordEl.setAttribute("autocomplete", "off"); wordEl.setAttribute("autocapitalize", "off");
      try { wordEl.value = localStorage.getItem(WORDKEY) || ""; } catch (e) {}
      wordEl.addEventListener("input", function () {
        try { localStorage.setItem(WORDKEY, wordEl.value); } catch (e) {}
      });
      grp.insertBefore(wordEl, sendBtn);
    }
    msgEl.setAttribute("role", "status");

    function toBase64(buf) {
      var bytes = new Uint8Array(buf), s = "", step = 0x8000;
      for (var i = 0; i < bytes.length; i += step) {
        s += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
      }
      return window.btoa(s);
    }
    function clock() {
      var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
      return p(d.getHours()) + ":" + p(d.getMinutes());
    }
    function done(text) { msgEl.textContent = text; sendBtn.disabled = false; }

    sendBtn.addEventListener("click", function () {
      if (sendBtn.disabled) return;
      if (!nameEl.value.trim()) {
        msgEl.textContent = TX.sendNoName;
        nameEl.focus();
        return;
      }
      if (wordEl && !wordEl.value.trim()) {
        msgEl.textContent = TX.sendNoWord;
        wordEl.focus();
        return;
      }
      if (!window.jspdf || !window.jspdf.jsPDF) { msgEl.textContent = TX.noPdf; return; }
      sendBtn.disabled = true;
      msgEl.textContent = TX.sending;
      save();
      /* Let the status line paint before the PDF is built, which takes a moment. */
      setTimeout(function () {
        var payload;
        try {
          var buf = buildPdf().output("arraybuffer");
          if (buf.byteLength > SEND_MAX) { done(TX.sendBig); return; }
          payload = { v: 1, lesson: L.id, name: nameEl.value.trim(), pdf: toBase64(buf) };
          if (wordEl) payload.word = wordEl.value.trim();
        } catch (e) { done(TX.sendUnknown); return; }

        var ctl = window.AbortController ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);
        fetch(HANDIN.url, {
          method: "POST", redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined
        }).then(function (r) { return r.json(); }).then(function (r) {
          clearTimeout(timer);
          if (r && r.ok === true) { done(TX.sent(clock())); return; }
          if (r && r.ok === false) {
            if (r.error === "word") { done(TX.sendWord); return; }
            if (r.error === "too_big") { done(TX.sendBig); return; }
            done(TX.sendRefused);
            return;
          }
          done(TX.sendUnknown);
        }).catch(function () { clearTimeout(timer); done(TX.sendUnknown); });
      }, 30);
    });
  })();

  /* Hooks for the automated browser test only. */
  window.__lesson = { state: function () { return state; }, go: go, run: run, buildPdf: buildPdf,
    fileName: fileName,
    dragShown: function (i) { return dragCards(L.steps[i]).map(function (c) { return c.id; }); },
    applySplit: applySplit,
    applyRSplit: applyRSplit, sizeStage: sizeStage,
    fitView: fitView, plainView: plainView, view: function () { return view; },
                      isRunning: function () { return running; } };

  go(state.current);
  window.__lessonReady = true;
})();

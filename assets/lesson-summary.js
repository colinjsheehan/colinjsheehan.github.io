/* LESSON SUMMARY: the end-of-lesson analysis (15 Dec 2026, Colin's request).
   Pure functions, no page and no network, so they run the same on the grid (/live/grid/)
   and in node (tooling/live/t_lesson_summary.js).

   At hand-in the grid calls summarise() on what the class's pages sent (the t_read answer)
   and shows the result before the bell: class pass rate, each test's pass rate, the most
   missed test and the most common error (the board view shows these with no names), and,
   for the teacher only, who owes work. feedbackSheet() turns the same summary into the
   whole-class feedback sheet and the next lesson's Do Now.

   THE RULES (agreed 15 Dec, kept as script properties so they change without a new version):
     owed        joined the lesson but did not hand in, or handed in under the line
     the line    the student's BEST test score under rules.line of the marks (0.5 = half)
     escalate    rules.escalate owed rows in the last rules.days days (counted by the script)
   Students who never joined are listed as "not joined", not owed: they may be absent. The
   teacher ticks anyone who should owe work anyway.

   EVIDENCE. results() gives one row per student per skill: the marks of that skill's tests
   they got at their LAST check (pass string), out of that skill's marks. Feedback-only tests
   (0 marks) count as 1 here, so "uses the array, not list methods" still shows up as a skill
   gap. A "(all)" row carries the test score and whether they handed in.

   window.LessonSummary = {summarise, feedbackSheet, results, DO_NOW} (module.exports in node) */
(function(root){
  "use strict";

  /* One retrieval question per skill, for the next lesson's Do Now. Written for 9618 Paper 4;
     the teacher edits the sheet before it reaches students. */
  const DO_NOW = {
    "arrays":         "Write the Python to declare a global array of 20 empty strings and a pointer that starts at -1. Why -1?",
    "output":         "The question says \"output each name and score on one line\". Write the loop, and the exact print() call.",
    "main":           "List, in order, the subroutine calls the main program makes. What does each one need passed in?",
    "logic":          "Trace your selection on the edge value (exactly equal to the limit). Which branch runs, and should it?",
    "validate":       "Write a loop that re-asks for a whole number until it is from 1 to 5. What happens on 0, 5 and 6?",
    "array-insert":   "A new score belongs in position 2 of a full top-ten array. Which items move, in which order, and which one is lost?",
    "file-read":      "Write the lines that open a text file, read it line by line, strip the line end and close it.",
    "file-write":     "Write the lines that open a file for writing and write each array item on its own line.",
    "exception":      "Wrap your file read in try/except. What does the user see if the file is missing?",
    "stack":          "StackPointer is 3. Trace Push(7) then Pop(): the array and the pointer after each step.",
    "queue":          "HeadPointer 2, TailPointer 5. Trace Dequeue() then Enqueue(9): both pointers and the item returned.",
    "linked-list":    "Draw the nodes after inserting 4 at the front of 7 -> 2 -> 9. Which pointers change, and in which order?",
    "adt-edges":      "What must Push, Enqueue or Insert return when the structure is full, and Pop or Dequeue when it is empty? Show the test.",
    "bubble-sort":    "Trace one full pass of bubble sort on 5 1 4 2. Why can each pass stop one place earlier?",
    "insertion-sort": "Trace insertion sort on 4 3 1 2 to the end. What is in the sorted part after each item?",
    "linear-search":  "Write a linear search that returns the index, or -1 if the item is not there. Where does the -1 go?",
    "binary-search":  "Trace a binary search for 8 in 1 3 5 8 9 12: Low, High and Mid each time round.",
    "recursion":      "Name the base case and the recursive call in your search. What stops it calling itself forever?",
    "class":          "Write the constructor for a class with two private attributes set from its parameters.",
    "methods":        "Write a get method and one method that changes an attribute. Why use them instead of the attribute?",
    "objects":        "Make an array of three objects in a loop, then output one attribute of each with its get method."
  };

  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;

  /* Did this student's last run count as right? (/live/ tasks: no tests, just output.) */
  function liveRight(st){
    const l = st && st.last;
    return !!(l && l.ok && l.match !== false && l.hidden !== false);
  }

  /* The task the lesson was about: the teacher's task if anyone is on it, otherwise the task
     most students are on (a /p4/ task has no teacher's task). */
  function pickTask(data){
    const sess = data.session || {}, studs = data.students || [];
    const set = sess.task && sess.task.id;
    if (set && studs.some(s => s.task === set)) return set;
    const n = {};
    studs.forEach(s => { if (s.task) n[s.task] = (n[s.task] || 0) + 1; });
    const best = Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b))[0];
    return best || set || "";
  }

  /* data: the t_read answer {names, students, session}
     info(taskId): for a /p4/ task, {title, tests: [{id, label, marks, hidden, skill}],
                   skills: {id: {name, refs}}}; null if unknown
     rules: {line, escalate}; counts: {name: owed rows so far} from t_owed */
  function summarise(data, info, rules, counts){
    rules = Object.assign({line: 0.5, escalate: 3}, rules || {}); counts = counts || {};
    const taskId = pickTask(data), studs = data.students || [], names = data.names || [];
    const p4 = /^p4-/.test(taskId), ti = p4 && info ? info(taskId.slice(3)) : null;
    const sess = data.session || {};
    const title = ti ? ti.title : (sess.task && sess.task.id === taskId ? sess.task.title : "") || taskId || "No task";
    const on = studs.filter(s => s.task === taskId);
    const elsewhere = studs.filter(s => s.task !== taskId).map(s => s.name);
    const joined = new Set(studs.map(s => s.name));
    const notJoined = names.filter(n => !joined.has(n));
    const tests = ti ? ti.tests : [];
    const max = tests.reduce((a, t) => a + t.marks, 0);

    const rows = on.map(s => {
      const st = s.st || {}, r = st.res;
      const submitted = st.submitted != null;
      let score = null, best = null, pass = "", right;
      if (p4){
        if (r && r.pass && r.pass.length === tests.length){ score = r.score; best = r.best; pass = r.pass; }
        right = best != null && best === max && max > 0;
      } else right = liveRight(st);
      const below = p4 ? (best == null || best < rules.line * max) : !right;
      const l = st.last || {};
      const out = !p4 && l && !l.err && l.out != null ? String(l.out).trim().split("\n").slice(0, 3).map(x => x.trimEnd()).join(" / ").slice(0, 80) : null;
      return {name: s.name, submitted, score, best, max: p4 ? max : null, pass, right, below, out,
              checked: p4 ? best != null : !!(st.last), errTypes: st.errTypes ? String(st.errTypes).split(", ").filter(Boolean) : []};
    }).sort((a, b) => a.name.localeCompare(b.name));

    /* per test: how many of those who checked passed it */
    const checked = rows.filter(r => r.pass);
    const perTest = tests.map((t, i) => ({id: t.id, label: t.label, marks: t.marks, hidden: !!t.hidden, skill: t.skill,
      pass: checked.filter(r => r.pass[i] === "1").length, of: checked.length}));
    const missed = perTest.filter(t => t.of && t.pass < t.of && t.marks > 0)
      .sort((a, b) => (a.pass / a.of) - (b.pass / b.of) || b.marks - a.marks);

    /* per skill, from the same pass strings, weighted by marks (feedback tests count 1) */
    const skills = {};
    tests.forEach((t, i) => {
      if (!t.skill) return;
      const k = skills[t.skill] || (skills[t.skill] = {id: t.skill, name: (ti.skills && ti.skills[t.skill] || {}).name || t.skill,
        refs: (ti.skills && ti.skills[t.skill] || {}).refs || [], got: 0, max: 0, weak: []});
      const w = t.marks || 1;
      checked.forEach(r => { k.max += w; if (r.pass[i] === "1") k.got += w; });
    });
    Object.values(skills).forEach(k => {
      k.pct = pct(k.got, k.max);
      k.weak = checked.filter(r => { let g = 0, m = 0; tests.forEach((t, i) => { if (t.skill === k.id){ const w = t.marks || 1; m += w; if (r.pass[i] === "1") g += w; } }); return m && g < rules.line * m; }).map(r => r.name);
    });

    /* errors: each student's error types, counted once per student */
    const err = {};
    rows.forEach(r => r.errTypes.forEach(e => { err[e] = (err[e] || 0) + 1; }));
    const errors = Object.entries(err).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

    /* owed: joined, and no hand-in or under the line */
    const owed = rows.filter(r => !r.submitted || r.below).map(r => {
      const sc = `${r.best == null ? 0 : r.best} / ${max}`;
      const reason = !r.submitted ? (p4 ? `no hand-in (best ${sc})` : "no hand-in") : p4 ? `under the line (${sc})` : "not right yet";
      const times = (counts[r.name] || 0) + 1;
      return {name: r.name, reason, times, escalate: times >= rules.escalate, tick: true};
    });

    /* /live/ tasks: the wrong outputs, grouped (no names), e.g. "Coldest: 0" x 2. A typed-in
       answer that fails the hidden check shows the right output, so it is listed apart. */
    const wo = {};
    if (!p4) rows.forEach(r => { if (!r.right && r.out != null && r.out !== "") {
      const k = (on.find(s => s.name === r.name).st.last || {}).hidden === false ? r.out + " (right output, fails the hidden check)" : r.out;
      wo[k] = (wo[k] || 0) + 1; } });
    const wrongOuts = Object.entries(wo).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4).map(([out, n]) => ({out, n}));
    const notRight = rows.filter(r => !r.right).map(r => r.name);

    const handed = rows.filter(r => r.submitted).length;
    const full = rows.filter(r => r.right).length;
    const scored = rows.filter(r => r.best != null);
    return {
      taskId, title, kind: p4 ? "p4" : "live", rules,
      joined: rows.length, ofClass: names.length, notJoined, elsewhere,
      handed, full, passRate: pct(full, rows.length), handRate: pct(handed, rows.length),
      meanPct: p4 && scored.length ? pct(scored.reduce((a, r) => a + r.best, 0), scored.length * max) : null,
      max, tests: perTest, missed, topMissed: missed[0] || null,
      skills: Object.values(skills).sort((a, b) => a.pct - b.pct || a.id.localeCompare(b.id)),
      errors, topError: errors[0] || null, owed, students: rows, wrongOuts, notRight
    };
  }

  /* Rows for the evidence sheet (t_evidence). Only students who checked their code have
     per-skill rows; everyone on the task gets an "(all)" row. */
  function results(sum){
    const out = [];
    sum.students.forEach(r => {
      if (sum.kind === "p4"){
        if (r.pass) sum.skills.forEach(k => {
          let g = 0, m = 0;
          sum.tests.forEach((t, i) => { if (t.skill === k.id){ const w = t.marks || 1; m += w; if (r.pass[i] === "1") g += w; } });
          if (m) out.push({name: r.name, skill: k.id, got: g, max: m, submitted: r.submitted});
        });
        out.push({name: r.name, skill: "(all)", got: r.best == null ? 0 : r.best, max: sum.max, submitted: r.submitted});
      } else out.push({name: r.name, skill: "(all)", got: r.right ? 1 : 0, max: 1, submitted: r.submitted});
    });
    return out;
  }

  /* The whole-class feedback sheet: no names anywhere on it. */
  function feedbackSheet(sum){
    const well = sum.tests.filter(t => t.of && t.marks > 0 && t.pass / t.of >= 0.8).map(t => t.label);
    const fix = sum.missed.filter(t => t.pass / t.of < 0.6).slice(0, 3);
    const skillsToDo = [];
    fix.forEach(t => { if (t.skill && skillsToDo.indexOf(t.skill) < 0) skillsToDo.push(t.skill); });
    sum.skills.filter(k => k.pct < 60).forEach(k => { if (skillsToDo.indexOf(k.id) < 0) skillsToDo.push(k.id); });
    const doNow = skillsToDo.slice(0, 3).map(k => ({skill: k, name: (sum.skills.find(x => x.id === k) || {}).name || k, q: DO_NOW[k] || ""})).filter(x => x.q);
    /* /live/ tasks have no tests or skills: the task itself is the measure. Under 60% right,
       next lesson's Do Now is the same task again, from memory; 80% or more goes under well. */
    if (sum.kind === "live" && sum.joined){
      if (sum.passRate >= 80) well.push(`${sum.title}: ${sum.passRate}% got it right`);
      else if (sum.passRate < 60) doNow.push({skill: "", name: "Again, from memory", q: `${sum.title}: only ${sum.passRate}% got it right. Do it again from memory, then check it.`});
    }
    if (sum.kind === "p4" && fix.length) doNow.push({skill: "", name: "Your own code", q: "Open the task on /p4/ again, fix " + fix[0].label.replace(/^\(([^)]*)\).*/, "part ($1)") + ", and Check my code until it passes."});
    return {
      title: sum.title, kind: sum.kind,
      headline: sum.kind === "p4"
        ? `${sum.full} of ${sum.joined} got full marks; ${sum.handed} handed in; class average ${sum.meanPct == null ? "-" : sum.meanPct + "%"}.`
        : `${sum.full} of ${sum.joined} got it right; ${sum.handed} handed in.`,
      well, fix: fix.map(t => ({label: t.label, pct: pct(t.pass, t.of), skill: t.skill,
        skillName: (sum.skills.find(k => k.id === t.skill) || {}).name || "", refs: (sum.skills.find(k => k.id === t.skill) || {}).refs || []})),
      errors: sum.errors.slice(0, 3).map(([e, n]) => ({error: e, n})),
      wrongOuts: sum.wrongOuts || [],
      doNow
    };
  }

  const api = {summarise, results, feedbackSheet, DO_NOW, pickTask};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.LessonSummary = api;
})(this);

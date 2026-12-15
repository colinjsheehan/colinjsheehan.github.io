/* PSEUDO0478: runs Cambridge IGCSE 0478 pseudocode (12 Dec 2026, Colin's request).
   The rules it follows are in gcse-kata/RULES.md. Tests: tooling/browser_tests/t_pseudo0478.py
   (the cases are gcse-kata/pseudo_cases.py). build_page.py puts this file inside the GCSE kata
   page, so the page still loads nothing from outside /assets/.

   Pseudo0478.run(source, options) -> {out, error}
     options.inputs   a list of typed inputs; INPUT takes the next one. Without it, INPUT asks
                      with options.ask(name), or window.prompt.
     options.onOutput called with all the output so far after each OUTPUT.
     options.maxSteps the statement limit, so a loop that never ends stops (default 1,000,000).
   error is null, or {message, line}: line counts from 1 in the source.

   Three stages, each a plain function: lex (text to tokens), parse (tokens to a tree of
   statements), run (walk the tree). Values are {t, v}: t is INTEGER, REAL, STRING, CHAR or
   BOOLEAN, so the output of a REAL can be written as Python writes a float (10.0, not 10). */
(function (root) {
  "use strict";

  const KEYWORDS = ("DECLARE CONSTANT INPUT OUTPUT IF THEN ELSE ENDIF CASE OF OTHERWISE ENDCASE " +
    "FOR TO STEP NEXT WHILE DO ENDWHILE REPEAT UNTIL AND OR NOT TRUE FALSE " +
    "INTEGER REAL STRING CHAR BOOLEAN").split(" ");
  // Later sets (arrays, procedures, functions, files): reserved now so they are not used as names.
  const LATER = ("ARRAY PROCEDURE ENDPROCEDURE FUNCTION ENDFUNCTION CALL RETURN RETURNS BYVAL BYREF " +
    "OPENFILE READFILE WRITEFILE CLOSEFILE").split(" ");
  const FUNCTIONS = ["DIV", "MOD", "ROUND", "RANDOM", "LENGTH", "LCASE", "UCASE", "SUBSTRING"];
  const TYPES = ["INTEGER", "REAL", "STRING", "CHAR", "BOOLEAN"];
  const RESERVED = {};
  KEYWORDS.concat(LATER, FUNCTIONS).forEach(w => { RESERVED[w] = true; });

  class PseudoError extends Error {
    constructor(message, line) { super(message); this.line = line; }
  }
  const fail = (message, line) => { throw new PseudoError(message, line); };

  /* ------------------------------------------------------------------ lex
     Tokens: {k: kind, s: text, line}. Kinds: num, str, chr, id, kw, op, nl, end.
     <- is read as the arrow, since a keyboard has no arrow key. */
  function lex(src) {
    const toks = [];
    const lines = String(src).replace(/\r\n?/g, "\n").split("\n");
    lines.forEach((text, i) => {
      const line = i + 1;
      let p = 0;
      while (p < text.length) {
        const c = text[p], rest = text.slice(p);
        let m;
        if (c === " " || c === "\t") { p++; continue; }
        if (rest.startsWith("//")) break;
        if ((m = rest.match(/^\d+\.\d+|^\d+/))) {
          if (/^[A-Za-z_]/.test(rest.slice(m[0].length))) fail("A name cannot start with a digit: " + rest.match(/^\w+/)[0], line);
          toks.push({k: "num", s: m[0], line}); p += m[0].length; continue;
        }
        if (c === '"' || c === "“" || c === "”") {
          const close = text.slice(p + 1).search(/["“”]/);
          if (close < 0) fail("This string has no closing \" before the end of the line.", line);
          toks.push({k: "str", s: text.slice(p + 1, p + 1 + close), line}); p += close + 2; continue;
        }
        if (c === "'" || c === "‘" || c === "’") {
          const close = text.slice(p + 1).search(/['‘’]/);
          if (close < 0) fail("This character has no closing ' before the end of the line.", line);
          const s = text.slice(p + 1, p + 1 + close);
          if (s.length !== 1) fail("'" + s + "' is not one character. A CHAR in single quotes is exactly one character; use double quotes for a STRING.", line);
          toks.push({k: "chr", s, line}); p += close + 2; continue;
        }
        if ((m = rest.match(/^[A-Za-z_]\w*/))) {
          const w = m[0], up = w.toUpperCase();
          if (RESERVED[up] && w !== up) fail(up + " is written in capitals: " + up + ", not " + w + ".", line);
          toks.push({k: RESERVED[w] ? "kw" : "id", s: w, line}); p += w.length; continue;
        }
        if (rest.startsWith("<-") || c === "←") { toks.push({k: "op", s: "←", line}); p += c === "←" ? 1 : 2; continue; }
        if ((m = rest.match(/^(<>|<=|>=|!=|==)/))) {
          if (m[0] === "!=") fail("Not equal is <> in pseudocode, not !=.", line);
          if (m[0] === "==") fail("Equal is one = in pseudocode, not ==.", line);
          toks.push({k: "op", s: m[0], line}); p += 2; continue;
        }
        if ("=<>+-*/^(),:&".includes(c)) { toks.push({k: "op", s: c, line}); p++; continue; }
        if (c === "[" || c === "]") fail("Arrays come in a later set of kata.", line);
        fail("This character is not part of pseudocode: " + c, line);
      }
      toks.push({k: "nl", s: "\n", line});
    });
    toks.push({k: "end", s: "", line: lines.length});
    return toks;
  }

  /* ------------------------------------------------------------------ parse */
  function parse(toks) {
    let i = 0;
    const peek = (o) => toks[i + (o || 0)];
    const next = () => toks[i++];
    const is = (k, s, o) => { const t = peek(o); return t.k === k && (s === undefined || t.s === s); };
    const isKw = (s, o) => is("kw", s, o);
    const isOp = (s, o) => is("op", s, o);
    const skipNl = () => { while (is("nl")) i++; };
    const show = t => t.k === "nl" ? "the end of the line" : t.k === "end" ? "the end of the program" :
      t.k === "str" ? '"' + t.s + '"' : t.k === "chr" ? "'" + t.s + "'" : t.s;
    function expectKw(s, why) {
      if (!isKw(s)) fail((why || "Expected " + s) + ", but found " + show(peek()) + ".", peek().line);
      return next();
    }
    function expectOp(s, why) {
      if (!isOp(s)) fail((why || "Expected " + s) + ", but found " + show(peek()) + ".", peek().line);
      return next();
    }
    function expectId(what) {
      const t = peek();
      if (t.k === "id") return next();
      if (t.k === "kw") fail(t.s + " is a keyword, so it cannot be used as " + (what || "a name") + ".", t.line);
      fail("Expected " + (what || "a name") + ", but found " + show(t) + ".", t.line);
    }
    function endOfStatement() {
      if (is("nl") || is("end")) return;
      // ELSE, ENDIF and the rest may follow a statement on the same line (IF X THEN Y ← 1 ENDIF)
      if (peek().k === "kw" && ["ELSE", "ENDIF", "OTHERWISE", "ENDCASE", "NEXT", "ENDWHILE", "UNTIL"].includes(peek().s)) return;
      fail("Unexpected " + show(peek()) + " after the end of this statement.", peek().line);
    }

    // a block: statements until one of the words in stops (not taken)
    function block(stops, opener) {
      const body = [];
      for (;;) {
        skipNl();
        const t = peek();
        if (t.k === "end") {
          if (stops.length) fail(opener.word + " on line " + opener.line + " has no " + opener.close + ".", opener.line);
          return body;
        }
        if (t.k === "kw" && stops.includes(t.s)) return body;
        if (stops.includes("CASE-LABEL") && caseLabelAhead()) return body;
        body.push(statement());
      }
    }
    // a CASE label is a literal (or - literal) then a colon
    function caseLabelAhead() {
      let o = 0;
      if (isOp("-", 0)) o = 1;
      const t = peek(o);
      return (t.k === "num" || t.k === "str" || t.k === "chr" || (t.k === "kw" && (t.s === "TRUE" || t.s === "FALSE"))) && isOp(":", o + 1);
    }

    function statement() {
      const t = peek(), line = t.line;
      if (t.k === "kw") {
        switch (t.s) {
          case "DECLARE": {
            next();
            const names = [expectId("a variable name").s];
            while (isOp(",")) { next(); names.push(expectId("a variable name").s); }
            expectOp(":", "DECLARE needs a colon and a data type, as in DECLARE Total : INTEGER");
            if (isKw("ARRAY")) fail("Arrays come in a later set of kata.", line);
            const ty = next();
            if (!TYPES.includes(ty.s)) fail("The data type must be INTEGER, REAL, STRING, CHAR or BOOLEAN, not " + show(ty) + ".", ty.line);
            endOfStatement();
            return {s: "declare", names, type: ty.s, line};
          }
          case "CONSTANT": {
            next();
            const name = expectId("a constant name").s;
            if (isOp("=")) fail("A constant is given its value with ←: CONSTANT " + name + " ← value.", line);
            expectOp("←", "CONSTANT needs ← and a value");
            const value = expr();
            if (value.e !== "lit") fail("A constant's value must be a single value, such as 10 or \"Yes\".", line);
            endOfStatement();
            return {s: "constant", name, value, line};
          }
          case "INPUT": {
            next();
            const name = expectId("the variable to input into").s;
            if (isOp(",")) fail("INPUT takes one variable. Use one INPUT line for each.", line);
            endOfStatement();
            return {s: "input", name, line};
          }
          case "OUTPUT": {
            next();
            if (is("nl") || is("end")) fail("OUTPUT needs something to output.", line);
            const items = [expr()];
            while (isOp(",")) { next(); items.push(expr()); }
            endOfStatement();
            return {s: "output", items, line};
          }
          case "IF": {
            next();
            const cond = expr();
            skipNl();
            if (!isKw("THEN")) fail("IF needs THEN after the condition (on the same line or the next).", line);
            next();
            const yes = block(["ELSE", "ENDIF"], {word: "IF", close: "ENDIF", line});
            let no = [];
            if (isKw("ELSE")) { next(); no = block(["ENDIF"], {word: "IF", close: "ENDIF", line}); }
            expectKw("ENDIF");
            endOfStatement();
            return {s: "if", cond, yes, no, line};
          }
          case "CASE": {
            next();
            expectKw("OF", "CASE needs OF, as in CASE OF Choice");
            const name = expectId("the variable to check").s;
            endOfStatement();
            const arms = [];
            let other = null;
            for (;;) {
              skipNl();
              if (isKw("ENDCASE")) break;
              if (peek().k === "end") fail("CASE on line " + line + " has no ENDCASE.", line);
              if (isKw("OTHERWISE")) {
                const ol = next().line;
                if (isOp(":")) next();
                other = block(["ENDCASE"], {word: "CASE", close: "ENDCASE", line});
                if (!other.length) fail("OTHERWISE needs a statement after it.", ol);
                break;
              }
              if (!caseLabelAhead()) fail("Each line of a CASE starts with a value and a colon, such as 1 : OUTPUT \"One\". Found " + show(peek()) + ".", peek().line);
              const lab = primary();
              expectOp(":");
              const body = block(["OTHERWISE", "ENDCASE", "CASE-LABEL"], {word: "CASE", close: "ENDCASE", line});
              arms.push({label: lab, body});
            }
            expectKw("ENDCASE");
            endOfStatement();
            return {s: "case", name, arms, other, line};
          }
          case "FOR": {
            next();
            const name = expectId("the loop counter").s;
            if (isOp("=")) fail("A FOR loop starts its counter with ←: FOR " + name + " ← 1 TO 10.", line);
            expectOp("←", "FOR needs ← after the counter");
            const from = expr();
            expectKw("TO", "FOR needs TO, as in FOR Count ← 1 TO 10");
            const to = expr();
            let step = null;
            if (isKw("STEP")) { next(); step = expr(); }
            endOfStatement();
            const body = block(["NEXT"], {word: "FOR", close: "NEXT", line});
            const nl = next().line;
            if (is("id")) {
              const got = next().s;
              if (got !== name) fail("NEXT " + got + " closes the wrong loop: this FOR counts with " + name + ".", nl);
            }
            endOfStatement();
            return {s: "for", name, from, to, step, body, line};
          }
          case "WHILE": {
            next();
            const cond = expr();
            if (!isKw("DO")) fail("WHILE needs DO at the end of the line: WHILE condition DO.", line);
            next();
            endOfStatement();
            const body = block(["ENDWHILE"], {word: "WHILE", close: "ENDWHILE", line});
            next(); endOfStatement();
            return {s: "while", cond, body, line};
          }
          case "REPEAT": {
            next(); endOfStatement();
            const body = block(["UNTIL"], {word: "REPEAT", close: "UNTIL", line});
            next();
            const cond = expr();
            endOfStatement();
            return {s: "repeat", cond, body, line};
          }
          case "ELSE": case "ENDIF": fail(t.s + " with no IF to match it.", line); break;
          case "NEXT": fail("NEXT with no FOR to match it.", line); break;
          case "ENDWHILE": fail("ENDWHILE with no WHILE to match it.", line); break;
          case "UNTIL": fail("UNTIL with no REPEAT to match it.", line); break;
          case "ENDCASE": case "OTHERWISE": fail(t.s + " with no CASE to match it.", line); break;
          case "THEN": fail("THEN with no IF before it.", line); break;
          default:
            if (LATER.includes(t.s)) fail(t.s + " comes in a later set of kata.", line);
            fail(t.s + " cannot start a statement.", line);
        }
      }
      if (t.k === "id") {
        const name = next().s;
        if (isOp("=")) fail("Use ← to give a variable a value: " + name + " ← ... (type <- and it becomes ←).", line);
        if (isOp("←")) {
          next();
          const value = expr();
          endOfStatement();
          return {s: "assign", name, value, line};
        }
        if (isOp("(")) fail(name + " is not a library routine this course uses.", line);
        fail("A line that starts with " + name + " needs ← to give it a value.", line);
      }
      fail("A statement cannot start with " + show(t) + ".", line);
    }

    // expressions, lowest priority first: OR, AND, NOT, comparison, + -, * /, ^, unary -
    function expr() { return orE(); }
    function orE() { let a = andE(); while (isKw("OR")) { const l = next().line; a = {e: "bin", op: "OR", a, b: andE(), line: l}; } return a; }
    function andE() { let a = notE(); while (isKw("AND")) { const l = next().line; a = {e: "bin", op: "AND", a, b: notE(), line: l}; } return a; }
    function notE() { if (isKw("NOT")) { const l = next().line; return {e: "not", a: notE(), line: l}; } return cmpE(); }
    function cmpE() {
      let a = addE();
      while (peek().k === "op" && ["=", "<>", "<", ">", "<=", ">="].includes(peek().s)) {
        const t = next(); a = {e: "bin", op: t.s, a, b: addE(), line: t.line};
      }
      return a;
    }
    function addE() {
      let a = mulE();
      while (isOp("+") || isOp("-") || isOp("&")) { const t = next(); a = {e: "bin", op: t.s, a, b: mulE(), line: t.line}; }
      return a;
    }
    function mulE() {
      let a = powE();
      while (isOp("*") || isOp("/")) { const t = next(); a = {e: "bin", op: t.s, a, b: powE(), line: t.line}; }
      if (isKw("DIV") || isKw("MOD")) fail(peek().s + " is a library routine in 0478: write " + peek().s + "(a, b).", peek().line);
      return a;
    }
    function powE() {
      const a = unary();
      if (isOp("^")) { const t = next(); return {e: "bin", op: "^", a, b: powE(), line: t.line}; }
      return a;
    }
    function unary() {
      if (isOp("-")) { const l = next().line; return {e: "neg", a: unary(), line: l}; }
      if (isOp("+")) { next(); return unary(); }
      return primary();
    }
    function primary() {
      const t = peek(), line = t.line;
      if (t.k === "num") { next(); return {e: "lit", v: t.s.includes(".") ? {t: "REAL", v: parseFloat(t.s)} : {t: "INTEGER", v: parseInt(t.s, 10)}, line}; }
      if (t.k === "str") { next(); return {e: "lit", v: {t: "STRING", v: t.s}, line}; }
      if (t.k === "chr") { next(); return {e: "lit", v: {t: "CHAR", v: t.s}, line}; }
      if (t.k === "op" && t.s === "-" && peek(1).k === "num") { next(); const n = primary(); n.v = {t: n.v.t, v: -n.v.v}; return n; }
      if (isKw("TRUE") || isKw("FALSE")) { next(); return {e: "lit", v: {t: "BOOLEAN", v: t.s === "TRUE"}, line}; }
      if (isOp("(")) { next(); const a = expr(); expectOp(")", "A bracket is not closed"); return a; }
      if (t.k === "kw" && FUNCTIONS.includes(t.s)) {
        next();
        expectOp("(", t.s + " needs brackets, as in " + t.s + "(...)");
        const args = [];
        if (!isOp(")")) { args.push(expr()); while (isOp(",")) { next(); args.push(expr()); } }
        expectOp(")", "A bracket is not closed");
        return {e: "call", name: t.s, args, line};
      }
      if (t.k === "id") { next(); if (isOp("(")) fail(t.s + " is not a library routine this course uses.", line); return {e: "var", name: t.s, line}; }
      if (t.k === "kw" && LATER.includes(t.s)) fail(t.s + " comes in a later set of kata.", line);
      fail("Expected a value, but found " + show(t) + ".", line);
    }

    const prog = block([], null);
    return prog;
  }

  /* ------------------------------------------------------------------ values */
  const isNum = v => v.t === "INTEGER" || v.t === "REAL";
  const isText = v => v.t === "STRING" || v.t === "CHAR";
  function fmt(v) {
    if (v.t === "BOOLEAN") return v.v ? "TRUE" : "FALSE";
    if (v.t === "REAL") return Number.isInteger(v.v) ? v.v.toFixed(1) : String(v.v);
    return String(v.v);
  }
  function describe(v) { return v.t === "STRING" ? '"' + v.v + '"' : v.t === "CHAR" ? "'" + v.v + "'" : fmt(v); }
  // half away from zero, worked on the decimal digits so ROUND(2.675, 2) is 2.68
  function roundTo(x, places) {
    const s = x < 0 ? -1 : 1, a = Math.abs(x);
    return s * Number(Math.round(Number(a + "e" + places)) + "e-" + places);
  }

  /* ------------------------------------------------------------------ run */
  function exec(prog, opts) {
    const vars = Object.create(null);      // name -> {type: declared type or null, val, constant}
    const inputs = opts.inputs ? opts.inputs.slice() : null;
    const maxSteps = opts.maxSteps || 1000000;
    let out = "", steps = 0;

    function lookup(name, line) {
      const v = vars[name];
      if (v) return v;
      const near = Object.keys(vars).find(k => k.toLowerCase() === name.toLowerCase());
      if (near) fail(name + " is not the same name as " + near + ": names must match exactly, capitals too.", line);
      return null;
    }
    function get(name, line) {
      const v = lookup(name, line);
      if (!v) fail(name + " has not been given a value yet.", line);
      if (v.val === undefined) fail(name + " is declared but has not been given a value yet.", line);
      return v.val;
    }
    function fit(type, val, name, line) {
      if (!type || type === val.t) return val;
      if (type === "REAL" && val.t === "INTEGER") return {t: "REAL", v: val.v};
      if (type === "STRING" && val.t === "CHAR") return {t: "STRING", v: val.v};
      if (type === "CHAR" && val.t === "STRING" && val.v.length === 1) return {t: "CHAR", v: val.v};
      if (type === "INTEGER" && val.t === "REAL")
        fail(name + " is an INTEGER, so it cannot hold " + fmt(val) + ". Declare it REAL, or use ROUND or DIV.", line);
      fail(name + " is " + (/^[AEIOU]/.test(type) ? "an " : "a ") + type + ", so it cannot hold " + describe(val) + ".", line);
    }
    function set(name, val, line) {
      const v = lookup(name, line);
      if (v && v.constant) fail(name + " is a CONSTANT, so its value cannot change.", line);
      if (v) { v.val = fit(v.type, val, name, line); return; }
      vars[name] = {type: null, val, constant: false};
    }
    function readInput(name, line) {
      let raw;
      if (inputs) {
        if (!inputs.length) fail("The program asked for more inputs than this test types.", line);
        raw = String(inputs.shift());
      } else if (opts.ask) raw = String(opts.ask(name));
      else raw = String((root.prompt && root.prompt("INPUT " + name)) || "");
      const v = lookup(name, line), type = v ? v.type : null;
      if (v && v.constant) fail(name + " is a CONSTANT, so it cannot be input.", line);
      let val;
      const t = raw.trim();
      if (type === "INTEGER") {
        if (!/^[-+]?\d+$/.test(t)) fail(name + " is an INTEGER, but the input was " + JSON.stringify(raw) + ".", line);
        val = {t: "INTEGER", v: parseInt(t, 10)};
      } else if (type === "REAL") {
        if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) fail(name + " is a REAL, but the input was " + JSON.stringify(raw) + ".", line);
        val = {t: "REAL", v: parseFloat(t)};
      } else if (type === "BOOLEAN") {
        if (t !== "TRUE" && t !== "FALSE") fail(name + " is a BOOLEAN, so the input must be TRUE or FALSE, not " + JSON.stringify(raw) + ".", line);
        val = {t: "BOOLEAN", v: t === "TRUE"};
      } else if (type === "CHAR") {
        if (raw.length !== 1) fail(name + " is a CHAR, so the input must be one character, not " + JSON.stringify(raw) + ".", line);
        val = {t: "CHAR", v: raw};
      } else if (type === "STRING") val = {t: "STRING", v: raw};
      else if (/^[-+]?\d+$/.test(t)) val = {t: "INTEGER", v: parseInt(t, 10)};
      else if (/^[-+]?(\d+\.\d*|\.\d+)$/.test(t)) val = {t: "REAL", v: parseFloat(t)};
      else val = {t: "STRING", v: raw};
      if (v) v.val = val; else vars[name] = {type: null, val, constant: false};
    }

    function num(v, what, line) { if (!isNum(v)) fail(what + " needs a number, but got " + describe(v) + ".", line); return v.v; }
    function bool(v, what, line) { if (v.t !== "BOOLEAN") fail(what + " needs TRUE or FALSE, but got " + describe(v) + ".", line); return v.v; }
    function int(v, what, line) {
      if (v.t !== "INTEGER") fail(what + " needs whole numbers (INTEGER), but got " + describe(v) + ".", line);
      return v.v;
    }
    function arith(op, a, b, line) {
      const word = {"+": "Adding", "-": "Subtracting", "*": "Multiplying", "/": "Dividing", "^": "A power"}[op];
      if (op === "+" && isText(a) && isText(b)) return {t: "STRING", v: a.v + b.v};
      if (op === "+" && (isText(a) || isText(b)))
        fail("Cannot add text and a number: " + describe(a) + " + " + describe(b) + ". To join them in an OUTPUT, use a comma.", line);
      const x = num(a, word, line), y = num(b, word, line);
      const real = a.t === "REAL" || b.t === "REAL";
      if (op === "/") { if (y === 0) fail("Division by zero.", line); return {t: "REAL", v: x / y}; }
      if (op === "^") {
        const r = Math.pow(x, y);
        return {t: !real && y >= 0 ? "INTEGER" : "REAL", v: r};
      }
      const r = op === "+" ? x + y : op === "-" ? x - y : x * y;
      return {t: real ? "REAL" : "INTEGER", v: r};
    }
    function compare(op, a, b, line) {
      let x = a.v, y = b.v;
      if (isNum(a) && isNum(b)) { /* numbers */ }
      else if (isText(a) && isText(b)) { /* text, in character order */ }
      else if (a.t === "BOOLEAN" && b.t === "BOOLEAN" && (op === "=" || op === "<>")) { /* TRUE = TRUE */ }
      else fail("Cannot compare " + describe(a) + " with " + describe(b) + ": " + (isNum(a) !== isNum(b) ? "one is a number and one is not." : "they are different types."), line);
      const r = op === "=" ? x === y : op === "<>" ? x !== y : op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y;
      return {t: "BOOLEAN", v: r};
    }
    function call(name, args, line) {
      const want = {DIV: 2, MOD: 2, ROUND: 2, RANDOM: 0, LENGTH: 1, LCASE: 1, UCASE: 1, SUBSTRING: 3}[name];
      if (args.length !== want) fail(name + " takes " + (want === 0 ? "no values: " + name + "()" : want + " value" + (want > 1 ? "s" : "")) + ", not " + args.length + ".", line);
      switch (name) {
        case "DIV": case "MOD": {
          const a = int(args[0], name, line), b = int(args[1], name, line);
          if (b === 0) fail(name + " by zero.", line);
          const q = Math.trunc(a / b);     // the fractional part discarded
          return {t: "INTEGER", v: name === "DIV" ? q : a - b * q};
        }
        case "ROUND": {
          const x = num(args[0], "ROUND", line), p = int(args[1], "The places in ROUND", line);
          if (p < 0) fail("ROUND needs 0 or more decimal places.", line);
          const r = roundTo(x, p);
          return p === 0 ? {t: "INTEGER", v: r} : {t: "REAL", v: r};
        }
        case "RANDOM": return {t: "REAL", v: Math.random()};
        case "LENGTH": { if (!isText(args[0])) fail("LENGTH needs a STRING, but got " + describe(args[0]) + ".", line); return {t: "INTEGER", v: args[0].v.length}; }
        case "LCASE": case "UCASE": {
          if (!isText(args[0])) fail(name + " needs a STRING or CHAR, but got " + describe(args[0]) + ".", line);
          const s = name === "LCASE" ? args[0].v.toLowerCase() : args[0].v.toUpperCase();
          return {t: args[0].t, v: s};
        }
        case "SUBSTRING": {
          if (!isText(args[0])) fail("SUBSTRING needs a STRING first, but got " + describe(args[0]) + ".", line);
          const s = args[0].v, start = int(args[1], "SUBSTRING", line), len = int(args[2], "SUBSTRING", line);
          if (start < 1 || len < 0 || start + len - 1 > s.length)
            fail("SUBSTRING(" + describe(args[0]) + ", " + start + ", " + len + ") goes outside the string: it has " + s.length + " characters, counted from 1.", line);
          return {t: "STRING", v: s.substr(start - 1, len)};
        }
      }
    }
    function ev(e) {
      switch (e.e) {
        case "lit": return e.v;
        case "var": return get(e.name, e.line);
        case "neg": { const a = ev(e.a); num(a, "A minus sign", e.line); return {t: a.t, v: -a.v}; }
        case "not": return {t: "BOOLEAN", v: !bool(ev(e.a), "NOT", e.line)};
        case "call": return call(e.name, e.args.map(ev), e.line);
        case "bin": {
          if (e.op === "AND") return {t: "BOOLEAN", v: bool(ev(e.a), "AND", e.line) && bool(ev(e.b), "AND", e.line)};
          if (e.op === "OR") return {t: "BOOLEAN", v: bool(ev(e.a), "OR", e.line) || bool(ev(e.b), "OR", e.line)};
          const a = ev(e.a), b = ev(e.b);
          if (e.op === "&") {
            if (!isText(a) || !isText(b)) fail("& joins text, but got " + describe(a) + " & " + describe(b) + ".", e.line);
            return {t: "STRING", v: a.v + b.v};
          }
          if (["=", "<>", "<", ">", "<=", ">="].includes(e.op)) return compare(e.op, a, b, e.line);
          return arith(e.op, a, b, e.line);
        }
      }
    }
    function cond(e, what) { return bool(ev(e), what, e.line); }
    function tick(line) {
      if (++steps > maxSteps) fail("The program ran for more than " + maxSteps.toLocaleString("en-GB") + " steps, so it was stopped. Is there a loop that never ends?", line);
    }
    function emit(s) {
      out += s;
      if (out.length > 200000) fail("The program output more than 200,000 characters, so it was stopped.", null);
      if (opts.onOutput) opts.onOutput(out);
    }
    function runBlock(body) { for (const st of body) runStmt(st); }
    function runStmt(st) {
      tick(st.line);
      switch (st.s) {
        case "declare":
          st.names.forEach(n => {
            if (vars[n]) fail(n + " is already declared or used above this line.", st.line);
            vars[n] = {type: st.type, val: undefined, constant: false};
          });
          return;
        case "constant":
          if (vars[st.name]) fail(st.name + " is already declared or used above this line.", st.line);
          vars[st.name] = {type: st.value.v.t, val: st.value.v, constant: true};
          return;
        case "assign": set(st.name, ev(st.value), st.line); return;
        case "input": readInput(st.name, st.line); return;
        case "output": emit(st.items.map(e => fmt(ev(e))).join("") + "\n"); return;
        case "if": runBlock(cond(st.cond, "IF") ? st.yes : st.no); return;
        case "case": {
          const v = get(st.name, st.line);
          for (const arm of st.arms) {
            const l = arm.label.v;
            const same = (isNum(v) && isNum(l)) ? v.v === l.v : (isText(v) && isText(l)) ? v.v === l.v : (v.t === l.t && v.v === l.v);
            if (same) { runBlock(arm.body); return; }
          }
          if (st.other) runBlock(st.other);
          return;
        }
        case "for": {
          const from = ev(st.from), to = ev(st.to), step = st.step ? ev(st.step) : {t: "INTEGER", v: 1};
          num(from, "FOR", st.line); num(to, "FOR", st.line); num(step, "STEP", st.line);
          if (step.v === 0) fail("STEP 0 would never finish.", st.line);
          const real = from.t === "REAL" || step.t === "REAL";
          let c = from.v;
          for (;;) {
            if (step.v > 0 ? c > to.v : c < to.v) break;
            set(st.name, {t: real ? "REAL" : "INTEGER", v: c}, st.line);
            runBlock(st.body);
            tick(st.line);
            c = get(st.name, st.line).v + step.v;
          }
          return;
        }
        case "while": while (cond(st.cond, "WHILE")) { runBlock(st.body); tick(st.line); } return;
        case "repeat": do { runBlock(st.body); tick(st.line); } while (!cond(st.cond, "UNTIL")); return;
      }
    }

    let error = null;
    try { runBlock(prog); }
    catch (e) {
      if (!(e instanceof PseudoError)) throw e;
      error = {message: e.message, line: e.line};
    }
    return {out, error};
  }

  function run(src, opts) {
    opts = opts || {};
    let prog;
    try { prog = parse(lex(src)); }
    catch (e) {
      if (!(e instanceof PseudoError)) throw e;
      return {out: "", error: {message: e.message, line: e.line}};
    }
    return exec(prog, opts);
  }

  root.Pseudo0478 = {run, format: fmt, KEYWORDS, FUNCTIONS};
})(typeof window !== "undefined" ? window : this);

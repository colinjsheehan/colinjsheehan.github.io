/* LIVE CLIENT: the student side of the live lesson, shared by /live/ and /p4/ (10 Dec 2026).
   Pulled out of live/live.html so that any page can join the teacher's live grid with the
   same class word, name and PIN, and send the same record. Each page keeps its own screens;
   this file only talks to the script and keeps the sending loop.

   How it talks: one POST, Content-Type text/plain (no preflight), body {v: 1, live, ...}.
   See the LIVE section of handin_receiver/receiver.js. The only name ever sent is the first
   name the student tapped from the class list. The demo (tooling/live/build_demo.py) sets
   window.LIVE_API to talk to an in-page copy of the script instead.

   LiveClient.api(body)               one request; resolves to the script's JSON answer
   LiveClient.ready()                 true if this page can reach a script at all
   LiveClient.store                   get/set/del, keys "epsom-live:<k>" in localStorage
   LiveClient.device()                this browser's random device id (made once)
   LiveClient.join(word)              {ok, label, names, pins, locked} or {ok: false, error}
   LiveClient.claim(word, name, pin)  {ok} or {ok: false, error: pin|limit|nopin|taken|locked|...}
   LiveClient.CLAIM_MSG               what to tell the student for each refusal
   new LiveClient.Link(opts)          the sending loop; see below */
(function(){
  "use strict";
  /* Read when needed, not when this file loads: the site writes the address into the page,
     and it may come after this file's script tag. */
  function address(){ const h = window["HANDIN"]; return h && typeof h.url === "string" && h.url ? h.url : ""; }

  function ready(){ return !!address() || typeof window.LIVE_API === "function"; }

  function api(body){
    body = Object.assign({v: 1}, body);
    if (typeof window.LIVE_API === "function") return window.LIVE_API(body);
    const url = address();
    if (!url) return Promise.reject(new Error("no address"));
    const ctl = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctl) ctl.abort(); }, 15000);
    return fetch(url, {method: "POST", redirect: "follow", headers: {"Content-Type": "text/plain;charset=utf-8"},
      body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined})
      .then(r => r.json()).finally(() => clearTimeout(timer));
  }

  /* Only keys starting "epsom-live:" are written. */
  const store = {
    get(k, d){ try { const v = localStorage.getItem("epsom-live:" + k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } },
    set(k, v){ try { localStorage.setItem("epsom-live:" + k, JSON.stringify(v)); } catch(e){} },
    del(k){ try { localStorage.removeItem("epsom-live:" + k); } catch(e){} }
  };

  /* The device id is random, made once, and only tells the teacher's page that two devices
     are using one name. */
  function device(){
    let d = store.get("dev", "");
    if (!d){ d = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); store.set("dev", d); }
    return d;
  }

  function join(word){ return api({live: "join", word: word}); }
  function claim(word, name, pin){ return api({live: "claim", word: word, name: name, pin: pin || "", dev: device()}); }

  const CLAIM_MSG = {
    pin: "That PIN is not right.",
    limit: "Too many wrong PINs on this name. Put your hand up.",
    nopin: "You don't have a PIN yet. Put your hand up.",
    taken: "Someone is already using that name. If it is yours, put your hand up.",
    locked: "Your teacher has locked the names. Put your hand up."
  };

  /* THE SENDING LOOP. While live: every 5 s (the reply carries the teacher's messages and
     Pens down), and at once on kick(true). While not live: every 8 s (30 s when the page is
     hidden), only to learn when the teacher starts. One request at a time.
       opts.payload()    the record to send: {word, name, task, code, st}; dev is added here
       opts.active()     false stops sending (nobody has joined on this page)
       opts.isLive()     true while the teacher's session is open (sets the pace)
       opts.onSession(s) the script's session for this student: {open, task, pens, hints}
       opts.onGone()     the class word or name is no longer on the list: join again
       opts.onRemoved(e) the teacher sent this device back: removed|moved|claim|taken|locked
       opts.onNet(text)  "" when sending works, a short message after two failures */
  function Link(opts){
    this.o = opts; this.dirty = true; this.busy = false; this.timer = null; this.lastSent = 0; this.fails = 0;
  }
  Link.prototype.kick = function(now){
    const o = this.o, self = this;
    clearTimeout(this.timer);
    if (!o.active()) return;
    const wait = o.isLive() ? 5000 : (document.hidden ? 30000 : 8000);
    if (!now && Date.now() - this.lastSent < wait){ this.timer = setTimeout(() => self.kick(), 1000); return; }
    if (this.busy){ this.timer = setTimeout(() => self.kick(), 1000); return; }
    this.busy = true; this.lastSent = Date.now(); const was = this.dirty; this.dirty = false;
    const body = Object.assign({live: "push", dev: device()}, o.payload());
    api(body).then(r => {
      self.busy = false; self.fails = 0; if (o.onNet) o.onNet("");
      if (r && r.ok){ o.onSession(r.session || {open: false}); }
      else if (r && (r.error === "word" || r.error === "name")){ o.onGone(); }
      else if (r && /^(removed|moved|claim|taken|locked)$/.test(r.error)){ o.onRemoved(r.error); }
    }).catch(() => {
      self.busy = false; self.dirty = self.dirty || was; self.fails++;
      if (o.onNet) o.onNet(self.fails > 1 ? "Can't reach your teacher. Your work is still saved here." : "");
    }).finally(() => { if (o.active()){ clearTimeout(self.timer); self.timer = setTimeout(() => self.kick(), 1000); } });
  };
  Link.prototype.stop = function(){ clearTimeout(this.timer); this.timer = null; };

  /* AWAY AND PASTE. Away: the page is hidden, or the window loses focus (another window was
     clicked). Each time counts once; the time is added when they come back. stats() is the
     record being kept ({awayN, awayMs, pastes, pasteMax}); changed(kind) is called after each,
     with kind "away", "back" or "paste". */
  function watch(textarea, stats, changed, isModal){
    let away = null;
    const goAway = () => { const S = stats(); if (away == null && S && !(isModal && isModal())){ away = Date.now(); S.awayN++; changed("away"); } };
    const comeBack = () => { const S = stats(); if (away != null && S){ S.awayMs += Date.now() - away; away = null; changed("back"); } };
    document.addEventListener("visibilitychange", () => document.hidden ? goAway() : comeBack());
    window.addEventListener("blur", () => setTimeout(() => { if (!document.hasFocus()) goAway(); }, 0));
    window.addEventListener("focus", comeBack);
    if (textarea){
      textarea.addEventListener("paste", e => {
        const cd = e.clipboardData || window.clipboardData, t = cd ? cd.getData("text") : "";
        const lines = t ? t.replace(/\n+$/, "").split("\n").length : 0;
        const S = stats(); if (S && lines){ S.pastes++; S.pasteMax = Math.max(S.pasteMax, lines); changed("paste"); }
      });
      textarea.addEventListener("drop", () => { const S = stats(); if (S){ S.pastes++; changed("paste"); } });
    }
    return { awayNow: () => away != null, awaySince: () => away };
  }

  window.LiveClient = {api, ready, store, device, join, claim, CLAIM_MSG, Link, watch};
})();

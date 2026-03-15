/* ═══════════════════════════════════════════════
   PAGE//FAULT v3 — script.js
   anime.js powered interactions
═══════════════════════════════════════════════ */
'use strict';

const $ = id => document.getElementById(id);
const clamp = (v,lo,hi) => Math.max(lo, Math.min(hi, v));

/* ─────────────────────────────────────────────
   HERO — typewriter
───────────────────────────────────────────── */
(function heroTypewriter() {
  const el = $('hero-cmd');
  if (!el) return;
  const txt = 'load_module --mode interactive --depth full';
  let i = 0;
  const tick = () => {
    el.textContent = txt.slice(0, i++);
    if (i <= txt.length) setTimeout(tick, 48);
  };
  setTimeout(tick, 600);
})();

/* ─────────────────────────────────────────────
   SCROLL HELPERS
───────────────────────────────────────────── */
function scrollToSection(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior:'smooth', block:'start' });
}

/* ─────────────────────────────────────────────
   INTERSECTION — side nav + phase bar
───────────────────────────────────────────── */
const SECTIONS_ORDER = [
  'hero','virtual-memory','pages-frames','page-fault-cycle',
  'hypothesis','fifo','lru','opt','synthesis','simulator'
];
const PHASE_MAP = {
  'hero':'foundations','virtual-memory':'foundations','pages-frames':'foundations',
  'page-fault-cycle':'concepts','hypothesis':'algorithms',
  'fifo':'algorithms','lru':'algorithms','opt':'algorithms','synthesis':'algorithms',
  'simulator':'simulator'
};

const sectionObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const id = e.target.id;
    // side nav
    document.querySelectorAll('.snav-dot').forEach(d => {
      d.classList.toggle('active', d.dataset.section === id);
    });
    // phase bar
    const phase = PHASE_MAP[id];
    document.querySelectorAll('.phase-item').forEach(p => {
      p.classList.toggle('active', p.dataset.phase === phase);
    });
    // trigger section-specific entry animations
    triggerSectionEntry(id);
  });
}, { threshold: 0.3 });

SECTIONS_ORDER.forEach(id => {
  const el = document.getElementById(id);
  if (el) sectionObs.observe(el);
});

/* ─────────────────────────────────────────────
   SECTION ENTRY ANIMATIONS (anime.js)
───────────────────────────────────────────── */
const triggered = new Set();

function triggerSectionEntry(id) {
  if (triggered.has(id)) return;
  triggered.add(id);

  if (id === 'synthesis') animateSynthesisBars();
  if (id === 'fifo') animateBeladyBars();
}

function animateSynthesisBars() {
  const maxF = 9;
  const data = [
    { id:'sgv-fifo', val:9,  max:maxF },
    { id:'sgv-lru',  val:8,  max:maxF },
    { id:'sgv-opt',  val:6,  max:maxF },
  ];
  data.forEach(d => {
    const el = $(d.id);
    if (!el) return;
    anime({ targets:el, width:`${(d.val/d.max)*85}%`, duration:900, easing:'easeOutCubic', delay:200 });
  });
}

function animateBeladyBars() {
  setTimeout(() => {
    document.querySelectorAll('.ia-fill').forEach(el => {
      const t = el.dataset.target;
      if (t) anime({ targets:el, width:`${t}%`, duration:800, easing:'easeOutCubic' });
    });
  }, 400);
}

/* ─────────────────────────────────────────────
   VM LIVE DEMO
───────────────────────────────────────────── */
const VM_SEQUENCE = [
  { page:0, inRam:false, frame:0 },
  { page:1, inRam:false, frame:1 },
  { page:2, inRam:false, frame:2 },
  { page:0, inRam:true,  frame:0 },   // hit
  { page:3, inRam:false, frame:0, evicts:0 }, // fault, evict frame 0
  { page:1, inRam:true,  frame:1 },   // hit
  { page:4, inRam:false, frame:1, evicts:1 }, // fault, evict frame 1
];

const vmLiveDemo = (() => {
  let step = 0;
  // ram state: frame → page
  let ram = { 0:null, 1:null, 2:null };
  let hits = 0, faults = 0;
  let running = false;
  let autoTimer = null;

  function resetDisplay() {
    ram = {0:null,1:null,2:null};
    hits = 0; faults = 0; step = 0;
    [0,1,2].forEach(f => {
      const c = $(`vml-fr-${f}-c`);
      if (c) { c.textContent = '—'; c.classList.remove('loaded'); }
      const fr = $(`vml-fr-${f}`);
      if (fr) fr.className = 'vml-frame';
    });
    document.querySelectorAll('.vml-page').forEach(p => p.classList.remove('vml-active'));
    $('vml-hits').textContent = '0';
    $('vml-faults').textContent = '0';
    $('vml-req-page').textContent = '—';
    $('vml-status').textContent = 'Press PLAY to watch a process access pages one by one.';
    $('vml-disk-icon').classList.remove('disk-active');
    $('vm-play-btn').textContent = '▶ PLAY';
  }

  async function runStep(s) {
    const { page, inRam, frame, evicts } = s;
    const status = $('vml-status');

    // highlight the page being requested
    document.querySelectorAll('.vml-page').forEach(p => p.classList.remove('vml-active'));
    const pageEl = $(`vml-pg-${page}`);
    if (pageEl) {
      pageEl.classList.add('vml-active');
      anime({ targets:pageEl, scale:[1,1.08,1], duration:400, easing:'easeOutQuad' });
    }

    $('vml-req-page').textContent = page;

    if (inRam) {
      hits++;
      $('vml-hits').textContent = hits;
      const fr = $(`vml-fr-${frame}`);
      if (fr) {
        fr.className = 'vml-frame vml-hit';
        anime({ targets:fr, scale:[1,1.06,1], duration:350, easing:'easeOutQuad' });
        setTimeout(() => { if(fr) fr.className = 'vml-frame'; }, 700);
      }
      status.textContent = `Page ${page} is in RAM (Frame ${frame}). HIT — instant access.`;
    } else {
      faults++;
      $('vml-faults').textContent = faults;

      if (evicts !== undefined) {
        // eviction
        const evFr = $(`vml-fr-${evicts}`);
        if (evFr) {
          evFr.className = 'vml-frame vml-evict';
          anime({ targets:evFr, translateX:[0,-6,0], duration:300, easing:'easeOutQuad' });
          status.textContent = `Page ${page} not in RAM. Frame ${evicts} evicted. Loading from disk...`;
        }
        // disk flash
        $('vml-disk-icon').classList.add('disk-active');
        anime({ targets:'#vml-disk-icon', scale:[1,1.2,1], duration:500, easing:'easeOutQuad' });
        await new Promise(r => setTimeout(r, 600));
        $('vml-disk-icon').classList.remove('disk-active');

        // load into frame
        const evC = $(`vml-fr-${evicts}-c`);
        if (evC) { evC.textContent = `p${page}`; evC.classList.add('loaded'); }
        ram[evicts] = page;
        const evFr2 = $(`vml-fr-${evicts}`);
        if (evFr2) {
          evFr2.className = 'vml-frame vml-fault';
          anime({ targets:evFr2, scale:[1,1.05,1], duration:400, easing:'easeOutQuad' });
          setTimeout(() => { if(evFr2) evFr2.className = 'vml-frame'; }, 700);
        }
        status.textContent = `Page ${page} loaded into Frame ${evicts}. PAGE FAULT — disk read required.`;
      } else {
        // load into empty frame
        $('vml-disk-icon').classList.add('disk-active');
        anime({ targets:'#vml-disk-icon', scale:[1,1.2,1], duration:500, easing:'easeOutQuad' });
        await new Promise(r => setTimeout(r, 600));
        $('vml-disk-icon').classList.remove('disk-active');

        const c = $(`vml-fr-${frame}-c`);
        if (c) { c.textContent = `p${page}`; c.classList.add('loaded'); }
        ram[frame] = page;
        const fr = $(`vml-fr-${frame}`);
        if (fr) {
          fr.className = 'vml-frame vml-fault';
          anime({ targets:fr, scale:[1,1.05,1], duration:400, easing:'easeOutQuad' });
          setTimeout(() => { if(fr) fr.className = 'vml-frame'; }, 700);
        }
        status.textContent = `Page ${page} loaded into Frame ${frame}. PAGE FAULT — disk read required.`;
      }
    }
  }

  return {
    async step() {
      if (step >= VM_SEQUENCE.length) { resetDisplay(); return; }
      await runStep(VM_SEQUENCE[step]);
      step++;
      if (step >= VM_SEQUENCE.length) {
        $('vml-status').textContent = 'Sequence complete. RAM has 3 frames but the process has 5 pages. Notice the faults when RAM fills up.';
      }
    },
    async play() {
      if (running) { running = false; $('vm-play-btn').textContent = '▶ PLAY'; return; }
      running = true;
      $('vm-play-btn').textContent = '⏸ PAUSE';
      while (step < VM_SEQUENCE.length && running) {
        await this.step();
        await new Promise(r => setTimeout(r, 900));
      }
      running = false;
      $('vm-play-btn').textContent = '▶ PLAY';
    },
    reset() { running = false; resetDisplay(); }
  };
})();

/* ─────────────────────────────────────────────
   ADDRESS TRANSLATION ANIMATION
───────────────────────────────────────────── */
const addrAnim = (() => {
  let phase = 0;

  function reset() {
    phase = 0;
    ['aa-row-1','aa-row-2','aa-row-3'].forEach(id => {
      const el = $(id); if (el) { el.style.opacity = 0; el.style.transform = 'translateY(12px)'; }
    });
    const insight = $('aa-insight');
    if (insight) insight.classList.remove('visible');
    $('aa-play-btn').textContent = '▶ ANIMATE';
  }

  function play() {
    if (phase === 3) { reset(); return; }
    $('aa-play-btn').textContent = phase < 2 ? '▶ NEXT STEP' : '✓ DONE';

    const rows = ['aa-row-1','aa-row-2','aa-row-3'];
    const el = $(rows[phase]);
    if (!el) { phase++; return; }

    anime({
      targets: el,
      opacity: [0, 1],
      translateY: [12, 0],
      duration: 600,
      easing: 'easeOutCubic'
    });

    if (phase === 1) {
      // highlight the active pt row
      setTimeout(() => {
        anime({ targets:'#aa-pt-hit', backgroundColor:['rgba(57,255,110,0)', 'rgba(57,255,110,0.08)'], duration:500 });
      }, 400);
    }

    if (phase === 2) {
      setTimeout(() => {
        const insight = $('aa-insight');
        if (insight) insight.classList.add('visible');
        $('aa-play-btn').textContent = '↺ REPLAY';
      }, 700);
    }

    phase++;
  }

  return { play, reset };
})();

/* ─────────────────────────────────────────────
   PAGE FAULT CYCLE DEMO
───────────────────────────────────────────── */
const PFC = [
  {
    n:'①', t:'REFERENCE: Process executes "load M". CPU looks up page M in the page table — valid bit is ✗. Page not in RAM.',
    actor:'process', arrows:[],
    ptVal:'✗ invalid', ptCls:'text-fault',
    freeContent:'FREE', diskActive:true, step:1
  },
  {
    n:'②', t:'TRAP: CPU raises a page fault interrupt. Control transfers to the OS. The process is paused.',
    actor:'os', arrows:[1],
    ptVal:'✗ invalid', ptCls:'text-fault',
    freeContent:'FREE', diskActive:true, step:2
  },
  {
    n:'③', t:'FIND ON DISK: OS checks the backing store (disk/swap). It locates page M and initiates a read.',
    actor:'disk', arrows:[1,2,3],
    ptVal:'✗ invalid', ptCls:'text-fault',
    freeContent:'FREE', diskActive:true, step:3
  },
  {
    n:'④', t:'BRING IN PAGE: OS reads page M from disk into a free physical frame (Frame 2). This is the slow step.',
    actor:'ram', arrows:[2,3],
    ptVal:'✗ invalid', ptCls:'text-fault',
    freeContent:'← page M', diskActive:false, step:4
  },
  {
    n:'⑤', t:'UPDATE PAGE TABLE: OS sets the page table entry for p=M to frame 2, valid bit flipped to ✓.',
    actor:'os', arrows:[1],
    ptVal:'f=2 ✓', ptCls:'text-cyan',
    freeContent:'← page M', diskActive:false, step:5
  },
  {
    n:'⑥', t:'RESTART: OS resumes the process. The faulted instruction re-executes — this time it hits in RAM.',
    actor:'process', arrows:[],
    ptVal:'f=2 ✓', ptCls:'text-cyan',
    freeContent:'← page M', diskActive:false, step:6
  },
];

const pfcDemo = (() => {
  let cur = 0;

  function render() {
    $('pfc-counter') && ($('pfc-counter').textContent = `Step ${cur} / 6`);
    if (cur === 0) {
      $('pfc-desc-n').textContent = '—';
      $('pfc-desc-t').textContent = 'Press ▶ to step through the fault handling cycle.';
      document.querySelectorAll('.pfc-actor').forEach(a => { a.classList.remove('actor-active','actor-done'); });
      document.querySelectorAll('.pfc-flow-arrow').forEach(a => a.classList.remove('arrow-active'));
      document.querySelectorAll('.pfc-pill').forEach(p => p.classList.remove('pfc-active','pfc-done'));
      $('pf-pt-m-val').textContent = '✗'; $('pf-pt-m-val').className = 'text-fault';
      $('pf-free-content').textContent = 'FREE';
      $('pf-disk-m').classList.add('active-disk-row');
      return;
    }
    const s = PFC[cur-1];
    $('pfc-desc-n').textContent = s.n;
    $('pfc-desc-t').textContent = s.t;
    $('pf-pt-m-val').textContent = s.ptVal; $('pf-pt-m-val').className = s.ptCls;
    $('pf-free-content').textContent = s.freeContent;
    $('pf-disk-m').classList.toggle('active-disk-row', s.diskActive);

    // Actor highlights
    const actorMap = { process:'pf-process', os:'pf-os', ram:'pf-ram', disk:'pf-disk' };
    document.querySelectorAll('.pfc-actor').forEach(a => {
      const act = a.id;
      const isActive = actorMap[s.actor] === act;
      const isDone = cur > 1 && !isActive;
      a.classList.toggle('actor-active', isActive);
      a.classList.toggle('actor-done', isDone && !isActive);
      if (isActive) anime({ targets:a, scale:[1,1.03,1], duration:300, easing:'easeOutQuad' });
    });

    // Arrows
    ['pf-arrow-1','pf-arrow-2','pf-arrow-3'].forEach((id,i) => {
      const el = $(id);
      if (el) el.classList.toggle('arrow-active', s.arrows.includes(i+1));
    });

    // Pills
    document.querySelectorAll('.pfc-pill').forEach(p => {
      const st = parseInt(p.dataset.step);
      p.classList.toggle('pfc-active', st === cur);
      p.classList.toggle('pfc-done', st < cur);
    });

    anime({ targets:'#pfc-desc', opacity:[0.4,1], duration:300 });
  }

  return {
    next()  { if (cur < 6) { cur++; render(); } },
    prev()  { if (cur > 0) { cur--; render(); } },
    reset() { cur = 0; render(); },
  };
})();

/* ─────────────────────────────────────────────
   HYPOTHESIS CARD
───────────────────────────────────────────── */
const HYP_RESPONSES = {
  7: { correct:true,  msg:'Correct — that\'s FIFO. Evict the oldest page. Simple, but it ignores whether page 7 might be needed again soon.' },
  0: { correct:true,  msg:'That\'s LRU thinking. Page 0 was loaded second and hasn\'t been used recently — a sensible choice.' },
  1: { correct:false, msg:'Page 1 was just used. Keeping recently-used pages is the key insight of LRU — evicting pg 1 is the worst choice here.' },
};

window.hypChoose = function(page) {
  document.querySelectorAll('.hyp-btn').forEach(b => b.classList.remove('chosen'));
  const chosen = document.querySelector(`.hyp-btn[data-page="${page}"]`);
  if (chosen) {
    chosen.classList.add('chosen');
    anime({ targets:chosen, scale:[1,1.06,1], duration:300, easing:'easeOutQuad' });
  }
  const r = HYP_RESPONSES[page];
  const reveal = $('hyp-reveal');
  if (reveal && r) {
    reveal.textContent = r.msg;
    reveal.style.color = r.correct ? 'rgba(0,229,255,0.7)' : 'rgba(255,68,68,0.7)';
    anime({ targets:reveal, opacity:[0,1], translateY:[4,0], duration:400 });
  }
};

/* ─────────────────────────────────────────────
   FIFO MICRO ANIMATION
───────────────────────────────────────────── */
const fifoMicro = (() => {
  let played = false;
  return {
    play() {
      if (played) {
        // reset
        const pg0 = $('mq-p0'); if(pg0) { pg0.style.opacity=1; pg0.style.transform=''; }
        const lbl = $('mq-new-label'); if(lbl) lbl.style.opacity=1;
        $('mq-result').textContent = '';
        $('fifo-micro-btn').textContent = '▶ WATCH EVICTION';
        played = false; return;
      }
      played = true;
      $('fifo-micro-btn').textContent = '↺ REPLAY';
      const pg0 = $('mq-p0');
      if (!pg0) return;
      // flash new page label
      anime({ targets:'#mq-new-label', color:['rgba(255,68,68,0.5)','rgba(255,68,68,0.9)','rgba(255,68,68,0.5)'], duration:600, easing:'easeInOutQuad' });
      // evict pg 7 (oldest)
      setTimeout(() => {
        anime({
          targets: pg0,
          opacity: [1,0], translateX:[0,-40], scale:[1,0.8],
          duration:500, easing:'easeInCubic',
          complete() {
            $('mq-result').textContent = '→ pg 7 evicted (oldest). pg 2 loaded.';
            anime({ targets:'#mq-result', opacity:[0,1], duration:300 });
          }
        });
      }, 700);
    }
  };
})();

/* ─────────────────────────────────────────────
   LRU MICRO ANIMATION
───────────────────────────────────────────── */
const lruMicro = (() => {
  let played = false;
  return {
    play() {
      if (played) {
        const r0 = $('lru-r0'); if(r0) { r0.className='lru-rec-item lru-cold'; r0.style.opacity=1; }
        $('lru-micro-result').textContent = '';
        $('lru-micro-btn').textContent = '▶ WATCH EVICTION';
        played = false; return;
      }
      played = true;
      $('lru-micro-btn').textContent = '↺ REPLAY';
      const r0 = $('lru-r0');
      if (!r0) return;
      anime({ targets:r0, backgroundColor:['rgba(255,68,68,0.08)','rgba(255,68,68,0.25)'], duration:500, easing:'easeOutQuad' });
      setTimeout(() => {
        anime({
          targets: r0, opacity:[1,0], duration:450, easing:'easeInCubic',
          complete() {
            $('lru-micro-result').textContent = '→ pg 0 evicted (LRU, last used at t=1). pg 2 loaded.';
            anime({ targets:'#lru-micro-result', opacity:[0,1], duration:300 });
          }
        });
      }, 600);
    }
  };
})();

/* ─────────────────────────────────────────────
   OPT MICRO ANIMATION
───────────────────────────────────────────── */
const optMicro = (() => {
  let played = false;
  return {
    play() {
      if (played) {
        ['opt-fr-7','opt-fr-0','opt-fr-1'].forEach(id => {
          const el = $(id); if(el) el.classList.remove('evict-target');
        });
        $('opt-verdict').textContent = 'Evict pg 1 — never needed again.';
        $('opt-verdict').style.color = '';
        $('opt-micro-btn').textContent = '▶ WATCH DECISION';
        played = false; return;
      }
      played = true;
      $('opt-micro-btn').textContent = '↺ REPLAY';

      // animate distances appearing
      const dists = [
        { id:'opt-dist-7', txt:'next use: +4 steps', delay:0 },
        { id:'opt-dist-0', txt:'next use: +2 steps', delay:200 },
        { id:'opt-dist-1', txt:'next use: ∞ (never)', delay:400 },
      ];
      dists.forEach(d => {
        const el = $(d.id); if(!el) return;
        el.style.opacity = 0;
        setTimeout(() => anime({ targets:el, opacity:[0,1], duration:400 }), d.delay);
      });

      // highlight the evict target
      setTimeout(() => {
        const t = $('opt-fr-1');
        if (t) {
          t.classList.add('evict-target');
          anime({ targets:t, scale:[1,1.05,1], duration:400, easing:'easeOutQuad' });
        }
        const verdict = $('opt-verdict');
        if (verdict) {
          verdict.textContent = '→ Evict pg 1 — farthest future use (never). Optimal choice.';
          verdict.style.color = 'rgba(255,68,68,0.7)';
          anime({ targets:verdict, opacity:[0.4,1], duration:400 });
        }
      }, 800);
    }
  };
})();

/* ─────────────────────────────────────────────
   ALGORITHM ENGINE
───────────────────────────────────────────── */
function runAlgo(algo, ref, fc) {
  let frames = new Array(fc).fill(null);
  let queue = [];
  let faults = 0, hits = 0;
  const steps = [];

  ref.forEach((page, i) => {
    const inF = frames.includes(page);
    let evicted = null;
    if (inF) {
      hits++;
      if (algo === 'lru') { queue = queue.filter(p => p !== page); queue.push(page); }
    } else {
      faults++;
      const slot = frames.indexOf(null);
      if (slot !== -1) {
        frames = [...frames]; frames[slot] = page; queue.push(page);
      } else {
        if (algo === 'fifo') {
          evicted = queue[0]; queue.shift(); queue.push(page);
          frames = [...frames]; frames[frames.indexOf(evicted)] = page;
        } else if (algo === 'lru') {
          evicted = queue[0]; queue.shift(); queue.push(page);
          frames = [...frames]; frames[frames.indexOf(evicted)] = page;
        } else {
          const fut = frames.map(p => ({ p, d: (() => { const n=ref.slice(i+1).indexOf(p); return n===-1?Infinity:n; })() }));
          fut.sort((a,b) => b.d - a.d);
          evicted = fut[0].p;
          frames = [...frames]; frames[frames.indexOf(evicted)] = page;
          queue = frames.filter(p => p !== null);
        }
      }
    }
    steps.push({ step:i, page, hit:inF, fault:!inF, frames:[...frames], evicted, faults, hits });
  });
  return { steps, totalFaults:faults, totalHits:hits };
}

/* ─────────────────────────────────────────────
   TABLE STEPPER (step-through demos)
───────────────────────────────────────────── */
class TableStepper {
  constructor({ ref, fc, algo, ids }) {
    this.ref = ref; this.fc = fc; this.algo = algo; this.ids = ids;
    this.result = runAlgo(algo, ref, fc);
    this.cur = 0;
    this.autoTimer = null;
    this._build();
  }

  _build() {
    const { ref, fc, ids, result } = this;
    const n = ref.length;

    // ref row
    const rEl = $(ids.ref); rEl.innerHTML = '';
    ref.forEach((p,i) => {
      const c = document.createElement('div');
      c.className = 'tc tc-ref tc-done'; c.textContent = p; c.id = `${ids.ref}-r${i}`;
      rEl.appendChild(c);
    });

    // frame rows
    const frEl = $(ids.frameRows); frEl.innerHTML = '';
    for (let f = 0; f < fc; f++) {
      const row = document.createElement('div'); row.className = 'tb-frame-row';
      const lbl = document.createElement('div'); lbl.className = 'tb-frame-row-lbl'; lbl.textContent = `F${f}`;
      const cells = document.createElement('div'); cells.className = 'tb-frame-cells';
      for (let i = 0; i < n; i++) {
        const c = document.createElement('div');
        c.className = 'tc tc-empty'; c.id = `${ids.ref}-f${f}-c${i}`;
        cells.appendChild(c);
      }
      row.appendChild(lbl); row.appendChild(cells); frEl.appendChild(row);
    }

    // status row
    const stEl = $(ids.status); stEl.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div');
      c.className = 'tc tc-st-n'; c.id = `${ids.ref}-st${i}`;
      stEl.appendChild(c);
    }

    this._tick();
    this._updateStats(0,0);
  }

  _reveal(i) {
    const s = this.result.steps[i];
    const { ids, fc } = this;

    // ref cell
    if (i>0) { const prev=$(`${ids.ref}-r${i-1}`); if(prev){prev.classList.remove('tc-active');prev.classList.add('tc-done');} }
    const rc = $(`${ids.ref}-r${i}`);
    if (rc) { rc.classList.remove('tc-done'); rc.classList.add('tc-active'); }

    // frame cells
    for (let f = 0; f < fc; f++) {
      const c = $(`${ids.ref}-f${f}-c${i}`); if (!c) continue;
      const val = s.frames[f];
      c.textContent = val ?? '';
      c.className = 'tc';
      if (val === null) c.classList.add('tc-empty');
      else if (s.fault && val === s.page) {
        c.classList.add('tc-fault');
        anime({ targets:c, scale:[1,1.12,1], duration:300, easing:'easeOutQuad' });
      } else if (s.hit && val === s.page) {
        c.classList.add('tc-hit');
        anime({ targets:c, scale:[1,1.07,1], duration:250, easing:'easeOutQuad' });
      }
    }

    // status
    const st = $(`${ids.ref}-st${i}`);
    if (st) {
      st.className = 'tc';
      if (s.fault) { st.classList.add('tc-st-f'); st.textContent = 'F'; }
      else         { st.classList.add('tc-st-h'); st.textContent = 'H'; }
    }
  }

  _hide(i) {
    const { ids, fc } = this;
    for (let f = 0; f < fc; f++) {
      const c = $(`${ids.ref}-f${f}-c${i}`); if(c){c.className='tc tc-empty';c.textContent='';}
    }
    const rc = $(`${ids.ref}-r${i}`); if(rc){rc.className='tc tc-ref tc-done';}
    const st = $(`${ids.ref}-st${i}`); if(st){st.className='tc tc-st-n';st.textContent='';}
  }

  _tick() {
    const el = $(this.ids.counter);
    if (el) el.textContent = `${this.cur} / ${this.ref.length}`;
  }

  _updateStats(faults,hits) {
    const total = faults+hits;
    const fc=$( this.ids.faultCount); if(fc) fc.textContent=faults;
    const hc=$(this.ids.hitCount); if(hc) hc.textContent=hits;
    const hr=$(this.ids.hitRatio); if(hr) hr.textContent=total?`${((hits/total)*100).toFixed(1)}%`:'—';
  }

  next() {
    if (this.cur >= this.ref.length) return;
    this._reveal(this.cur);
    this.cur++;
    const s = this.result.steps[this.cur-1];
    this._updateStats(s.faults, s.hits);
    this._tick();
  }

  prev() {
    if (this.cur <= 0) return;
    this.cur--;
    this._hide(this.cur);
    if (this.cur > 0) {
      const prev = $(`${this.ids.ref}-r${this.cur-1}`);
      if (prev) { prev.classList.remove('tc-done'); prev.classList.add('tc-active'); }
    }
    const s = this.cur > 0 ? this.result.steps[this.cur-1] : null;
    this._updateStats(s?s.faults:0, s?s.hits:0);
    this._tick();
  }

  reset() {
    this.stopAuto();
    this.cur = 0;
    this._build();
    const btn = $(this.ids.autoBtn);
    if (btn) btn.classList.remove('active');
  }

  toggleAuto() {
    if (this.autoTimer) { this.stopAuto(); return; }
    const btn = $(this.ids.autoBtn); if(btn) btn.classList.add('active');
    const tick = () => {
      if (this.cur >= this.ref.length) { this.stopAuto(); return; }
      this.next();
      this.autoTimer = setTimeout(tick, 700);
    };
    this.autoTimer = setTimeout(tick, 300);
  }

  stopAuto() {
    clearTimeout(this.autoTimer); this.autoTimer = null;
    const btn = $(this.ids.autoBtn); if(btn) btn.classList.remove('active');
  }
}

const DEMO_REF = [7,0,1,2,0,3,0,4,2,3,0,3,2];
const DEMO_FC  = 3;

let fifoDemo, lruDemo, optDemo;

function buildDemos() {
  fifoDemo = new TableStepper({ ref:DEMO_REF, fc:DEMO_FC, algo:'fifo', ids:{ ref:'fifo-tb-ref', frameRows:'fifo-tb-frames', status:'fifo-tb-status', counter:'fifo-step-counter', faultCount:'fifo-fault-count', hitCount:'fifo-hit-count', hitRatio:'fifo-hit-ratio', autoBtn:'fifo-auto-btn' } });
  lruDemo  = new TableStepper({ ref:DEMO_REF, fc:DEMO_FC, algo:'lru',  ids:{ ref:'lru-tb-ref',  frameRows:'lru-tb-frames',  status:'lru-tb-status',  counter:'lru-step-counter',  faultCount:'lru-fault-count',  hitCount:'lru-hit-count',  hitRatio:'lru-hit-ratio',  autoBtn:'lru-auto-btn'  } });
  optDemo  = new TableStepper({ ref:DEMO_REF, fc:DEMO_FC, algo:'opt',  ids:{ ref:'opt-tb-ref',  frameRows:'opt-tb-frames',  status:'opt-tb-status',  counter:'opt-step-counter',  faultCount:'opt-fault-count',  hitCount:'opt-hit-count',  hitRatio:'opt-hit-ratio',  autoBtn:'opt-auto-btn'  } });
}

/* ─────────────────────────────────────────────
   SIMULATOR
───────────────────────────────────────────── */
let simFC = 3, simRunning = false, simStepState = null, simStepCursor = 0;

function changeFrames(d) { simFC = clamp(simFC+d,1,10); $('sim-frames-display').textContent=simFC; }

$('sim-speed') && $('sim-speed').addEventListener('input', () => {
  $('sim-speed-label').textContent = `${$('sim-speed').value}ms`;
});

function parseRef(s) {
  return s.trim().split(/\s+/).map(t => {
    const n=parseInt(t); if(isNaN(n)||n<0) throw new Error(`Bad: "${t}"`); return n;
  });
}

function buildSimTable(a, ref, fc, steps) {
  const n = ref.length;
  const rEl = $(`sim-${a}-ref`); rEl.innerHTML='';
  ref.forEach((p,i) => {
    const c=document.createElement('div'); c.className='stc'; c.textContent=p; c.id=`s${a}-r${i}`; rEl.appendChild(c);
  });
  const frEl = $(`sim-${a}-frames-rows`); frEl.innerHTML='';
  for (let f=0;f<fc;f++) {
    const row=document.createElement('div'); row.className='sim-tb-frame-row';
    const lbl=document.createElement('div'); lbl.className='sim-tb-frame-lbl'; lbl.textContent=`F${f}`;
    const cells=document.createElement('div'); cells.className='sim-tb-frame-cells';
    for (let i=0;i<n;i++) {
      const c=document.createElement('div'); c.className='stc'; c.id=`s${a}-f${f}-c${i}`; cells.appendChild(c);
    }
    row.appendChild(lbl); row.appendChild(cells); frEl.appendChild(row);
  }
  const stEl=$(`sim-${a}-status`); stEl.innerHTML='';
  for (let i=0;i<n;i++) {
    const c=document.createElement('div'); c.className='stc'; c.id=`s${a}-st${i}`; stEl.appendChild(c);
  }
}

function revealSimCell(a, i, steps, fc) {
  const s = steps[i];
  const rc=$(`s${a}-r${i}`); if(rc){rc.classList.add('sv'); rc.style.color='rgba(57,255,110,0.6)';}
  for (let f=0;f<fc;f++) {
    const c=$(`s${a}-f${f}-c${i}`); if(!c) continue;
    const val=s.frames[f]; c.textContent=val??''; c.classList.add('sv');
    if(val===null) c.classList.add('tc-empty');
    else if(s.fault&&val===s.page) c.classList.add('tc-fault');
    else if(s.hit&&val===s.page) c.classList.add('tc-hit');
  }
  const st=$(`s${a}-st${i}`); if(st){
    st.classList.add('sv');
    if(s.fault){st.classList.add('tc-st-f');st.textContent='F';}
    else{st.classList.add('tc-st-h');st.textContent='H';}
  }
}

function buildSimStats(a,result,ref) {
  const el=$(`sim-${a}-stats`); if(!el) return;
  const total=ref.length, hr=((result.totalHits/total)*100).toFixed(1);
  el.innerHTML=`<span>FAULTS <strong class="text-fault">${result.totalFaults}</strong></span><span>HITS <strong class="text-cyan">${result.totalHits}</strong></span><span>HIT RATIO <strong class="text-amber">${hr}%</strong></span>`;
}

function showSimResults(results, algos) {
  // badges
  const minF = Math.min(...algos.map(a=>results[a].totalFaults));
  algos.forEach(a => {
    const b=$(`sim-${a}-badge`); if(!b) return;
    if(results[a].totalFaults===minF){b.textContent='★ FEWEST FAULTS';b.className='sab-badge badge-win';}
    else{b.textContent=`+${results[a].totalFaults-minF} fault(s)`;b.className='sab-badge badge-lose';}
  });

  // winner
  const w=$('sim-winner'),wi=$('sim-winner-inner');
  const winners=algos.filter(a=>results[a].totalFaults===minF);
  const names={fifo:'FIFO',lru:'LRU',opt:'OPTIMAL'};
  const cls={fifo:'text-amber',lru:'text-cyan',opt:'text-opt'};
  wi.innerHTML = winners.length>1
    ? `TIE — ${winners.map(a=>`<span class="${cls[a]}">${names[a]}</span>`).join(' & ')} — ${minF} faults`
    : `★ WINNER: <span class="${cls[winners[0]]}">${names[winners[0]]}</span> — ${minF} faults`;
  w.classList.remove('hidden');

  // chart
  const area=$('sim-chart-area'), bars=$('sim-chart-bars');
  area.classList.remove('hidden'); bars.innerHTML='';
  const maxF=Math.max(...algos.map(a=>results[a].totalFaults),1);
  const col={fifo:{b:'rgba(255,184,0,0.3)',v:'var(--amber)'},lru:{b:'rgba(0,229,255,0.25)',v:'var(--cyan)'},opt:{b:'rgba(185,127,255,0.28)',v:'var(--opt)'}};
  algos.forEach(a => {
    const pct=results[a].totalFaults/maxF, h=Math.max(6,Math.round(pct*100));
    const g=document.createElement('div'); g.className='sbar-group';
    g.innerHTML=`<div class="sbar-fill" style="height:${h}px;background:${col[a].b};border:1px solid ${col[a].v};border-bottom:none;"><span class="sbar-val" style="color:${col[a].v}">${results[a].totalFaults}</span></div><span class="sbar-lbl" style="color:${col[a].v}">${names[a]}</span>`;
    bars.appendChild(g);
  });
  const names2={fifo:'FIFO',lru:'LRU',opt:'OPTIMAL'};
}

async function simRun() {
  if (simRunning) return;
  const err=$('sim-error'); err.classList.add('hidden');
  let ref; try { ref=parseRef($('sim-ref').value); } catch(e){ err.textContent=`⚠ ${e.message}`; err.classList.remove('hidden'); return; }
  if(!ref.length){err.textContent='⚠ Empty string.';err.classList.remove('hidden');return;}
  const doF=$('cb-fifo').checked, doL=$('cb-lru').checked, doO=$('cb-opt').checked;
  if(!doF&&!doL&&!doO){err.textContent='⚠ Select an algorithm.';err.classList.remove('hidden');return;}

  simRunning=true; $('sim-run-btn').textContent='⏳...'; $('sim-run-btn').disabled=true;
  $('sim-empty').classList.add('hidden');
  $('sim-winner').classList.add('hidden'); $('sim-chart-area').classList.add('hidden');

  const results={}, algos=[];
  if(doF){results.fifo=runAlgo('fifo',ref,simFC);algos.push('fifo');}
  if(doL){results.lru =runAlgo('lru', ref,simFC);algos.push('lru');}
  if(doO){results.opt =runAlgo('opt', ref,simFC);algos.push('opt');}

  $('sim-fifo-section').style.display=doF?'':'none';
  $('sim-lru-section').style.display =doL?'':'none';
  $('sim-opt-section').style.display =doO?'':'none';

  algos.forEach(a=>{buildSimTable(a,ref,simFC,results[a].steps);buildSimStats(a,results[a],ref);});
  $('sim-results').classList.remove('hidden');

  const speed=parseInt($('sim-speed').value);
  for(let i=0;i<ref.length;i++){
    await new Promise(r=>setTimeout(r,speed*0.38));
    algos.forEach(a=>revealSimCell(a,i,results[a].steps,simFC));
  }
  showSimResults(results,algos);
  simRunning=false; $('sim-run-btn').textContent='▶ RUN'; $('sim-run-btn').disabled=false;
}

function simStep() {
  const err=$('sim-error'); err.classList.add('hidden');
  if(!simStepState){
    let ref; try{ref=parseRef($('sim-ref').value);}catch(e){err.textContent=`⚠ ${e.message}`;err.classList.remove('hidden');return;}
    const doF=$('cb-fifo').checked,doL=$('cb-lru').checked,doO=$('cb-opt').checked;
    const results={},algos=[];
    if(doF){results.fifo=runAlgo('fifo',ref,simFC);algos.push('fifo');}
    if(doL){results.lru =runAlgo('lru', ref,simFC);algos.push('lru');}
    if(doO){results.opt =runAlgo('opt', ref,simFC);algos.push('opt');}
    $('sim-fifo-section').style.display=doF?'':'none';
    $('sim-lru-section').style.display =doL?'':'none';
    $('sim-opt-section').style.display =doO?'':'none';
    algos.forEach(a=>{buildSimTable(a,ref,simFC,results[a].steps);buildSimStats(a,results[a],ref);});
    $('sim-empty').classList.add('hidden'); $('sim-results').classList.remove('hidden');
    simStepState={results,ref,algos,fc:simFC}; simStepCursor=0;
  }
  const{results,ref,algos,fc}=simStepState;
  if(simStepCursor>=ref.length) return;
  algos.forEach(a=>revealSimCell(a,simStepCursor,results[a].steps,fc));
  simStepCursor++;
  if(simStepCursor>=ref.length) showSimResults(results,algos);
}

function simReset() {
  simRunning=false; simStepState=null; simStepCursor=0;
  $('sim-results').classList.add('hidden'); $('sim-empty').classList.remove('hidden');
  $('sim-winner').classList.add('hidden'); $('sim-chart-area').classList.add('hidden');
  $('sim-error').classList.add('hidden');
  $('sim-run-btn').textContent='▶ RUN'; $('sim-run-btn').disabled=false;
  ['fifo','lru','opt'].forEach(a=>{
    [$(`sim-${a}-ref`),$(`sim-${a}-frames-rows`),$(`sim-${a}-status`),$(`sim-${a}-stats`)].forEach(el=>{if(el)el.innerHTML='';});
    const b=$(`sim-${a}-badge`);if(b){b.textContent='';b.className='sab-badge';}
  });
}

/* ─────────────────────────────────────────────
   KEYBOARD SHORTCUTS
───────────────────────────────────────────── */
function visibleSection() {
  for (const id of ['fifo','lru','opt','page-fault-cycle','virtual-memory','simulator']) {
    const el=document.getElementById(id); if(!el) continue;
    const r=el.getBoundingClientRect();
    if(r.top<window.innerHeight*0.6&&r.bottom>0.2*window.innerHeight) return id;
  }
  return null;
}

document.addEventListener('keydown', e => {
  if(e.metaKey||e.ctrlKey||e.altKey) return;
  if(document.activeElement&&document.activeElement.tagName==='INPUT') return;
  const sec = visibleSection();
  if(sec==='fifo')              { if(e.key==='ArrowRight')fifoDemo.next(); if(e.key==='ArrowLeft')fifoDemo.prev(); }
  if(sec==='lru')               { if(e.key==='ArrowRight')lruDemo.next();  if(e.key==='ArrowLeft')lruDemo.prev();  }
  if(sec==='opt')               { if(e.key==='ArrowRight')optDemo.next();  if(e.key==='ArrowLeft')optDemo.prev();  }
  if(sec==='page-fault-cycle')  { if(e.key==='ArrowRight')pfcDemo.next();  if(e.key==='ArrowLeft')pfcDemo.prev();  }
  if(sec==='simulator'&&e.key==='Enter') simRun();
});

/* ─────────────────────────────────────────────
   INIT
───────────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', () => {
  buildDemos();
  pfcDemo.reset();
  // stagger hero content in
  anime({
    targets:'#hero-content > *',
    opacity:[0,1], translateY:[20,0],
    delay:anime.stagger(120, {start:300}),
    duration:700, easing:'easeOutCubic'
  });
});

/* ADAPT 5.0 — ADAPT Core, Comeback Arc, Hold-to-Charge & Pattern Sight
 * 100% original, copyright-safe, offline-first, zero-shame comeback engine.
 */
(function () {
  const V5_KEY = 'adapt_v5_core_v1';
  const STORE_KEY = 'adapt_app_v3';
  const COOLDOWN_MS = 60 * 1000;
  const HOLD_MS = 2400;

  const RANKS = [
    { name: 'Seed', min: 0 },
    { name: 'Spark', min: 100 },
    { name: 'Builder', min: 300 },
    { name: 'Flow', min: 650 },
    { name: 'Vanguard', min: 1200 },
    { name: 'Apex', min: 2200 }
  ];

  const STRATEGIES = {
    calm: {
      energy: 'Your tank is low, not broken. Shrink today’s piece to 2 minutes—showing up at 10% keeps the comeback alive.',
      focus: 'Put your phone face-down in another spot and run one 5-minute Ignition Sprint. Small clarity beats forcing 2 hours.',
      environment: 'Make the first move obvious: clear one square foot of space or set the tool out before you decide.',
      fear: 'You don’t need the whole staircase. Just snap in the very next piece—your current situation is not permanent.'
    },
    lockin: {
      energy: 'Low energy is normal. The old version of you waits to feel ready—give me 5 locked-in minutes and build momentum.',
      focus: 'Cut the noise. One 5-minute Ignition Sprint, zero switching, proof note after. No negotiation.',
      environment: 'If the room pulls you off track, change the room or leave it. Reset the setup in 30 seconds and go.',
      fear: 'Doubt loses when you take real reps. Shatter the hesitation and lock in one verified piece right now.'
    }
  };

  function loadV5() {
    try {
      const raw = localStorage.getItem(V5_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return {
      tone: 'calm',
      verifiedXp: 0,
      shards: 0,
      recoveryTokens: 1,
      lastVisit: Date.now(),
      lastVerifyAt: 0,
      comebackActive: false,
      lastBreakdown: '',
      reasons: { energy: 0, focus: 0, environment: 0, fear: 0 },
      activePiece: '5-minute Ignition Sprint'
    };
  }

  function saveV5(s) {
    try { localStorage.setItem(V5_KEY, JSON.stringify(s)); } catch {}
  }

  function getTotalXp() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return 0;
      const p = JSON.parse(raw);
      return Math.max(0, Number(p?.xp || p?.lifetimeStats?.totalXp || 0));
    } catch {
      return 0;
    }
  }

  function getRank(xp) {
    let cur = RANKS[0];
    for (const r of RANKS) {
      if (xp >= r.min) cur = r;
    }
    return cur.name;
  }

  function getTopPattern(reasons) {
    const entries = Object.entries(reasons || {}).filter(([, v]) => v > 0);
    if (!entries.length) return 'Log one setback below to unlock Pattern Sight.';
    entries.sort((a, b) => b[1] - a[1]);
    const [k, v] = entries[0];
    const map = {
      energy: `Energy is your #1 blocker (${v}x). Morning pieces will feel easier.`,
      focus: `Focus drift hits most (${v}x). Try 5-min Ignition Sprints before deep work.`,
      environment: `Environment trips you up most (${v}x). Pre-set your space the night before.`,
      fear: `Perfectionism/fear shows up most (${v}x). Use "Shrink It" to start smaller.`
    };
    return map[k] || 'Keep logging reps to sharpen Pattern Sight.';
  }

  function init() {
    if (document.getElementById('v5-dock')) return;

    const state = loadV5();
    const now = Date.now();
    if (state.lastVisit && now - state.lastVisit > 5 * 24 * 60 * 60 * 1000) {
      state.comebackActive = true;
    }
    state.lastVisit = now;
    saveV5(state);

    const dock = document.createElement('div');
    dock.id = 'v5-dock';
    dock.className = 'v5-dock';

    const coreBtn = document.createElement('button');
    coreBtn.type = 'button';
    coreBtn.className = 'v5-pill-btn v5-accent';
    coreBtn.textContent = 'ADAPT Core';

    const panel = document.createElement('div');
    panel.id = 'v5-panel';
    panel.className = 'v5-panel hidden';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'ADAPT Core 5.0');

    let holdTimer = null;
    let holdStart = 0;

    function render() {
      const s = loadV5();
      const totalXp = getTotalXp() + (s.verifiedXp || 0);
      const rank = getRank(totalXp);
      const cooldownLeft = Math.max(0, Math.ceil(((s.lastVerifyAt || 0) + COOLDOWN_MS - Date.now()) / 1000));

      panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong style="font-size:1rem;">ADAPT Core <span style="color:#00d4ff;">5.0</span></strong>
          <span class="v5-chip">${rank} · ${totalXp} XP</span>
        </div>
        <div class="v5-badge-row">
          <span class="v5-chip">Arc 1: The Ground Floor</span>
          <span class="v5-chip">Shards: ${s.shards || 0}</span>
          <span class="v5-chip">Recovery: ${s.recoveryTokens || 0}</span>
          ${s.comebackActive ? '<span class="v5-chip comeback">Comeback 2× XP Active</span>' : ''}
        </div>

        <div class="v5-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:0.86rem;">Next Verified Piece</strong>
            <button type="button" class="v5-tone-btn" id="v5-shrink-btn" style="padding:3px 8px;">Shrink It</button>
          </div>
          <div style="font-size:0.85rem;color:#bae6fd;margin-bottom:8px;" id="v5-piece-label">${(s.activePiece || '5-minute Ignition Sprint').replace(/</g, '&lt;')}</div>
          <input type="text" class="v5-proof-input" id="v5-proof-note" placeholder="3-word proof note (e.g. desk clear, wiped)" />
          <button type="button" class="v5-charge-btn" id="v5-charge-btn" ${cooldownLeft > 0 ? 'disabled' : ''}>
            <span class="v5-charge-fill" id="v5-charge-fill"></span>
            <span class="v5-charge-label" id="v5-charge-label">${cooldownLeft > 0 ? `Cooldown ${cooldownLeft}s — real reps only` : 'Hold 2.4s to Charge & Verify'}</span>
          </button>
        </div>

        <div class="v5-card">
          <strong style="font-size:0.86rem;">AI Adaptation Coach</strong>
          <div class="v5-tone-toggle">
            <button type="button" class="v5-tone-btn ${s.tone === 'calm' ? 'active' : ''}" data-tone="calm">Calm Rebuild</button>
            <button type="button" class="v5-tone-btn ${s.tone === 'lockin' ? 'active' : ''}" data-tone="lockin">Lock-In</button>
          </div>
          <div class="v5-muted">What got in the way? Tap to shatter &amp; rebuild:</div>
          <div class="v5-reason-grid">
            <button type="button" class="v5-reason-btn" data-reason="energy">Energy</button>
            <button type="button" class="v5-reason-btn" data-reason="focus">Focus Drift</button>
            <button type="button" class="v5-reason-btn" data-reason="environment">Environment</button>
            <button type="button" class="v5-reason-btn" data-reason="fear">Doubt / Fear</button>
          </div>
          ${s.lastBreakdown ? `<div class="v5-advice-box">${s.lastBreakdown}</div>` : ''}
        </div>

        <div class="v5-card" style="margin-bottom:0;">
          <strong style="font-size:0.84rem;">Pattern Sight</strong>
          <div class="v5-muted" style="margin-top:4px;">${getTopPattern(s.reasons)}</div>
        </div>
      `;

      panel.querySelectorAll('[data-tone]').forEach((b) => {
        b.addEventListener('click', () => {
          const cur = loadV5();
          cur.tone = b.dataset.tone;
          saveV5(cur);
          render();
        });
      });

      panel.querySelectorAll('[data-reason]').forEach((b) => {
        b.addEventListener('click', () => {
          const cur = loadV5();
          const r = b.dataset.reason;
          cur.reasons[r] = (cur.reasons[r] || 0) + 1;
          cur.lastBreakdown = STRATEGIES[cur.tone || 'calm'][r] || '';
          saveV5(cur);
          render();
        });
      });

      const shrinkBtn = panel.querySelector('#v5-shrink-btn');
      if (shrinkBtn) {
        shrinkBtn.addEventListener('click', () => {
          const cur = loadV5();
          cur.activePiece = '2-minute starter step (keep momentum alive)';
          saveV5(cur);
          render();
        });
      }

      const chargeBtn = panel.querySelector('#v5-charge-btn');
      const fill = panel.querySelector('#v5-charge-fill');
      const lbl = panel.querySelector('#v5-charge-label');
      if (chargeBtn && !chargeBtn.disabled) {
        const stopHold = () => {
          if (holdTimer) {
            clearInterval(holdTimer);
            holdTimer = null;
          }
          if (fill) fill.style.width = '0%';
        };
        const startHold = () => {
          const noteEl = panel.querySelector('#v5-proof-note');
          const words = (noteEl ? noteEl.value.trim() : '').split(/\s+/).filter(Boolean);
          if (words.length < 3) {
            if (lbl) lbl.textContent = 'Add a 3-word proof note first';
            return;
          }
          holdStart = Date.now();
          stopHold();
          holdTimer = setInterval(() => {
            const pct = Math.min(100, ((Date.now() - holdStart) / HOLD_MS) * 100);
            if (fill) fill.style.width = pct + '%';
            if (pct >= 100) {
              stopHold();
              const cur = loadV5();
              const mult = cur.comebackActive ? 2 : 1;
              cur.verifiedXp = (cur.verifiedXp || 0) + 30 * mult;
              cur.shards = (cur.shards || 0) + 1 * mult;
              cur.lastVerifyAt = Date.now();
              cur.comebackActive = false;
              cur.lastBreakdown = `Verified! +${30 * mult} XP & +${1 * mult} Shard locked in. Your next piece is closer.`;
              saveV5(cur);
              if (navigator.vibrate) navigator.vibrate([25, 30, 45]);
              render();
            }
          }, 40);
        };
        chargeBtn.addEventListener('pointerdown', startHold);
        chargeBtn.addEventListener('pointerup', stopHold);
        chargeBtn.addEventListener('pointerleave', stopHold);
        chargeBtn.addEventListener('pointercancel', stopHold);
      }
    }

    coreBtn.addEventListener('click', () => {
      panel.classList.toggle('hidden');
      if (!panel.classList.contains('hidden')) render();
    });

    dock.appendChild(coreBtn);
    document.body.appendChild(dock);
    document.body.appendChild(panel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

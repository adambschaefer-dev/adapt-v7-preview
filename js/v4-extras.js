/* ADAPT 4.0 — Progressive Unlock & Custom Reward Shop */
(function () {
  const TOOLS_KEY = 'adapt_v4_show_all_tools';
  const SHOP_KEY = 'adapt_v4_rewards_v1';
  const STORE_KEY = 'adapt_app_v3';

  function initProgressiveNav() {
    const subnav = document.getElementById('app-subnav');
    const btn = document.getElementById('toggle-all-tools-btn');
    if (!subnav || !btn) return;

    function apply(expanded) {
      subnav.classList.toggle('tools-expanded', expanded);
      btn.setAttribute('aria-pressed', expanded ? 'true' : 'false');
      btn.textContent = expanded ? 'Fewer tools –' : 'More tools +';
    }

    let expanded = false;
    try { expanded = localStorage.getItem(TOOLS_KEY) === '1'; } catch {}
    apply(expanded);

    btn.addEventListener('click', () => {
      expanded = !expanded;
      try { localStorage.setItem(TOOLS_KEY, expanded ? '1' : '0'); } catch {}
      apply(expanded);
    });
  }

  function loadShop() {
    try {
      const raw = localStorage.getItem(SHOP_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return {
      spent: 0,
      items: [
        { id: 'r1', title: 'Guilt-free episode', cost: 40 },
        { id: 'r2', title: 'Favorite coffee / treat', cost: 60 },
        { id: 'r3', title: '1 hour gaming', cost: 100 }
      ]
    };
  }

  function saveShop(shop) {
    try { localStorage.setItem(SHOP_KEY, JSON.stringify(shop)); } catch {}
  }

  function getTotalXp() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      return Math.max(0, Number(parsed?.xp || parsed?.lifetimeStats?.totalXp || 0));
    } catch {
      return 0;
    }
  }

  function initRewardShop() {
    if (document.getElementById('v4-shop-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'v4-shop-btn';
    btn.type = 'button';
    btn.className = 'v4-shop-btn';
    btn.textContent = 'Rewards';

    const panel = document.createElement('div');
    panel.id = 'v4-shop-panel';
    panel.className = 'v4-shop-panel hidden';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Custom Reward Shop');

    function render() {
      const shop = loadShop();
      const totalXp = getTotalXp();
      const balance = Math.max(0, totalXp - (shop.spent || 0));
      panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:0.95rem;">Reward Shop</strong>
          <span style="font-size:0.8rem;color:#7dd3fc;">${balance} XP available</span>
        </div>
        <div id="v4-shop-list">
          ${shop.items.map((it) => `
            <div class="v4-shop-row">
              <div>
                <div style="font-size:0.86rem;font-weight:500;">${it.title.replace(/</g, '&lt;')}</div>
                <div style="font-size:0.75rem;color:#94a3b8;">${it.cost} XP</div>
              </div>
              <button type="button" class="btn btn-sm ${balance >= it.cost ? 'btn-primary' : 'btn-ghost'}" data-redeem="${it.id}" ${balance < it.cost ? 'disabled' : ''}>Redeem</button>
            </div>
          `).join('')}
        </div>
        <form class="v4-shop-form" id="v4-shop-form">
          <input type="text" id="v4-shop-title" placeholder="New reward..." required style="flex:1;" />
          <input type="number" id="v4-shop-cost" placeholder="XP" min="5" value="50" required style="width:68px;" />
          <button type="submit" class="btn btn-primary btn-sm">Add</button>
        </form>
      `;

      panel.querySelectorAll('[data-redeem]').forEach((rb) => {
        rb.addEventListener('click', () => {
          const item = shop.items.find((x) => x.id === rb.dataset.redeem);
          if (!item) return;
          if (getTotalXp() - (shop.spent || 0) < item.cost) return;
          shop.spent = (shop.spent || 0) + item.cost;
          saveShop(shop);
          render();
        });
      });

      const form = panel.querySelector('#v4-shop-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const title = panel.querySelector('#v4-shop-title').value.trim();
          const cost = Math.max(5, Math.floor(Number(panel.querySelector('#v4-shop-cost').value) || 50));
          if (!title) return;
          shop.items.push({ id: 'r_' + Date.now(), title, cost });
          saveShop(shop);
          render();
        });
      }
    }

    btn.addEventListener('click', () => {
      panel.classList.toggle('hidden');
      if (!panel.classList.contains('hidden')) render();
    });

    document.body.appendChild(btn);
    document.body.appendChild(panel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProgressiveNav);
  } else {
    initProgressiveNav();
  }
})();

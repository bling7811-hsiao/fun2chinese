// ============================================================
// MUEDO E20Pro 銷售網站 — 前端邏輯
// ============================================================

// ---- 設定：這些數字改這裡就好 ----
const CONFIG = {
  BASE_PRICE: 3490,        // 原價
  FIRST_BUY_PRICE: 3141,   // 首購9折價（3490 * 0.9）
  PROMO_END: "2026-07-15T23:59:59+08:00", // 首購優惠倒數截止時間
};

// ---- 倒數計時 ----
function startCountdown() {
  const target = new Date(CONFIG.PROMO_END).getTime();
  const els = {
    d: document.getElementById("cd-d"),
    h: document.getElementById("cd-h"),
    m: document.getElementById("cd-m"),
    s: document.getElementById("cd-s"),
  };
  if (!els.d) return;

  function tick() {
    const now = Date.now();
    const diff = target - now;
    if (diff <= 0) {
      els.d.textContent = "00";
      els.h.textContent = "00";
      els.m.textContent = "00";
      els.s.textContent = "00";
      // 優惠已結束：可在此處切換頁面價格顯示為原價
      document.querySelectorAll(".hero-price, .nav-price, #order-total, #modal-total")
        .forEach(el => { /* 保留現況，實際上線建議由後端價格判斷是否仍在優惠期 */ });
      clearInterval(timer);
      return;
    }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    els.d.textContent = String(d).padStart(2, "0");
    els.h.textContent = String(h).padStart(2, "0");
    els.m.textContent = String(m).padStart(2, "0");
    els.s.textContent = String(s).padStart(2, "0");
  }
  tick();
  const timer = setInterval(tick, 1000);
}

// ---- 滾動淡入 + 聲波分隔線動畫 ----
function initReveal() {
  const targets = document.querySelectorAll(".reveal, .wave-divider");
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in-view");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.2 });
  targets.forEach(t => io.observe(t));
}

// ---- FAQ 手風琴 ----
function initFAQ() {
  document.querySelectorAll(".faq-item").forEach(item => {
    const btn = item.querySelector(".faq-q");
    btn.addEventListener("click", () => {
      const isOpen = item.classList.contains("open");
      document.querySelectorAll(".faq-item").forEach(i => i.classList.remove("open"));
      if (!isOpen) item.classList.add("open");
    });
  });
}

// ---- 加購配件計價 + 訂購總金額 ----
const state = { qty: 1, addons: new Map() };

function formatPrice(n) {
  return "$" + n.toLocaleString("zh-TW");
}

function calcTotal() {
  const addonTotal = Array.from(state.addons.values()).reduce((sum, a) => sum + a.price, 0);
  const total = CONFIG.FIRST_BUY_PRICE * state.qty + addonTotal;
  return { addonTotal, total };
}

function renderTotal() {
  const { addonTotal, total } = calcTotal();
  const orderTotalEl = document.getElementById("order-total");
  const modalTotalEl = document.getElementById("modal-total");
  const addonRow = document.getElementById("addon-summary-row");
  const addonAmt = document.getElementById("addon-summary-amt");
  const addonLabel = document.getElementById("addon-summary-label");

  if (orderTotalEl) orderTotalEl.textContent = formatPrice(total);
  if (modalTotalEl) modalTotalEl.textContent = formatPrice(total);

  if (addonTotal > 0) {
    addonRow.style.display = "flex";
    addonAmt.textContent = "+" + formatPrice(addonTotal);
    addonLabel.textContent = `加購配件 x${state.addons.size}`;
  } else if (addonRow) {
    addonRow.style.display = "none";
  }
}

function initQtyStepper() {
  const val = document.getElementById("qty-val");
  document.getElementById("qty-minus")?.addEventListener("click", () => {
    state.qty = Math.max(1, state.qty - 1);
    val.textContent = state.qty;
    renderTotal();
  });
  document.getElementById("qty-plus")?.addEventListener("click", () => {
    state.qty = Math.min(10, state.qty + 1);
    val.textContent = state.qty;
    renderTotal();
  });
}

function initAddons() {
  document.querySelectorAll("[data-addon]").forEach(card => {
    const checkbox = card.querySelector('input[type="checkbox"]');
    card.addEventListener("click", (e) => {
      if (e.target.tagName !== "INPUT") checkbox.checked = !checkbox.checked;
      const id = card.dataset.name;
      if (checkbox.checked) {
        card.classList.add("selected");
        state.addons.set(id, { name: id, price: Number(card.dataset.price) });
      } else {
        card.classList.remove("selected");
        state.addons.delete(id);
      }
      renderTotal();
    });
  });
}

// ---- 訂購 Modal ----
function initOrderModal() {
  const overlay = document.getElementById("order-modal");
  document.querySelectorAll("[data-open-order]").forEach(btn => {
    btn.addEventListener("click", () => {
      renderTotal();
      overlay.classList.add("open");
    });
  });
  document.querySelectorAll("[data-close-order]").forEach(btn => {
    btn.addEventListener("click", () => overlay.classList.remove("open"));
  });
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.classList.remove("open");
  });

  const form = document.getElementById("order-form");
  const errorEl = document.getElementById("modal-error");
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEl.classList.remove("show");

    const payload = {
      buyerName: document.getElementById("name").value,
      buyerPhone: document.getElementById("phone").value,
      buyerEmail: document.getElementById("email").value,
      buyerAddress: document.getElementById("address").value,
      qty: state.qty,
      addons: Array.from(state.addons.values()).map(addon => addon.name),
    };

    submitBtn.disabled = true;
    submitBtn.textContent = "送出中...";

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "訂單送出失敗");

      const { orderNumber, amount, bank } = result;

      form.innerHTML = `
        <div style="padding:12px 0">
          <div style="text-align:center;margin-bottom:20px">
            <div style="font-size:40px;margin-bottom:8px">✅</div>
            <h3 style="margin-bottom:6px">訂單已成立，請完成匯款</h3>
            <p class="lede" style="margin:0 auto">訂單編號 <strong>${orderNumber}</strong></p>
          </div>

          <div style="background:var(--paper-dim);border-radius:var(--radius-m);padding:20px;margin-bottom:16px">
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(0,0,0,.08)">
              <span style="color:var(--ink-soft);font-size:14px">銀行</span>
              <strong>${bank.name}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(0,0,0,.08)">
              <span style="color:var(--ink-soft);font-size:14px">銀行代碼</span>
              <strong style="font-family:var(--font-mono)">${bank.code}（總行 ${bank.headOfficeCode}）</strong>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid rgba(0,0,0,.08)">
              <span style="color:var(--ink-soft);font-size:14px">匯款帳號</span>
              <strong style="font-family:var(--font-mono);font-size:17px">${bank.accountNumber}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;padding:8px 0">
              <span style="color:var(--ink-soft);font-size:14px">應匯金額</span>
              <strong style="font-family:var(--font-mono);color:var(--alert);font-size:18px">${formatPrice(amount)}</strong>
            </div>
          </div>

          <p style="font-size:13px;color:var(--ink-soft);line-height:1.7">
            ⚠️ 匯款時請於「備註／轉帳附言」填上訂單編號 <strong>${orderNumber}</strong>，方便我們核對入帳。<br>
            完成匯款後，請保留匯款憑證，並將截圖傳送到客服信箱
            <a href="mailto:bling7811@gmail.com" style="color:var(--teal)">bling7811@gmail.com</a>
            以加速確認，我們確認入帳後將盡快安排出貨。
          </p>
        </div>`;
    } catch (err) {
      errorEl.textContent = err.message || "送出失敗，請確認網路連線後再試一次。";
      errorEl.classList.add("show");
      submitBtn.disabled = false;
      submitBtn.textContent = "送出訂單 →";
      console.error(err);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  startCountdown();
  initReveal();
  initFAQ();
  initQtyStepper();
  initAddons();
  initOrderModal();
  renderTotal();
});

// ============================================================
// MUEDO E20Pro 銷售網站 — 前端邏輯
// ============================================================

// ---- 設定：這些數字改這裡就好 ----
const CONFIG = {
  BASE_PRICE: 3490,        // 原價
  FIRST_BUY_PRICE: 3141,   // 首購9折價（3490 * 0.9）
  PROMO_END: "2026-07-21T23:59:59+08:00", // 2026/7/14 起重新倒數七天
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

// ---- 首購免費贈品 + 訂購總金額 ----
const FREE_ADDONS = ["音量增強耳擴組", "透明鏡框", "磁吸充電線", "高低鼻墊組"];
const state = {
  qty: 1,
  addons: new Map(FREE_ADDONS.map(name => [name, { name, price: 0 }])),
};

function formatPrice(n) {
  return "$" + n.toLocaleString("zh-TW");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;",
  })[character]);
}

function createOrderEmailLink(subject, order) {
  const body = [
    `訂單編號：${order.orderNumber || "待客服確認"}`,
    `姓名：${order.buyerName}`,
    `電話：${order.buyerPhone}`,
    `Email：${order.buyerEmail}`,
    `地址：${order.buyerAddress}`,
    `商品：MUEDO E20Pro 音樂太陽眼鏡 x${order.quantity}`,
    `贈品：${order.addons.join("、")}`,
    `金額：${formatPrice(order.amount)}`,
  ].join("\n");

  return `mailto:bling7811@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function calcTotal() {
  return CONFIG.FIRST_BUY_PRICE * state.qty;
}

function renderTotal() {
  const total = calcTotal();
  const orderTotalEl = document.getElementById("order-total");
  const modalTotalEl = document.getElementById("modal-total");
  const addonRow = document.getElementById("addon-summary-row");
  const addonAmt = document.getElementById("addon-summary-amt");
  const addonLabel = document.getElementById("addon-summary-label");

  if (orderTotalEl) orderTotalEl.textContent = formatPrice(total);
  if (modalTotalEl) modalTotalEl.textContent = formatPrice(total);

  if (state.addons.size > 0) {
    addonRow.style.display = "flex";
    addonAmt.textContent = "免費";
    addonLabel.textContent = `首購免費贈品 x${state.addons.size}`;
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

      const { orderNumber, amount, bank, order } = result;
      const confirmedOrder = {
        orderNumber,
        amount,
        buyerName: order?.buyerName || payload.buyerName,
        buyerPhone: order?.buyerPhone || payload.buyerPhone,
        buyerEmail: order?.buyerEmail || payload.buyerEmail,
        buyerAddress: order?.buyerAddress || payload.buyerAddress,
        quantity: order?.quantity || payload.qty,
        addons: order?.addons || payload.addons,
      };
      const backupMailLink = createOrderEmailLink(`MUEDO E20Pro 訂單－${orderNumber}`, confirmedOrder);
      const giftText = confirmedOrder.addons.join("、");

      form.innerHTML = `
        <div style="padding:12px 0">
          <div style="text-align:center;margin-bottom:20px">
            <div style="font-size:40px;margin-bottom:8px">✅</div>
            <h3 style="margin-bottom:6px">資料已同步，請完成匯款</h3>
            <p class="lede" style="margin:0 auto">訂單編號 <strong>${orderNumber}</strong></p>
          </div>

          <div class="confirmation-card">
            <div class="confirmation-card-title">訂單與收件資料</div>
            <dl class="confirmation-list">
              <div><dt>收件人</dt><dd>${escapeHtml(confirmedOrder.buyerName)}</dd></div>
              <div><dt>手機</dt><dd>${escapeHtml(confirmedOrder.buyerPhone)}</dd></div>
              <div><dt>Email</dt><dd>${escapeHtml(confirmedOrder.buyerEmail)}</dd></div>
              <div class="full"><dt>收件地址</dt><dd>${escapeHtml(confirmedOrder.buyerAddress)}</dd></div>
              <div><dt>商品數量</dt><dd>E20Pro × ${escapeHtml(confirmedOrder.quantity)}</dd></div>
              <div><dt>訂單金額</dt><dd>${formatPrice(amount)}</dd></div>
              <div class="full"><dt>首購贈品</dt><dd>${escapeHtml(giftText)}</dd></div>
            </dl>
          </div>

          <div style="background:var(--paper-dim);border-radius:var(--radius-m);padding:20px;margin-bottom:16px">
            <div style="font-weight:800;font-size:16px;margin-bottom:10px">LINE Bank 銀行帳戶</div>
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(0,0,0,.08)">
              <span style="color:var(--ink-soft);font-size:14px">銀行</span>
              <strong>LINE Bank ${bank.code} 連線商業銀行（總行 ${bank.headOfficeCode}）</strong>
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
          <a class="order-backup-link" href="${backupMailLink}">用 Email 備份這份訂單資料</a>
        </div>`;
    } catch (err) {
      const backupMailLink = createOrderEmailLink("MUEDO E20Pro 訂單資料補寄", {
        amount: CONFIG.FIRST_BUY_PRICE * payload.qty,
        buyerName: payload.buyerName,
        buyerPhone: payload.buyerPhone,
        buyerEmail: payload.buyerEmail,
        buyerAddress: payload.buyerAddress,
        quantity: payload.qty,
        addons: payload.addons,
      });
      errorEl.innerHTML = `${escapeHtml(err.message || "送出失敗，請確認網路連線後再試一次。")}<br>
        <a href="${backupMailLink}">若持續失敗，可用 Email 補寄訂單資料</a>`;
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
  initOrderModal();
  renderTotal();
});

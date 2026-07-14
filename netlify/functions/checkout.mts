import { getDatabase } from "@netlify/database";

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function createOrderNumber() {
  const timestamp = Date.now().toString().slice(-10);
  const random = crypto.randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase();
  return `E20P${timestamp}${random}`;
}

function getAddonPrices() {
  return new Map([
    ["音量增強耳擴組", 399],
    ["透明鏡框", 299],
    ["磁吸充電線", 199],
    ["高低鼻墊組", 149],
  ]);
}

export default async (request: Request) => {
  if (request.method !== "POST") {
    return jsonResponse({ error: "僅接受 POST 請求" }, 405);
  }

  try {
    const body = await request.json();
    const buyerName = String(body.buyerName || "").trim();
    const buyerPhone = String(body.buyerPhone || "").trim();
    const buyerEmail = String(body.buyerEmail || "").trim();
    const buyerAddress = String(body.buyerAddress || "").trim();
    const quantity = Number(body.qty);
    const requestedAddons = Array.isArray(body.addons) ? body.addons.map(String) : [];

    if (!buyerName || !/^09\d{8}$/.test(buyerPhone) || !/^\S+@\S+\.\S+$/.test(buyerEmail) || !buyerAddress) {
      return jsonResponse({ error: "請確認姓名、手機、Email 與地址皆填寫正確" }, 400);
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return jsonResponse({ error: "商品數量不正確" }, 400);
    }

    const addonPrices = getAddonPrices();
    if (requestedAddons.some((addon) => !addonPrices.has(addon))) {
      return jsonResponse({ error: "加購商品資料不正確" }, 400);
    }

    const uniqueAddons = [...new Set(requestedAddons)];
    const amount = 3141 * quantity + uniqueAddons.reduce((sum, addon) => sum + (addonPrices.get(addon) || 0), 0);
    const orderNumber = createOrderNumber();
    const itemName = [
      `MUEDO E20Pro 音樂太陽眼鏡 x${quantity}`,
      ...uniqueAddons.map((addon) => `${addon} x1`),
    ].join("#");

    const database = getDatabase();
    await database.sql`
      INSERT INTO orders (
        order_number, status, buyer_name, buyer_phone, buyer_email,
        buyer_address, quantity, addons, item_name, amount
      ) VALUES (
        ${orderNumber}, ${"待匯款確認"}, ${buyerName}, ${buyerPhone}, ${buyerEmail},
        ${buyerAddress}, ${quantity}, ${JSON.stringify(uniqueAddons)}::jsonb, ${itemName}, ${amount}
      )
    `;

    const sheetWebhookUrl = Netlify.env.get("GOOGLE_SHEET_WEBHOOK_URL");
    if (!sheetWebhookUrl) {
      return jsonResponse({ error: "訂單系統尚未完成 Google 試算表設定，請聯絡客服" }, 503);
    }

    const sheetResponse = await fetch(sheetWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchantTradeNo: orderNumber,
        status: "待匯款確認",
        buyerName,
        buyerPhone,
        buyerEmail,
        buyerAddress,
        itemName,
        amount,
      }),
    });

    const sheetResult = await sheetResponse.json().catch(() => null);
    if (!sheetResponse.ok || sheetResult?.result !== "ok") {
      return jsonResponse({ error: "訂單未能同步至 Google 試算表，請稍後再試" }, 502);
    }

    await database.sql`
      UPDATE orders SET sheet_synced = TRUE WHERE order_number = ${orderNumber}
    `;

    return jsonResponse({
      orderNumber,
      amount,
      bank: {
        name: "LINE Bank 連線商業銀行",
        code: "824",
        headOfficeCode: "6880",
        accountNumber: "111002603835",
      },
    });
  } catch (error) {
    console.error("建立訂單失敗", error);
    return jsonResponse({ error: "建立訂單失敗，請稍後再試" }, 500);
  }
};

export const config = {
  path: "/api/checkout",
};

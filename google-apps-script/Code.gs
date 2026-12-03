const TARGET_SPREADSHEET_ID = "1ouqQmbhAENDQ404xz2FKArzLNdb3YgL7pWPdkWmJEHU";
const HEADERS = [
  "時間",
  "訂單編號",
  "狀態",
  "姓名",
  "電話",
  "Email",
  "地址",
  "數量",
  "贈品",
  "商品",
  "金額",
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const data = JSON.parse(e.postData.contents || "{}");
    if (data.spreadsheetId !== TARGET_SPREADSHEET_ID || !data.merchantTradeNo) {
      return jsonResponse({ result: "error" });
    }

    const spreadsheet = SpreadsheetApp.openById(TARGET_SPREADSHEET_ID);
    const sheet = spreadsheet.getSheets()[0];

    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }

    const orderNumbers = sheet.getLastRow() > 1
      ? sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getDisplayValues().flat()
      : [];

    if (!orderNumbers.includes(String(data.merchantTradeNo))) {
      sheet.appendRow([
        data.submittedAt ? new Date(data.submittedAt) : new Date(),
        data.merchantTradeNo,
        data.status || "",
        data.buyerName || "",
        data.buyerPhone || "",
        data.buyerEmail || "",
        data.buyerAddress || "",
        data.quantity || "",
        Array.isArray(data.addons) ? data.addons.join("、") : "",
        data.itemName || "",
        data.amount || "",
      ]);
    }

    return jsonResponse({
      result: "ok",
      spreadsheetId: TARGET_SPREADSHEET_ID,
    });
  } catch (error) {
    console.error(error);
    return jsonResponse({ result: "error" });
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse(body) {
  return ContentService.createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}

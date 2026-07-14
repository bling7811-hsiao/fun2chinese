# MUEDO E20Pro 銷售網站

正式網址：`https://fun2chinese.netlify.app/`

## 訂單流程

1. 客戶填寫姓名、手機、Email 與收件地址。
2. `/api/checkout` 在後端重新計算商品金額，並將首購配件記錄為免費贈品。
3. 訂單先保存至 Netlify Database。
4. 訂單同步到指定的 Google 試算表。
5. 同步成功後，網頁顯示 LINE Bank 匯款資料與訂單編號。

若 Google 試算表同步失敗，網頁不會顯示匯款帳號，也不會向客戶顯示訂單已成立。

## Google 試算表設定

訂單必須寫入此試算表：

`https://docs.google.com/spreadsheets/d/1ouqQmbhAENDQ404xz2FKArzLNdb3YgL7pWPdkWmJEHU/edit?usp=sharing`

在該試算表依序操作：

1. 第一列建立欄位：`時間`、`訂單編號`、`狀態`、`姓名`、`電話`、`Email`、`地址`、`商品`、`金額`。
2. 開啟「擴充功能 → Apps Script」。
3. 貼上以下程式並部署為網頁應用程式，執行身分選擇自己，存取權限選擇所有人。

```javascript
function doPost(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = JSON.parse(e.postData.contents);

  sheet.appendRow([
    new Date(),
    data.merchantTradeNo || "",
    data.status || "",
    data.buyerName || "",
    data.buyerPhone || "",
    data.buyerEmail || "",
    data.buyerAddress || "",
    data.itemName || "",
    data.amount || "",
  ]);

  return ContentService.createTextOutput(JSON.stringify({ result: "ok" }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

4. 將部署後取得、以 `/exec` 結尾的網址設定為 Netlify 環境變數 `GOOGLE_SHEET_WEBHOOK_URL`。

```bash
netlify env:set GOOGLE_SHEET_WEBHOOK_URL "你的 Apps Script 網頁應用程式網址"
```

請勿把 Apps Script 網址直接放進前端 JavaScript 或提交到版本庫。

## 資料保存

Netlify 會在部署時自動套用 `netlify/database/migrations/` 的資料表 migration。訂單保存在 `orders` 表，並以 `sheet_synced` 記錄是否成功同步至 Google 試算表。

## 本機開發

```bash
npm install
/opt/buildhome/node-deps/node_modules/.bin/netlify dev --port 8889
```

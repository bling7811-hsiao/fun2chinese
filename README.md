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

1. 保留第一個工作表；工作表可以是空白，首次收到訂單時會自動建立欄位標題。
2. 開啟「擴充功能 → Apps Script」。
3. 將 `google-apps-script/Code.gs` 的內容貼入 Apps Script，並部署為網頁應用程式；執行身分選擇自己，存取權限選擇所有人。

4. 將部署後取得、以 `/exec` 結尾的網址設定為 Netlify 環境變數 `GOOGLE_SHEET_WEBHOOK_URL`。

```bash
netlify env:set GOOGLE_SHEET_WEBHOOK_URL "你的 Apps Script 網頁應用程式網址"
```

請勿把 Apps Script 網址直接放進前端 JavaScript 或提交到版本庫。

結帳函式會驗證 Apps Script 回傳的試算表 ID。只有確認訂單已寫入上述指定試算表後，網頁才會向客戶顯示訂單成立與 LINE Bank 匯款資料。

## 資料保存

Netlify 會在部署時自動套用 `netlify/database/migrations/` 的資料表 migration。訂單保存在 `orders` 表，並以 `sheet_synced` 記錄是否成功同步至 Google 試算表。

## 本機開發

```bash
npm install
/opt/buildhome/node-deps/node_modules/.bin/netlify dev --port 8889
```

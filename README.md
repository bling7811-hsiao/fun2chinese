# MUEDO E20Pro 銷售網站

台灣首發「MUEDO E20Pro 開放式聆聽音樂太陽眼鏡」銷售落地頁，含首購倒數優惠、加購配件計價、綠界科技 ECPay 金流串接、Google 試算表訂單記錄。

## 專案結構

```
muedo-website/
├── index.html                    全站唯一頁面（前端）
├── css/style.css                  設計系統
├── js/script.js                   倒數計時／加購計價／訂購 Modal／呼叫後端結帳
├── assets/                         圖片與影片素材
├── netlify.toml                    Netlify 設定（★ 現在用這個部署，最簡單）
├── netlify/functions/              後端程式碼（Netlify Functions，不用另外架伺服器）
│   ├── checkout.js                 建立綠界訂單 + 寫入 Google 試算表
│   ├── ecpay-notify.js             接收綠界付款結果通知
│   └── utils/ecpay.js              共用工具（簽章計算等）
└── server/                         【備用】傳統 Node.js/Express 後端，如果你不想用 Netlify Functions 可以改用這個
```

**現在只需要 Netlify 一個平台**，前端＋後端都在同一個地方部署，不用再另外開 Render。（`server/` 資料夾保留給想用傳統伺服器的人，一般不需要理它。）

---

## 一、用指令部署到 Netlify（推薦）

### 1. 安裝需要的工具
打開終端機（Mac：終端機 App；Windows：PowerShell），確認有裝 Node.js：
```bash
node -v
```
如果沒有，先去 [nodejs.org](https://nodejs.org) 下載安裝（選 LTS 版本）。

### 2. 安裝 Netlify CLI
```bash
npm install -g netlify-cli
```

### 3. 登入 Netlify
```bash
netlify login
```
會跳出瀏覽器要你登入/授權，按允許就好。

### 4. 進到網站資料夾，初始化專案
把這個 zip 解壓縮後，終端機切換到那個資料夾：
```bash
cd 你解壓縮的路徑/website
netlify init
```
會問你幾個問題：
- `Create & configure a new site` → 選這個（第一次部署）
- 選你的 Netlify 帳號 team
- Site name 可以自己取一個，或直接按 Enter 用隨機名稱
- Build command 留空，直接按 Enter
- Directory to deploy 打 `.`（一個點，代表目前資料夾）

### 5. 設定環境變數（金鑰、Google試算表網址）
```bash
netlify env:set MERCHANT_ID "你的綠界特店編號"
netlify env:set HASH_KEY "你的HashKey"
netlify env:set HASH_IV "你的HashIV"
netlify env:set ECPAY_API_URL "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5"
netlify env:set RETURN_URL "https://你的網站網址/api/ecpay/notify"
netlify env:set CLIENT_BACK_URL "https://你的網站網址/"
netlify env:set ORDER_RESULT_URL "https://你的網站網址/order-result.html"
netlify env:set GOOGLE_SHEET_WEBHOOK_URL "https://script.google.com/macros/s/你的ID/exec"
```
> `你的網站網址` 要等第 6 步部署完才會知道，可以先隨便填，等有正式網址後再用同樣指令覆蓋一次就好。

### 6. 正式部署
```bash
netlify deploy --prod
```
跑完會給你一個正式網址，例如 `https://muedo-e20pro.netlify.app`。

### 7. 回頭把網址填對
把第 5 步的 `RETURN_URL`、`CLIENT_BACK_URL`、`ORDER_RESULT_URL` 用剛剛拿到的正式網址重新 `netlify env:set` 一次，然後再跑一次 `netlify deploy --prod` 讓設定生效。

---

## 二、之後要改價格/文字，怎麼重新部署？

改完 `index.html` / `js/script.js` 等檔案後，在同一個資料夾下再跑一次：
```bash
netlify deploy --prod
```
就會更新上線，不用重新設定環境變數（除非你要改金鑰或試算表網址）。

---

## 三、測試綠界金流有沒有接通

先用 `.env.example` 裡預設的**測試環境**網址（`ECPAY_API_URL` 設定為 `payment-stage.ecpay.com.tw` 那個），用綠界測試信用卡試刷：
- 卡號：`4311-9522-2222-2222`
- 有效期限：任填未來日期，安全碼任填 3 碼

確認訂單、付款、Google 試算表都正常收到資料後，才把 `ECPAY_API_URL` 換成正式站 `payment.ecpay.com.tw`，同時金鑰也要換成綠界審核通過的正式版本。

---

## 四、Google 試算表怎麼接（訂單資料要跑去哪）

1. 開一個 Google 試算表，第一列打上欄位名稱：`時間` `訂單編號` `狀態` `姓名` `電話` `Email` `地址` `商品` `金額`
2. 上方選單 **擴充功能 → Apps Script**，貼上：
   ```javascript
   function doPost(e) {
     var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
     var data = JSON.parse(e.postData.contents);
     sheet.appendRow([
       new Date(), data.merchantTradeNo || "", data.status || "",
       data.buyerName || "", data.buyerPhone || "", data.buyerEmail || "",
       data.buyerAddress || "", data.itemName || "", data.amount || ""
     ]);
     return ContentService.createTextOutput(JSON.stringify({ result: "ok" }))
       .setMimeType(ContentService.MimeType.JSON);
   }
   ```
3. **部署 → 新增部署作業 → 網頁應用程式**，執行身分「我」，誰可以存取「所有人」，部署
4. 複製拿到的網址（結尾 `/exec`），用上面第 5 步的 `netlify env:set GOOGLE_SHEET_WEBHOOK_URL "..."` 設定進去

下單時會寫「待付款」一列，綠界確認付款後會再補一列「已付款」或「付款失敗」，同一個訂單編號可以對照。

**先手動測試這個網址能不能寫入試算表**（把網址換成你自己的）：
```bash
curl -X POST "你的Apps Script網址" \
  -H "Content-Type: application/json" \
  -d '{"merchantTradeNo":"TEST001","status":"測試","buyerName":"測試小明","buyerPhone":"0912345678","buyerEmail":"test@test.com","buyerAddress":"測試地址","itemName":"測試商品","amount":"100"}'
```
執行後回去看試算表，應該會多一列資料。沒有的話，通常是 Apps Script 部署時「誰可以存取」沒選「所有人」。

---

## 五、價格與活動邏輯，在這裡改

`js/script.js` 最上面的 `CONFIG`：
```js
const CONFIG = {
  BASE_PRICE: 3490,        // 原價
  FIRST_BUY_PRICE: 3141,   // 首購9折價
  PROMO_END: "2026-07-15T23:59:59+08:00", // 優惠倒數截止時間
  API_BASE: "/api",        // 現在用 Netlify Functions，不用改
};
```
加購配件價格在 `index.html` 裡的 `data-price` 屬性上。

⚠️ 優惠倒數歸零後，畫面上的價格數字不會自動跳回原價（避免被竄改，價格判斷建議交給後端），記得優惠期過了要手動把 `FIRST_BUY_PRICE` 改回 `3490` 再重新 `netlify deploy --prod`。

---

## 六、法規小提醒

- 頁面已標示 NCC 認證字號（CCAH26LP2640T0）與產品型號（E20Pro），這是藍牙商品上架的法定必填項目
- 建議跟總代理樂妍國際確認太陽眼鏡鏡片部分是否另外需要 BSMI 商品檢驗字軌，若有請一併補進頁面
- ECPay 收單需符合電子商務相關法規（例如七天猶豫期標示、定型化契約），正式上線前建議請教專業法律意見

## 七、還可以做，但沒有幫你做的事

- 正式資料庫（Google 試算表適合起步階段，訂單量大了建議換成真的資料庫）
- 會員系統／訂單查詢頁
- Email／簡訊通知（訂單成立、出貨通知）
- 物流串接（例如綠界物流、7-11 取貨）


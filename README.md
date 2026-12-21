# kangup.com 個人網站 v0

KANG 個人品牌網站。純 HTML／CSS／ES modules，無框架、無建置、無後端。

## 結構
- `index.html` 首頁（A2「街機機台」版型）
- `fpv/` FPV 作品集、`tools/` 工具區
- `fpv/notes/` 文章區（索引頁＋每篇一個資料夾；`notes.css` 文章專用樣式，不套像素風、用系統字型）；`fpv/notes/template/` 是文章模板（noindex、不進 sitemap）
- `css/style.css` 共用樣式（色彩用 CSS 變數）
- `js/select.js` 選角互動、`js/works.js` 讀 `data/works.json` 產生作品清單
- `assets/` 像素素材（自 `01_pixel-avatar/` 與 `03_website/assets/` 複製）
- `CNAME` 自訂網域 `kangup.com`

## 新增作品
編輯 `data/works.json`，不用改 HTML：
- `track` 只能是 `fpv`／`boxing`／`engineering`
- `featured: true` 的會出現在首頁 HIGH SCORES（依 `order` 排序，`order` 不可重複）
- `track: "fpv"` 的會出現在 `/fpv/`
- `thumb` 填相對網站根目錄的路徑（如 `assets/xxx.jpg`），空字串顯示「[縮圖待補]」

## 新增／更新作品（流程）
給 Claude Code 的素材只要三樣：**分類（fpv／boxing／engineering）＋ IG 連結 ＋ 一張影片截圖**。

1. Kang 在聊天中給：分類、IG 連結、一張影片截圖。
2. 規劃端裁好 960×540 縮圖（JPG，去掉 IG 介面圖示），放 `03_website/thumbs_inbox/`（這個資料夾之後才會建立）。
3. Claude Code：
   - 縮圖搬到 `assets/works/`（檔名不變）
   - **產生 `_sm` 小縮圖**：執行 `python3 make_thumb_sm.py`（腳本在 `03_website/` 下、不進 repo），為每張縮圖產生首頁用的 `xxx_sm.jpg`（192×108、JPEG 品質 80、不帶中繼資料）；檔名約定是「原檔名加 `_sm`」，`works.js` 依約定推導，`works.json` 不用多欄位。`/fpv/` 的卡片仍用原圖
   - `data/works.json` 新增一筆：`id`、`title`／`desc`（中文）、`title_en`／`desc_en`（英文）、`track`、`thumb`（`assets/works/xxx.jpg`）、`href`（IG 網址，**去掉 `?` 後面的追蹤參數**，只留 `https://www.instagram.com/reel/XXXX/` 或 `/p/XXXX/`）、`featured`、`order`。中英標題與說明由 Kang 確認
   - 要不要上首頁 HIGH SCORES 由 `featured`／`order` 決定（`order` 不可重複）
   - **新增中文內容後要跑 `python3 make_fonts.py`**（腳本在 `03_website/` 下、不進 repo）重新產生自架字型子集；`node --test` 會擋缺字
   - `node --test` 全過後 commit、push
4. 首頁只顯示 3 筆 `featured`；其他作品自動出現在 `/fpv/`（`track: "fpv"`；boxing、engineering 的分類頁之後再做）。
- 縮圖卡片會自動 `loading="lazy"`、帶 `width`／`height`，`alt` 是目前語言的標題。首頁 HIGH SCORES 用 `_sm` 小縮圖（為了首頁傳輸量 < 1.5 MiB），`/fpv/` 卡片用原圖。

### 待辦
- **Select Your Fighter 三機影片**（三台 GEPRC 共用一顆 O4 Pro）：還沒拍；拍好後用上面的流程新增一筆（原本 `works.json` 裡的 `select-your-fighter` 已被第 1 筆 `cinebot25-v2-flight` 取代）。

## 新增一篇文章（/fpv/notes/）
文章頁不載入 `style.css`、`i18n.js` 等站上檔案，只用 `fpv/notes/notes.css`，所以**不需要**跑 `make_fonts.py`，中文字不受字型子集限制。

1. **複製模板**：把 `fpv/notes/template/` 整個資料夾複製成 `fpv/notes/<文章代稱>/`（代稱用小寫英文與連字號，如 `why-props-matter`；網址會是 `/fpv/notes/why-props-matter/`）。**資料夾名稱不要用底線開頭**（GitHub Pages 會略過底線開頭的資料夾）。
2. **改 `<文章代稱>/index.html` 的這些欄位**：
   - `<title>`、`<meta name="description">`（一到兩句結論）
   - `og:title`、`og:description`、`twitter:title`、`twitter:description`（內容與上面一致）
   - `og:url`、`<link rel="canonical">`：改成 `https://kangup.com/fpv/notes/<文章代稱>/`
   - `article:published_time` 與頁面內 `<time datetime>`（格式 `YYYY-MM-DD`）
   - `<h1>`（問題句，整頁只能有一個）、「結論」段、各個 `<h2>` 內文、`English Summary`、`相關連結`
   - 若要自訂分享圖，改 `og:image`／`twitter:image`（預設用站上共用分享圖）
3. **拿掉 noindex**：刪掉 `<meta name="robots" content="noindex">` 那一行與它上面的註解。
4. **更新索引頁** `fpv/notes/index.html`：在 `<ul class="note-list">` 裡貼一筆（註解裡有範例，最新的放最上面），填日期、標題連結（`href="<文章代稱>/"`）、一句摘要；第一篇上線時，**同時刪掉**「第一篇準備中」那一行 `<p class="empty">`。
5. **更新 `sitemap.xml`**：在 `https://kangup.com/fpv/notes/` 那筆後面加一筆 `<url><loc>https://kangup.com/fpv/notes/<文章代稱>/</loc></url>`（只放 `loc`，文章區沒有英文版，不用 hreflang）。**模板頁（`/fpv/notes/template/`）永遠不進 sitemap、索引頁也不連到它。**
6. **檢查**：`node --test` 全過；用 375px 寬打開新文章，確認沒有水平捲軸；每頁只有一個 `<h1>`。
7. commit、經 Kang 同意後才 push。

## 本機預覽與測試
```
python3 -m http.server 8201 --bind 100.119.123.59
node --test
```
埠號 8201 已登記在 `~/Documents/claude工作區/PORTS.md`（個人品牌 8200–8299 區段）；不要用 8000（監造系統占用）。只綁 Tailscale IP，Tailscale 裝置可開 `http://100.119.123.59:8201/`（不要綁 0.0.0.0：http.server 會把 `.git/` 一起開放）。

所有路徑皆為相對路徑，可同時在 `kang666-hub.github.io/kangup/` 與 `kangup.com` 運作。
**例外：`404.html` 用根目錄絕對路徑**（`/css/…`），因為 GitHub Pages 會在任何深度的網址回傳它；所以這一頁只在 `kangup.com` 正常，在 `github.io/kangup/` 子路徑下樣式會壞。

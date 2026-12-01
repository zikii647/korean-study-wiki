# LLM Wiki 操作日誌（Log）

## [2026-11-30 22:44] ingest | 初始化韓文學習 LLM Wiki（L1~L6）
- **已讀取原始檔案**：
  - `韓文課本.pdf`（《高麗大學韓國語 1》第 1~6 課）
  - `韓文單字表L1~7_子齊製.xlsx`（L1~L6 分頁，共 230 個單字）
  - `07_發音教材_羅際任老師.pdf`（14 頁發音講義）
- **略過檔案**：`04_韓語課程學生請假規則.pdf`、`L7` 分頁
- **產出知識頁**：
  - `wiki/index.md`
  - `wiki/README.md`
  - `wiki/sources/pronunciation-guide.md`
  - `wiki/chapters/L1-self-introduction.md` ~ `L6-food.md`（共 6 章）
- **同步輸出網站資料**：`docs/data/chapters.js`

## [2026-12-01 18:22] deep-ingest | 全面深度補齊第 1~6 課教材內容
- **新增內容**：
  - 各課「課本語言小貼士（Language Tips）」
  - 動詞現在式/過去式變化表、數詞對照表、方位/食物/味道分類表
  - 附錄《聽力文本（듣기 대본）》與各課《閱讀短文（읽기）》全文及翻譯
  - 各課互動文法自測題（改編自課本練習題，共 18 題）
- **同步更新**：`wiki/chapters/L1~L6.md` 與 `docs/data/chapters.js`

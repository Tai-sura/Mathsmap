# 3D 眼球模擬器（HKDSE Physics × Biology）完整功能參考庫與防錯指南

> **用途**：本文件同時作為 **(1) 現有功能規格參考庫**、**(2) 歷次踩坑 Postmortem 紀錄** 與 **(3) AI Agent 開發／維護防錯守則**，可直接提供給任何接手開發、除錯或製作同類 3D STEM 互動模擬器的 AI Agent 閱讀。  
> **正式主程式**：[eye-v2.html](../eye-v2.html)（實測 `621,291 B` / `9,469` 行；本地與內測提交 `af6b226`）  
> **自動化驗證腳本**：[verify_v2.py](../scripts/verify_v2.py)（實測 `96,424 B` / `1,214` 行）  
> **推廣部署目標**：`UniPlusEducation/promotion-tools`（`main` 分支，最新推送 `edf7415`，目錄 `cross-topic/3d-eye-simulator/`；正式公開頁面：`https://www.unipluseducation.com/ai-learning/humaneyesoptics`）  
> **內測預覽環境（Staging）**：`Tai-sura/3D-eye-simulator`（`main` 分支，測試頁面：`https://tai-sura.github.io/3D-eye-simulator/eye-v2.html`）

---

## 一、系統架構與實測基準（Live Baseline）

| 項目 | 實測規格 / 路徑 | 說明 |
|---|---|---|
| **單檔前端應用** | [eye-v2.html](../eye-v2.html)（`621,291 B`、`9,469` 行） | 原生 ES5/ES6 IIFE + Three.js，內嵌 SVG favicon（0 個 `/favicon.ico` 404），無構建步驟、可直接內嵌 Squarespace iframe 或 Cloudflare Pages |
| **3D 解剖模型** | `assets/human_eye.glb`（`864,112 B`，Draco 壓縮） | 16 部件解剖級左眼 GLB（`+X` 為顳側、沿 `x=0` 矢狀剖視）；透過 `file://` 開啟時自動降級為程序幾何眼（`modelMode = 'simple'`） |
| **雙語導覽音訊** | `audio/tour_zh/*.mp3` + `audio/tour_en/*.mp3`（16 檔、合計 `2,874,898 B`） | 第 1–8 段獨立 MP3（粵語女聲／英語男聲），支援 HTTP `Range` 拖放跳秒與 `speechSynthesis` 離線退場 |
| **3D 引擎與擴充** | `vendor/three/three.js`（r169 CommonJS、`1,315,715 B`）、`vendor/three/three-addons.js` | 由 `three.cjs` 更名為 `.js` 以確保 `application/javascript` MIME 與壓縮；離線零外部 CDN |
| **預設首屏狀態** | 250 mm 近物 + `A = 4.0 D` + 視網膜清晰對焦 | 開啟呈現左側「晶狀體放大 / 瞳孔肌 / 成像清晰度」PiP 視窗、置中剖視 3D 眼球及下方 2D 光線圖，右側控制面板預設隱藏，角落附醫療免責聲明 |
| **URL 深連結參數** | `?lang=zh\|en`、`?mode=full\|physics\|concave\|biology\|anatomy\|quiz`、`?explode=0..100`、`?xray=1`、`?eye=...`、`?pcase=only\|bifocal`、`?u=far\|inf\|near\|80`、`?u_mm=...`、`?ho=`、`?a=`、`?pupil=`、`?light=`、`?corr=1`、`?auto_acc=1`、`?raymode=`、`?labels=0\|1`、`?panel=1\|0`、`?pip=1\|0`、`?pipmode=lens\|pupil\|view`、`?piporient=brain\|retina`、`?view=side\|iso\|lens\|front`、`?tour=1`、`?tstage=0..7` | 供 `site-check` 跨瀏覽器截圖、教師直接分享指定教案視角／3D 拆解態與 Playwright 自動化直達狀態 |
| **自動化觀測 API** | `window.__ready`、`window.__app`（含 `renderer`）、`window.__v2` | 提供狀態唯讀屬性（含 `eyeGhostOn`、`tour.mobFolded`、`anatomy`）、`setExplode`、`setAnatViewMode`、`setAnatEomVisible`、`toggleAnatPartHidden`、`setAnatIsolatedPart`、`selectAnatPart`、`getAnatDebug`、`setTourProgress`、`triggerTourAutoAdvance`、`simulateClick3d`、`getFoveaStats`、`getSpecDebug` 等供回歸驗證 |

---

## 二、現有全部功能與教學特色清單

### 1. 六大互動教學模式（`#modeTabs`）
1. **完整版（Full）**：整合解剖、視覺調節、瞳孔反射、視力缺陷矯正與物理薄透鏡雙欄對照。
2. **物理（Physics）**：聚焦物距 `u`、軸性眼模型（$n' = 1.336$、$L = 25 / 24 / 23\text{ mm}$）、`f` / `f′`、鏡片屈光度 $P = 1/f$、組合焦度 $1/f_l + 1/f_e$、未矯正遠近點虛像機制與雙焦眼鏡（Bifocal）。
3. **凹透鏡（Concave）**：專用 2D 發散透鏡實驗室（無 3D 眼球干擾），支援 `∞`、`>2f`、`2f`、`1.5f`、`f`、`<f` 區間與「恆成正立、縮小、同側虛像（$|v| \le |f|$）」驗證。
4. **生物（Biology）**：零計算直覺操作（`⚠ 未調節看近`、`看近 25 cm`、`看遠`、慢速 `0.5x–2.0x` 調節動畫）、雙病因切換（眼球過長/過短 vs 晶狀體過厚/過薄）、一鍵戴鏡動畫（`glassAnim`）、6 條眼外肌／23 個可點擊構造卡片及石原氏「74」色盲模擬。
5. **3D 解剖（Anatomy · 方案 2）**：對標 3D 人耳的三階段軸向拆解、X-Ray 外殼穿透與 16 項分區構造檢測儀；見 §2.7。
6. **自測（Quiz · 方案 A 浮動卡）**：見 §2.5。

### 2. 3D 解剖精細結構與光學系統
- **解剖級左眼模型**：
  - 完整 **6 條眼外肌**（4 直肌＋上斜肌＋下斜肌），剖視時自動隱藏對側肌群以免遮擋視網膜與黃斑。
  - **虹膜拮抗肌**：內圈橙色環狀肌（強光收縮縮瞳至 `2.2 mm`）＋外圈青綠放射狀肌（弱光收縮擴瞳至 `6.5 mm`），`Pupil_Backplate` 嚴格置於虹膜後方防遮擋。
  - **黃斑與盲點考點**：黃斑位於顳側 `+X` 約 `5°` 視軸上（「中央凹密集視錐、幾乎無視桿；DSE 口訣黃斑視錐為主」）；視神經出口具中央動靜脈紋理（盲點可成像但無感光細胞、不產生神經脈衝）。
  - **視覺調節動態誇張表現**：`A = 0–15 D` 連動晶狀體厚度非線性增加（含 0 D 虛線輪廓對比＋輪廓強調曲線）、睫狀體紅橙發光＋懸韌帶由拉緊青線轉為鬆弛波紋（並於 UI 明確註明「形態已誇張示意，真人增厚約 20–25%」及「`15 D` 為教學上限」）。
- **物理光路與矯正眼鏡**：
  - **統一雙模型區分**：頂／底欄與面板並排區分 **`2D 薄透鏡 (n=1)`** 與 **`3D 眼玻璃體 (n'=1.336)`** 像距，並設 `#s3ThinBadge` 免責；離焦狀態下弱化口訣卡片為「僅薄透鏡規律示意，非視網膜清晰」，虛像（$u < f$）時改顯示「無法聚焦於視網膜」。
  - **單焦與雙焦 3D 眼鏡**：近視凹透鏡（虛像成於未矯正遠點）、遠視／單純老花凸透鏡（虛像成於未矯正近點）、**Case 2 近視＋老花 3D 雙焦眼鏡（Bifocal）**（上區凹透鏡看遠 $\infty$、下區凸透鏡子片看近 `25 cm`）；未對焦點虛線延展至虛擬遠／近點，物箭咀統一綠色、虛像統一紫色虛線箭咀。

### 3. 2D 互動光路畫布與自由縮放視窗
- **互動 2D 畫布（`#stage2d`）**：HiDPI 像素清晰渲染（`setupHiDPICanvas` 乘 `devicePixelRatio`）、滑鼠滾輪縮放（雙擊重設）、直接拖曳綠色物箭咀改變物距 $u$ 與物高 $h_o$、`u` 區間按鈕（`∞`、`25 cm`、`>2f`、`2f`、`1.5f`、`f`、`<f`）＋ `cm/mm` 刻度、點物 O／箭咀物切換，以及 `Thin Lens` vs `Correction` 雙視角。
- **三頁簽浮動放大窗（`#lensPip`）**：`Lens`（晶狀體剖面＋睫狀肌／懸韌帶／虹膜圖解；「虛線：看遠」底部說明繪於不透明深色膠囊上，杜絕與懸韌帶／虹膜線段交叉遮字）、`Pupil`（環狀與放射狀肌圓環儀表）、`View / Clarity`（即時模擬視網膜清晰度與模糊圓直徑 `blur_mm`，支援「大腦正立 ⇄ 視網膜 180° 倒立」與紅綠色盲疊加預覽）。
- **手機工具列緊湊與零 404**：`@media (max-width:767px)` 與 `@media (max-width:400px)` 收緊 `#dock` 內距與字級，確保 `390 px` 下包含「重設」在內所有按鈕完整可觸；`eye-v2.html` 與 `index.html` 均內嵌 SVG favicon，零 404 請求。
- **自由介面佈局**：側欄寬度（`#sideResizeBar`）、上下分割比例（`#s2SplitBar`）、放大窗尺寸與位置皆可自由拖曳與雙擊重設，三面板可獨立隱藏與還原。

### 4. 八段雙語 3D 電影導覽系統（`#tourOverlay`）
- **8 段課綱編排與時間**：
  1. `1/8 總覽`（15s ZH / 14s EN）— 前 `p < 0.125`（約 1.8 秒）展示全構造標籤速覽後平滑淡出，轉入光線順行聚光接力。
  2. `2/8 角膜折射`（12s / 9s）— 雙幕對照「角膜固定 ~2/3 (+43 D)」vs「晶狀體微調 ~1/3」，附帶空氣→角膜／房水→晶狀體 $\Delta n$ 3D 徽章、折射法線／偏折角與「水底看物 $n=1.33$」一鍵失焦示範。
  3. `3/8 晶狀體調節`（16s / 14s）— `A = 0 → 4 D` 動態變厚對焦，聯動左側晶狀體 PiP。
  4. `4/8 瞳孔反射`（15s / 15s）— 正面強光縮瞳 ↔ 弱光擴瞳轉場，聯動瞳孔肌 PiP。
  5. `5/8 視網膜與色覺`（19s / 19s）— 去雜亂（關閉 15 個全域標籤），呈現石原氏 74 即時切換（正常／紅色盲／綠色盲）與大腦正像切換。
  6. `6/8 視力缺陷`（19s / 16s）— 三幕自動編舞（第 1 幕近視戴凹透鏡 → 第 2 幕遠視戴凸透鏡 → 第 3 幕 3/4 斜角展示雙焦鏡看遠↔看近），頂部自動停靠（`.top-dock`）完全避讓 `#stage2d`。
  7. `7/8 光線三定律`（17s / 18s）— 對稱 $u = 2f$（`36 mm`）逐條開啟紅線 `Rule 1 (//→F′)`、綠線 `Rule 2 (O/N)`、橙線 `Rule 3 (F→//)` 與三線交會，附單線檢視捷徑與 **眼球半透明淡化（Ghost Eyeball）** 切換。
     - **眼球淡化（Ghost Eyeball · 方案 B）原因與效果**：
       - **教學原因**：第 7 段故意把物放在對稱位置 $u = 2f$（`36 mm`），使凸透鏡三條主光線交會於視網膜後方的 $2F′$（大於眼軸 `L = 24 mm`）。若講解 Rule 1–3 時保持不透明全眼球與視網膜對焦提示，學生會誤以為「光線聚焦在視網膜後面也能看清」；因此於逐條講解三定律期間淡化外圍眼球組織，讓視線集中於晶狀體與三條光線的幾何規則，再於三線交會時回復實心全眼球回顧。
       - **技術實作與視覺層次**：以布林態 `eyeGhostOn` 搭配 `ghostMatOrig`（`WeakMap` 記錄每個材質原本的 `{ transparent, opacity, depthWrite }`），由 `applyEyeGhostLook()` / `applyMeshGhost()` 同時套用至 16 部件 GLB 眼與程序降級幾何眼：
         - **晶狀體（`lens`）**：保持主角可見度（`opacity >= 0.58`、`depthWrite = false`）。
         - **角膜（`cornea`）**：保留柔和輪廓（`opacity >= 0.30`、`depthWrite = false`）。
         - **視網膜／虹膜／鞏膜／視神經（`retina`/`iris`/`sclera`/`nerve`）**：依原透明度乘以 `0.12`（夾於 `0.04–0.14`、`depthWrite = false`）；其餘眼外肌與血管再乘以 `0.06` 退為虛影參考；同時在 `ghostActive` 時隱藏 `blurDisc` 與 `defocusLine`，避免散焦盤誤導定律講解。
       - **自動編舞與防衛清除**：進入 Stage 7 時（非 instant `p < 0.86` ZH / `0.91` EN）與單擊 `Rule 1`/`2`/`3` 按鈕自動開啟 `eyeGhostOn = true`；進入「三線齊開全眼球回顧（`all`）」立即還原全不透明眼球並顯示完整光學交互；另提供「淡化眼球（專注透鏡）／顯示全眼球」手動切換鈕（`data-tact="rule-ghost"`）。在 `setTourStage()`、`setModeCore()`、`resetAll()` 與 `stopTour()` 強制重設 `eyeGhostOn = false` 並還原 `ghostMatOrig`，杜絕跨段或離場殘留透明眼。
  8. `8/8 放大縮小與反轉`（23s / 23s）— `∞ → >2f → 2f → f–2f → f → <f` 動態掃描，跨 $F$ 後紫色四性質全反轉橫幅強調，並附直達自測按鈕。
- **語音同步三重聚光標示（Spotlight System）**：
  - **發光聚光膠囊與引線（`#tourSpotLayer`）**：依當前旁白進度每次只顯示 1–2 個結構名稱與動作副標，並自動避讓 `#tourOverlay`、`#lensPip`、`#stage2d` 與 3D 光學標籤。
  - **3D 空間雙層脈衝光環（`tourSpotRings`）**：於器官／眼鏡／光軸焦點實時朝向鏡頭脈衝擴散。
  - **呼吸式發光與關鍵詞對比**：支援多器官陣列高亮（`ids`）與呼吸脈動，字幕區未啟動關鍵詞自動降為低對比灰階，鎖定當前講解詞。
- **可拖拉 8 章節時間軸（`#tourProgTrack`）與播放控制**：
  - 全程進度即時追蹤、7 條章節分隔線、滑鼠懸停章節預覽氣泡（`段名 · mm:ss`）。
  - 跨段拖放即時靜音舊音檔並切換 `tourAudioMeta` 至目標段 MP3 且等待 `loadedmetadata` 先定位再出聲（不閃播 `0:00`）。
  - 中／英文播放至第 8 段結尾時自動停止並將播放鈕轉為「↺ 重播／↺ Replay」，不自動重播回第 1 段；`Escape` 與結束按鈕透過 `tourSnapshot` 完整還原進入導覽前的眼型／視角／縮放狀態。

### 5. 方案 A 浮動自測系統（`#quizOverlay`）
- **無暗幕底部寬版浮動卡**：保留 3D 眼球完全高亮與自由旋轉點擊，並可拖拉卡片與自動避開下直肌取景。
- **雙題庫與雙語 DSE 科目標籤（`#quizLoTag`）**：8 題「點擊 3D 器官結構（`/ 8`）」＋ 10 題「3D 情境選擇題（2×2 網格、`/ 10`）」，每題標註 `Bio`、`Phy` 或 `Bio × Phy 跨科`。
- **完整評核體驗**：獨立作答狀態陣列 `quizState`（杜絕計分溢位）、可跳題圓點進度條 `#quizDots`、「← 上一題 / 下一題 / 查看成績」、自測時隱藏底部 `#examBanner` 防劇透、成績總結頁 `#quizSummary`（含得分百分比與點擊題目回跳 3D 情景複習），以及 `quizSnapshot` 關閉／`Esc` 狀態還原。

### 6. 手機影院導覽模式（`≤ 767 px`，方案 A 精簡版安排）
- **設計背景**：針對手機或 Squarespace 內嵌窄框（實測 `390×580 px`）過往在導覽時會同時堆疊 `#topBar`＋`#dock`＋雙語 6 行字幕＋多行 pills＋第 6–8 段 5 排 `#stage2d` 控制列，導致 3D 眼球被完全擠出畫面與標籤擁擠重疊。所有規則嚴格限定在 `@media (max-width:767px)` 與 `window.innerWidth <= 767`，對桌面／iPad（`>= 768 px`）零影響。
- **四大精簡機制**：
  1. **沉浸式外框收起**：`body.tour-active` 於 `≤ 767 px` 自動隱藏 `#topBar`、`#dock`、`#btnShow2dFloat`、`#btnShowSideFloat` 與 `#tourDragHandle`；若第 3–5 段顯示 `#lensPip`，自動上移至左上角精巧尺寸（`top: 8px; left: 8px; width: 156px`），把中央空間完整讓給 3D 眼球。
  2. **底置緊湊單語導覽卡 ＋ 一鍵摺疊（`#tourFoldBtn`）**：手機導覽強制鎖定底部（停用 `.top-dock` 與卡體拖曳）；`startTour()` 在手機預設單語（`tour.bilingual = false`，退出時由 `tourSnapshot.bilingual` 還原）；隱藏重複 `#tourTitle`，將頂欄右側按鈕縮寫為「旁白／雙語／2D／▾／×」並設定 `.tourHeadL { min-width: 0 }` 杜絕徽章與按鈕撞字；點選 `#tourFoldBtn`（`tour.mobFolded` / `.mob-folded`）可收合字幕與動作列至僅約 `50 px` 的迷你進度＋播放列全螢幕看眼球；`#tourActions` 與 `#tourPills` 改為單行橫向滑動條並自動將當前章節置中，且 `pointerdown` 排除拖卡干擾以免劫持橫向觸控滑動。
  3. **第 6–8 段純光路 2D 帶狀條 ＋ `2D` 快捷切換（`#tour2dBtn`）**：手機第 6–8 段開啟 `#stage2d` 時，隱藏內部 5 排手動滑桿、工具列與表格（`#s2SplitBar`、`#bio2dBar`、`#bio2dPlayBar`、`.s2CtrlBar`、`.d2Head`、`#s3LiveLine`、`#s3TblDetails`），只保留 **`94 px` 2D 光路畫布**＋**單行截斷 `#s3ExamLine` 摘要**，透過 `syncMobileTourLayout()` 動態寫入 `--tour-mob-h`（`ov.offsetHeight + 14`）緊貼導覽卡上方；頂欄附手機專用 `#tour2dBtn` 可隨時收放 2D 帶狀條。
  4. **3D 相機動態對位與邊緣標籤去雜訊**：`updateCameraOffset()` 納入 `#tourOverlay` 上緣與 `topClear = 8`，`framing()` 針對短螢幕（`< 680 px`）調整縮放比例確保第 1–8 段眼球完整置中於上方剩餘空間；`layoutOpticalLabels()` 在手機導覽隱藏外圍易切邊的長標籤（`2F`、`2F′`、`obj`、`specVirt`、`specNearObj`），保留核心 `F`、`N`、`F′`、`像點`、`bfZone` 與 $\Delta n$ 徽章，`layoutTourSpotlight()` 亦配合調整上下安全界線。

### 7. 🧬 3D 解剖模式：三階段拆解、X-Ray 穿透與 16 項構造檢測儀（方案 2）
- **三階段流暢拆解引擎（`ANAT_PARTS` ＋ `applyExplodePositions()`）**：
  - **Stage 0（`0% → 42%`）**：6 條眼外肌（各自獨立徑向 vector：`sr/ir ±0.72`、`mr/lr ±1.0`、斜肌斜向散開）與結膜率先讓位。
  - **Stage 1（`20% → 78%`）**：前段屈光構造沿主光軸 `+Z` 依入射次序分層拉開——**角膜 → 房水 → 虹膜／瞳孔 → 睫狀體 → 懸韌帶 → 晶狀體**（`syncGlbLens()` 疊加調節前移量與拆解位移，互不覆寫）。
  - **Stage 2（`40% → 96%`）**：後房與眼球壁三層沿 `-Z` 向後剝離——**玻璃狀液 → 視網膜（`Retina_Cutaway`、`Fovea_Macula` 與 `blindSpotVessels` 強制共用相同 `-0.68` 偏移量保持共軸貼合）→ 脈絡膜 → 鞏膜 → 視神經**。
  - **雙面殼體與相機自動拉遠**：所有剖面殼體（`Sclera/Choroid/Retina/Iris_Cutaway`、`Optic_Nerve`）啟用 `THREE.DoubleSide`；`loadHumanEyeGlb()` 與 `ensureProcEye()` 預存 `anatBasePos`；`place()` 乘以 `(1 + 0.62 * explodeAmount)` 並把縮放上限提升至 `240`，確保 100% 拆解仍全視野置中。
- **底部 `#anatDockBar` 與 `WeakMap` X-Ray 穿透**：
  - 提供 **`剖視`｜`外觀`｜`X-Ray`｜`眼外肌` 開關｜`拆解 0%–100%` 滑桿（`#anatExplodeSlider`）**；在「外觀」拖動拆解會自動切至「剖視」免被閉合外殼遮擋。
  - `X-Ray` 與 Stage 7 `eyeGhostOn` 共用 `ghostMatOrig`（`WeakMap` 保存 `{ transparent, opacity, depthWrite, colorHex }`）：將外殼（鞏膜／角膜／結膜／脈絡膜／眼外肌）轉為青藍半透明（`#67e8f9`，`opacity 0.14–0.22`），核心晶狀體維持高亮（`>=0.72`）與內層實體清晰，切回剖視即完全無損還原。
- **右側「3D 解剖構造檢測儀」（`#anatPartList`）**：
  - 分 **外層與附屬（4 項）／中層與屈光前段（7 項）／內層感光與神經（5 項）** 共 16 個構造，支援篩選 **`全部 (16)`｜`跨科 (物+生)`（8 項）｜`生物`（8 項）**。
  - 支援點擊飛鏡至對應 `focus` 視角＋展開考點詳解框（`#anatDetailBox`）、**👁 逐件隱藏／顯示**、**隔離單獨看（Isolate）** 及 **全部顯示（Reset Visibility）**，且畫布 3D 點擊與檢測儀列表雙向連動。
- **光路防錯暫停、動態追蹤標籤與手機適配**：
  - 於 `anatomy` 模式、`explodeAmount > 0.08` 或隔離模式時自動關閉 3D 光線群組與 `#optLabLayer`（非解剖模式拆解則顯示 `#explodeRayBanner` 提示），避免離軸／變距下的假光路誤導。
  - `LAB_DEFS` 與 `getOrganAnchor()` 全數實時加上 `getPartExplodeWorldDelta(id)`，引線與 3D 標籤緊跟分離部件移動；拆解時自動調整前段錨點高低序防引線交叉，`<= 767 px` 手機版於拆解時自動隱藏密集雙欄標籤並於 `#dock` 顯示橫向捲動淡出漸層。

---

## 三、歷次中過的錯誤總整理（Postmortem Catalog，共 31 項）

以下全部條目均源自本專案 git 提交（`3ff296e` → `af6b226`）與實測審查紀錄，依根因分為五大類：

### A. 光學模型與教學文案類
| # | 問題現象 | 根本原因 | 已實施的修正解法 |
|---|---|---|---|
| **A1** | 2D 與 3D 同屏顯示兩個不同像距 `v`（如 $u=2f$ 時 2D `36 mm`、眼 `48 mm`），且「等大實像」與「離焦 +24 mm」同時出現 | 2D 採用空氣薄透鏡（$n=1$），3D 採用含房水玻璃體眼模型（$n'=1.336$），舊介面未分欄且共用語意衝突 | 分欄標明 `2D 薄透鏡 (n=1)` vs `3D 眼玻璃體 (n'=1.336)`，掛載 `#s3ThinBadge` 並於離焦時將 `#mNat` 與口訣弱化為「僅薄透鏡規律示意」 |
| **A2** | 正常眼按自動調節後依然離焦、$u=80\text{ mm}$ 超出生理極限；且首屏開局即離焦 | `A_MAX` 或預設 $u$ 超出調節餘裕（$u=80\text{ mm}$ 需 $12.5\text{ D}$），或初始 `uObj=0.250` 卻將 `A` 設為 `0` | 調整 2D 畫布合理物距範圍，預設以 `u = 250 mm` 配 `A = 4.0 D` 清晰落於視網膜開場；若遠距亦設清晰態並以 UI 明註 `A_MAX = 15 D` 為教學上限 |
| **A3** | $u = \infty$ 時出現「極小點像・倒立」或凹透鏡寫成 `\|v\| < \|f\|`、且畫布無平行光束 | $u=\infty$ 共用有限物距成像性質模板與標籤分支（甚至 `F′` 點畫到物方 `f` 處） | $u=\infty$ 單獨分支寫「點像 @ F（無正倒）」、`Mag = —`，凹透鏡改寫 `\|v\| \le \|f\|`（於 $u=\infty$ 時 $v = -f$）並補齊平行光束、`F′` 正確錨定於 `n′/P` |
| **A4** | $u < f$ 時橙色 Rule 3 光線錯亂、頂部延展方向錯置，且虛像時離焦條顯示「離焦 `-60 mm`」 | $u < f$（成正立放大虛像）時 $F$ 在物與透鏡之間，Rule 3 未切換為「過 $F$ 射向透鏡上緣／反向延展」，且離焦公式硬套 `v - L` | 依 `u < f` 分段重寫主光線斜率與虛擬反向延長線幾何；虛像或 $v \le 0$ 時改為顯示「虛像：無法聚焦於視網膜」而非 `v - L` 負值 |
| **A5** | 生物「⚠ 未調節」模式（`u=250, A=0`）底部橫幅卻講「看遠物：睫狀肌舒張」；老花選單/側欄與遠視混淆 | 橫幅文案用 `state.A > 0.25` 判斷近／遠物，未先判斷 `curU`；文案曾同時將老花寫成「年老遠視」 | 先判斷 `curU === 'far'` 再判是否已調節；嚴格區分遠視（先天眼軸過短／屈光不足，無關年齡）與老花（年老晶狀體彈性下降），並更新「老花・看遠（清晰）」對應敘述 |
| **A6** | 黃斑稱「位於光軸且只含視錐細胞」、3D Mesh 誤畫在鼻側（`-X`）、且全頁無醫療免責及左眼方向標記 | 解剖文字沿用過度簡化詞句，Blender GLB 原始 `Fovea_Macula` 誤偏 `-X`、未補免責聲明及左右眼方位註明 | 更正黃斑位於顳側 `5°` 視軸、區分中央凹與黃斑周邊；移動並放大顳側黃斑貼片實測角度；補全頁首/側欄/自測醫療免責及 `左眼（+X 顳側）` 標示 |
| **A7** | 導覽第 7 段 $u=2f$ 示範凸透鏡 Rule 1–3 時，不透明全眼球令學生誤會「焦點落在視網膜後（$2F′$）也能看清」 | 導覽沿用一般解剖全不透明眼殼，焦點遠超眼軸 `24 mm` 時仍顯示實心眼球與失焦視覺背景 | 實作 **方案 B 眼球淡化（`eyeGhostOn`）**：逐條畫 Rule 1–3 時突顯晶狀體（`>=0.58`）並淡化視網膜／鞏膜至 `0.04–0.14` 且隱去散焦盤；三線交會時自動回顧全眼球，並補手動切換與跨段清除 |

### B. 3D 渲染、幾何與深度緩衝類
| # | 問題現象 | 根本原因 | 已實施的修正解法 |
|---|---|---|---|
| **B1** | 角膜緣（limbus）與睫狀體在特定角度嚴重 Z-fighting 閃爍 | `HumanEye` 半透明前後殼與內部構造頂點在 `x = 0` 剖面或交界半徑幾乎共面，且 `depthWrite` / `polygonOffset` 未分層 | 於三維幾何加入徑向/軸向微偏移、設定差別化的 `polygonOffset` 與嚴格調整透明殼體 `renderOrder` 及 `depthWrite` |
| **B2** | 導覽第 4 段擴瞳時黑色 `Pupil_Backplate` 突穿彩色虹膜外圍變成半邊黑圈（如附圖異常） | 對 3D 球面／厚圓盤 `Pupil_Backplate` 直接使用 `scale.setScalar(s)` 等比縮放，連 Z 軸厚度也一併放大穿透前方的 `Iris` 平面 | 改為僅對徑向 XY 縮放 **`scale.set(s, s, 1)`**，保留極薄的 `z` 軸並將背板固定置於虹膜背面後方（回歸驗證 `bp_z < 9.0`） |
| **B3** | 主控台報 Three.js 警告 `clearcoat is not a property of MeshStandardMaterial` | 將 `MeshPhysicalMaterial` 專屬屬性誤寫在一般 `MeshStandardMaterial` 上 | 改用正確材質類型或移除多餘屬性，消除 console 警告 |
| **B4** | 立體（iso）視角與側面視角下 `F′` 位置視覺錯位 | 計算 `F′` 3D 世界座標時 `rayX` 未同步考慮 GLB 左移／相機投影或立體視角投影差 | 將立體視角 `optLabLayer` 投影座標統一對齊實際 `rayX` 與光軸座標 |
| **B5** | 2D 畫布畫面發糊；Full 模式下點擊 3D 標籤（`labelsOn`）沒反應 | 2D Canvas 只用 CSS 像素未乘 `devicePixelRatio`；事件過濾或 `mode` 條件誤阻擋 Full 模式 `labChips` | 封裝 `setupHiDPICanvas()` 並於所有 2D 重繪使用；解除 Full 模式 `labels` 的錯誤鎖定限制 |
| **B6** | 3D 拆解時複合器官解體（黃斑與視網膜血管浮空）、晶狀體調節會重置拆解位移、且後層碗殼從背面看變隱形 | 器官網格散落 `glbRoot` 與 `glbPosteriorPivot`；`syncGlbLens()` 直接寫死 `position.z = 0.825`；部分 `*_Cutaway` 碗殼原為單面材質 | 建 `ANAT_PARTS` 統一偏移（`Retina`/`Fovea`/`Vessels` 共用 `-0.68`），載入時寫入 `anatBasePos`、`syncGlbLens()` 疊加 `getPartExplodeRawOffset('lens')[2]`，並全面啟用 `T.DoubleSide` |

### C. 導覽時間軸、音畫同步與狀態機類
| # | 問題現象 | 根本原因 | 已實施的修正解法 |
|---|---|---|---|
| **C1** | 拖曳或點擊時間軸跳至他段（如第 1 段拖去 60% 第 6 段）後，畫面切段了但旁白卻繼續從頭重播舊段 `01-overview.mp3` | `pointerdown` 時先呼叫 `seekTourGlobal({ commitAudio: false })` 把 `tour.stageIndex` 改成目標段但用 `silent: true` 留下舊 `<audio>`；`pointerup` 再叫 `commitAudio: true` 時 `!changedStage` 變成 `true`，程式誤以為同一段而對舊 `<audio>` `seek(0)` 重播 | 新增 `tourAudioMeta = { stageIdx, lang, src }` 記錄實際載入音檔身分；`commitAudio` 時以 **`sameAudio` 全等檢查** 取代 `!changedStage`，跨段強制重建正確 MP3；並於 `pointerdown` 先暫停、跨段即 `stopTourAudio()` |
| **C2** | 跨段跳轉到某段中間位置（`startFrac > 0.005`）時，偶爾先閃播 `0:00` 開頭才跳秒 | `playTourAudio` 在新建 `<audio>` 後未等 `loadedmetadata` 就呼叫 `a.play()`，瀏覽器先從 `0:00` 解碼播放 | 當 `frac > 0.005 && a.readyState < 1` 時，先掛 `loadedmetadata` 完成 `a.currentTime` 定位後才執行 `a.play()` |
| **C3** | 第 6 段自動進場至第 7 段時，畫面殘留雙焦鏡片、虛擬近點標籤與強制調節力，把「凸透鏡三定律」弄成複合眼光路 | `Stage 7 (rayRules)` 在 `enter()` 有清狀態，但原本每幀 `choreo()` 依賴 `lastChoreoKey` 跳過重設，若自動進階觸發時序有異便無法防禦跨段洩漏 | 在所有階段 `choreo()` 開頭補齊防禦性狀態檢查（`Stage 7` 檢查 `curEye`/`FL`/`bifocalOn`/`s2ViewMode`）；`verify_v2.py` 加入 6→7 自動跳轉潔淨斷言 |
| **C4** | 第 8 段（最後一段）播畢後自動循環跳回第 1 段無限播放 | `tick()` 兩處自動進階分支（`tourEndWait <= 0` 與 `tour.elapsed >= dur`）無差別執行 `setTourStage(tour.stageIndex + 1)` 且有 `% length` 取餘回繞 | 新增 `isTourFinished()` 與 `finishTourAtEnd()`：於最末段結束時停播音訊、`playing = false`、停留於結尾並切換按鈕為「↺ 重播／↺ Replay」 |
| **C5** | 第 1、5 段預設展開 15 個標籤太雜亂；第 7 段 Rule 1 的「像方焦點 `F′`」聚光光環指錯到上方視網膜牆 | 第 1／5 段 `labelsOn = true` 常駐；第 7 段 `rayRules` 借用 `LAB_DEFS` 解剖的 `retina` 錨點（`y=+4.8`）充當光軸點 `F′` | 第 1 段改為 `p < 0.125`（~1.8s）速覽後經 `.tour-peek-fade` 平滑自動淡出；第 5 段關閉全標籤；為 `getOrganAnchor` 獨立實作光軸 3D 錨點 `'fp'`、`nodal'`、`'f_obj'`、`'img_pt'` |

### D. UI 版面、碰撞避讓、無障礙與跨模式狀態類
| # | 問題現象 | 根本原因 | 已實施的修正解法 |
|---|---|---|---|
| **D1** | 第 6 段雙焦聚光膠囊「雙焦眼鏡」接連撞到 `↑ 物點`、`正常近點` 與 `雙焦下區` 光學標籤 | (1) 錨點最初放上部 `y=+7.6` 與 `物點/正常近點` 搶位；(2) `layoutTourSpotlight()` 放在 `place()` 末尾執行，先於 `layoutOpticalLabels()` 更新 `.optTag` DOM 框，導致 `overlapsOpt()` 讀取舊座標而失效 | 把眼鏡錨點下移至 `y=-7.6`（遠離上方諸 tag），並將 `layoutTourSpotlight()` 移到 **`layoutOpticalLabels()` 完成後** 執行，配合縱＋橫雙向避讓偏移 |
| **D2** | 第 7 段光環與 SVG 圓點蓋住光軸上的 `F`、`F′` 與 `像點` 文字標籤 | `F`/`F′`/`像點` 原設定 `dy=+14` 垂直置中於圓心（而 `-100%` transform 令標籤恰好落在環內）；且 `#tourSpotLayer` (`z:4`) 蓋在 `#optLabLayer` (`z:3`) 上 | 將 `#optLabLayer` 提升至 **`z-index: 5`**，並將 `F` / `F′` / `像點` 下移至 `dy = 26–28 px` 移出內圈光環半徑之外 |
| **D3** | 自測卡片標題列「📝 3D 情境選擇題」被截成 `...`；舊版 2D 物距區間按鈕亮燈失效 | 全局 `.segRow button { flex: 1 }` 強迫寬度懸殊的兩鈕平分空間觸發 ellipsis；HTML `data-reg` 用 `'2f'/'3f'` 而 JS `classifyImaging` 回傳 `'eq_2f'/'gt_2f'` | 為 `#quizTypeSeg button` 指定 `flex: 0 0 auto; white-space: nowrap`；統一 `data-reg` 鍵值映射，確保每個區間即時反白 |
| **D4** | 由生物近視切往物理／完整版時殘留近視；自測時底部 `#examBanner` 直接劇透答案且多次重玩分數可破 10/10 | `switchMode` 未對離開隔離模式執行狀態重置；自測卡沒關掉 `#examBanner` 且僅靠單一 `qScore++` 累加、無「已作答表」 | 進入隔離或切換出 `biology`/`quiz` 時執行乾淨重置與 `quizSnapshot` 還原；加 `body.quiz-mode #examBanner { display: none!important }`；以每題陣列 `quizState` 重算總分並強制分母依題庫長度顯示 |
| **D5** | iPad `1180×820` 下 `#stage2d` 底部被裁切需內捲；全頁 `range` 缺 `aria-label` 與小於 `44×44 px` 觸控目標 | 2D 區內距＋表格展開撐高 `scrollHeight > clientHeight`；無障礙標籤缺失 | 緊湊化 `1180px` 邊距保證 `scrollH === clientH`；補齊全部 `8` 條 slider 的雙語 `aria-label`，以 padding 擴大觸控熱區並統一所有 `zonules` 為 `suspensory ligaments` |
| **D6** | 手機窄屏（`390×580`）導覽時字幕卡過高、第 6–8 段 `#stage2d` 連頂欄完全擠出 3D 眼球；`#tourOverlay` 不納入相機避讓 | `updateCameraOffset()` 手機分支未讀取 `#tourOverlay` 邊界；手機同時疊放 `#topBar`、`#dock`、`top-dock` 導覽卡與 5 排 `#stage2d` 控制列，且多行 pills 折 3 行 | 實作 **手機影院導覽模式（`≤ 767 px`）**：隱藏頂/底欄、底鎖單語預設與可摺疊卡（`--tour-mob-h` 動態頂起 `94 px` 純光路 2D 帶狀條）、橫向滾動條、`tourVis` 相機重對位與去雜訊邊緣 `.optTag` |
| **D7** | `390 px` 窄屏導覽標題列出現單字截斷殘字「`視`」，且加入「`2D 圖`」鈕後「`<`」按鈕撞字蓋住「`6/8 · 視力缺陷`」尾字 | `#tourBadge` 與 8 個固定全寬按鈕（含「粵語旁白／雙語字幕／2D 圖」）寬度逼近 `374 px`，強壓 `.tourHeadL` 內的 `#tourTitle` 至只剩 1 字並令按鈕左溢重疊徽章 | 手機（`≤ 767 px`）隱藏重複 `#tourTitle`、右欄按鈕改用短標「`旁白`／`雙語`／`2D`」、設定 `.tourHeadL { min-width: 0 }` 配合 `#tourBadge` 截斷護欄，並於 `verify_v2.py` 加入 `badge.right <= headR.left - 1` 幾何斷言 |
| **D8** | 3D 解剖模式底部 `#anatViewSeg` 的「`X-Ray`」被截成「`X-...`」、上直肌與 `6 條眼外肌` 標籤貼到頂欄 `#modeTabs`、且 `1180 px` 拆解時前段標籤交叉撞邊 | `.segRow button` 全域設有 `flex: 1`＋`text-overflow: ellipsis` 強壓寬字；60% 拆解時機位較近、上直肌上抬 `+1.05` 且 `+Z` 投影透視令角膜低於晶狀體 | `#anatViewSeg button` 改用 `flex: 0 0 auto; min-width: max-content`（寫入 `scrollWidth <= clientWidth` 斷言）、上調相機拉遠係數 `0.62`＋減輕上抬 `0.72`＋`topLim = 84` 並調整前段拆解錨點上下次序 |
| **D9** | 新增第 9 條拆解滑桿與 `3D 解剖` 後，舊測試預期 8 slider／6 跨科失敗；手機 `390 px` `#dock` 曾裁到「重設」鈕且 `lensPip`「虛線：看遠」文字被圖線穿過 | 擴充滑桿未同步更新無障礙總數預期；上游審計亦發現手機 `#dock` padding 偏寬及 PiP 底字無背板 | 更新 `verify_v2.py` 為 `9 sliders`／`8` 跨科構造；合入上游緊湊 `#dock button`（`<= 400 px` 降至 `9 px`）、解剖橫滑漸層 mask 與 `drawLensPip()` 深色不透明字幕底襯 |

### E. 資產、部署與測試工程類
| # | 問題現象 | 根本原因 | 已實施的修正解法 |
|---|---|---|---|
| **E1** | 本機部分伺服器回傳 `three.cjs` 為 `Content-Type: application/node` 且不壓縮 | 非標準 `.cjs` 副檔名未能命中靜態伺服器的 `.js` MIME 與 gzip 規則 | 原樣更名為 `vendor/three/three.js`（零內容改動），實測位元組與載入正常 |
| **E2** | 自動化測試「全過卻假安心」，漏掉雙 `v` 一致性與時間軸 MP3 實播驗證；或 16 次 HEAD `fetch` 拖過 Stage 1 長度導致偶發失敗 | 早期測試只檢查 console/DOM 存有，未驗證數值語意與 `tourAudioMeta` 實際音軌；`verify_v2.py` 在啟動導覽計時後才跑 16 個網路請求而超時跳至第 2 段 | 於 `verify_v2.py` 補齊光學數值、雙模型、Spotlight ID 與 `audioActualSrc` 斷言；在 Stage 1 測試前顯式點擊 `#tourPills [data-tidx="0"]` 重定段位 |
| **E3** | 共用 Repo 推送風險／無意覆寫同 Repo 的其他專案（如 `3d-projectile-lab`）或把暫存工具／舊 private repo 推上線 | `promotion-tools` 同時託管多個學科工具，且工作區內有 `archive-private` 舊遠端與 `/tmp`/`scratch` 產物 | 永遠先在 `promotion-tools` 執行 `git pull --ff-only origin main`、只定向複製 `eye-v2.html`、推送前檢查 `git diff --stat` 確認唯一異動檔後才 commit/push |
| **E4** | 外部／團隊成員直接提交 `promotion-tools` 修復（如 `453b161`），若從本地直接覆蓋推送會回退線上剛修好的問題 | `promotion-tools` 若有領先本地的新提交，單向 `Copy-Item` 會洗掉上游 diff；大改版直接直推正式站風險亦高 | 建立 **雙階段流程**：新大功能先推至 `Tai-sura/3D-eye-simulator` 內測；推 `promotion-tools` 時必先 `git pull --ff-only` 並以 `git log -p <old>..HEAD -- cross-topic/3d-eye-simulator/` 審查上游異動、整合本地並重跑全套測試才推送 |

---

## 四、防錯工程規範（可直接交給其他 AI Agent 遵循的 Checklist）

### 1. 狀態管理與單一事實來源（SSOT）
- [ ] **禁止以派生理數反推業務狀態**：例如不得只看 `state.A > 0.25` 推測用戶在看近或看遠，必須直接讀取原始狀態 `curU`、`curEye`、`presbyCase`。
- [ ] **模式進出必做 Snapshot 與 Reset**：任何全螢幕體驗（導覽 `Tour`、自測 `Quiz`）進入時必須保存完整 `Snapshot`，退出或按 `Esc` 完整還原；由特定教學模式切往自由模式時，不可遺留上一模式的眼鏡度數或眼軸。
- [ ] **以資料集合取代累加器與硬編碼**：測驗分數必須從每題作答狀態陣列 `quizState` 即時 `reduce` 重算，分母一律取 `list.length`；選項 UI 禁止把等寬 `flex: 1` 套在長度不均的中英雙語分段鈕上。
- [ ] **防禦性跨段重設**：每個導覽段 `choreo()` 開頭都應核對前置不變量（眼型、透鏡模式、水下開關、鏡片有無），防止「自動跳段／拖拉跳轉」把上一段的視覺 props 帶進下一段。

### 2. 音訊、時間軸與動畫同步契約
- [ ] **音軌切換以實體元資料（`tourAudioMeta`）比對**：在 `pointerdown`（預覽）＋ `pointerup`（提交）的雙段架構中，嚴禁只用 `stageIndex` 前後比較判斷是否重載 `<audio>`，必須比較 `{ stageIdx, lang, src }`。
- [ ] **拖拉開始即斷音，段中跳轉必等 `loadedmetadata` 再 `play()`**：避免拖過章節邊界時的舊音殘留與遠端 MP3 搶播 `0:00` 開頭。
- [ ] **非循環式課程於最末段乾淨停下**：`tick()` 到達最後一章終點時顯式停止播放並轉為 `↺ 重播／Replay`，不以取餘 `%` 回繞回第 1 章。

### 3. 3D 幾何與疊層 UI 排版鐵則
- [ ] **平面或背板縮放禁止連 Z 軸一起放大**：虹膜／瞳孔背板等靠近前面幾何的物件只做 XY 縮放 `scale.set(s, s, 1)`。
- [ ] **光軸點與解剖點嚴格分家**：物理作圖關鍵點（$F$、$F′$、$O/N$、交會實像點）不得借用解剖構造的網格錨點，必須獨立投影光軸座標（如 `lastOptPts`）。
- [ ] **固定執行管線順序**：任何一幀的疊層定位必須嚴格遵循：
  `place()（更新相機） → layoutLabels()（解剖標籤） → layoutOpticalLabels()（計算所有 .optTag 螢幕矩形） → layoutTourSpotlight()（讀取最新 .optTag 進行避讓） → updateTourFx()（更新 3D 光環與呼吸脈衝）`
- [ ] **Z-Index 與偏移留白分層**：聚光 SVG 線／點（`z-index: 4`）不可蓋過純文字參考標記 `#optLabLayer`（`z-index: 5`）；`F`/`F′`/`像點` 標籤垂直偏移 `dy` 須大於聚光光環半徑（`>= 26 px`）。
- [ ] **暫態材質淡化必須以 `WeakMap` 備份與強制復位**：如眼球淡化（`eyeGhostOn`）與 `X-Ray`（`anatViewMode === 'xray'`），不可直接寫死材質預設值，必須於 `WeakMap` 保存進入前 `{ transparent, opacity, depthWrite, colorHex }`，並於切段／換模式／`resetAll()` 同步關閉旗標與復原。
- [ ] **拆解基準位置、雙面殼體與按鈕不截斷檢查**：GLB 拆解位移必相對預先擷取的 `anatBasePos` 計算（複合構造共用一致位移如視網膜＋黃斑＋血管），動態變形函式如 `syncGlbLens()` 須疊加拆解偏移；中英混合按鈕組如 `#anatViewSeg` 應關閉 `flex: 1` 並以 `scrollWidth <= clientWidth + 1` 防「`X-...`」截斷。
- [ ] **手機窄屏（`390×580`）邊界與觸控護欄**：手機橫向捲動條（`#tourActions`、`#tourPills`）必須在父容器 `pointerdown` 排除目標檢查，避免被整卡拖曳攔截；自動化測試必須實測標題徽章不壓鈕（`badge.right <= headR.left - 1`）、2D 區不壓導覽卡（`s2.bottom <= ov.top + 2`）與零橫向溢出（`scrollWidth <= innerWidth + 1`）。

### 4. 三層自動化驗收標準（缺一不可）
每次改動發布前，必須在**最後一次編輯之後**按順序跑完以下三關並確認全過：
1. **跨瀏覽器健檢（`site-check`）**：同時跑 Chromium 與 WebKit（`1440`、`1180`、`390`＋reduced-motion），確保 0 page/console errors、0 橫向溢出、0 空白 WebGL、frame time 平穩。
2. **純文字 Visual QA 審查（子代理讀圖）**：針對關鍵狀態截圖檢視（含 `sheet.jpg` 與互動狀態），人工或獨立審查子代理逐項核對有無文字截斷（`...`）、光環遮字、UI 與 3D 標籤或 `#lensPip`/`#stage2d`/`#tourOverlay` 重疊。
3. **領域語意 Playwright E2E（[verify_v2.py](../scripts/verify_v2.py)）**：不只測點擊不報錯，必須在真實 DOM/狀態 API 上驗證物理公式、2D/3D 對齊、Z 軸座標防穿幫、雙語同步、拖放時間軸後實際 `audioActualSrc`、第 8 段不循環，以及退出狀態還原。

### 5. 多工具共用 Repo 部署守則
- 測試期間禁止把兩個高併發 Playwright／`site-check` 腳本同時打在同一個單執行緒開發伺服器上，應使用 `concurrency: 1` 序列執行；完成驗收後立刻關閉 daemon。
- 推送推廣庫 `UniPlusEducation/promotion-tools` 時，**永遠執行 `git pull --ff-only origin main`**；若遠端有新提交，必先以 `git log -p <prev>..HEAD -- cross-topic/3d-eye-simulator/` 核對並把上游修復整合回本機重測後，再僅複製目標檔案至 `cross-topic/3d-eye-simulator/` 與核對 `git diff --stat` 後 commit/push（大型功能優先推送 `Tai-sura/3D-eye-simulator` 內測驗證）。禁止推送任何實驗檔案。

---

## 五、對應開發技能與現有參考資料索引（Skills & Reference Matrix）

為方便日後其他 AI Agent 接手維護本模擬器，或以此架構開發其他 **DSE 數理科 3D 互動模擬器**（如拋體運動、波與光譜、分子幾何、電路磁場等），以下整理本工作區現有的 **技術規格書** 與 **必讀 Agent 技能（Skills）**。

### 5.1 本專案既有參考資料（`references/` 共 7 份＋根目錄指南）

| 文件 | 核心內容 | 何時必須查閱 |
|---|---|---|
| **[3d-eye-simulator-playbook.md](./3d-eye-simulator-playbook.md)** | 全功能清單、31 項踩坑 Postmortem 與防錯規範（即本手冊） | **每次接手第一步**：掌握現有架構、`window.__v2` API 與已知地雷 |
| **[README.md](./README.md)** | 參考包總覽與環境工具啟動清單（`.venv-3d`、Blender MCP、`gltf-transform`） | 檢查環境依賴、Blender 外掛路徑或 Tripo 金鑰設定時 |
| **[ocular-anatomy-optics-spec.md](./ocular-anatomy-optics-spec.md)** | Gullstrand / Navarro 生物常數、解剖層級、雙病因屈光缺損、視錐光譜與薄透鏡／模糊圓公式 | 修改任何光學公式、眼球焦度（`55.67 D`）、雙焦鏡或生物解剖描述前 |
| **[s3-lens-imaging-spec.md](./s3-lens-imaging-spec.md)** | 物理透鏡三條作圖定律、`u` 區間成像表、2D（$n=1$）與 3D 減光眼（$n'=1.336$）雙模型對接規範 | 調整 `#stage2d`、`#concaveStage` 或物理口訣／虛像標註邏輯前 |
| **[threejs-eye-rendering-guide.md](./threejs-eye-rendering-guide.md)** | Three.js `MeshPhysicalMaterial` 角膜/晶狀體透射、`RoomEnvironment`、Stencil 剖面封口、虹膜/黑色素 Shader、Draco/KTX2 與 SVG/HTML 引線標籤 | 調整 3D 眼球光影、剖視材質、Z-fighting、淡化著色或標籤碰撞時 |
| **[blender-tripo-asset-pipeline.md](./blender-tripo-asset-pipeline.md)** | Blender 5.3 ＋ Tripo3D API v3 ＋ `gltf-transform` 端到端資產管線、解剖拆網格、PBR 烘焙與 Windows `toktx` | 重製、修補或拆分 `assets/human_eye.glb` 部件與壓縮貼圖時 |
| **[open-3d-anatomy-sources.md](./open-3d-anatomy-sources.md)** | 開源解剖庫（Z-Anatomy、NIH 3D、BodyParts3D）授權、Three.js 官方對照範例與科學互動標竿 | 為新器官／生物專題尋找授權乾淨的基礎網格來源時 |
| **[ux-pedagogy-checklist.md](./ux-pedagogy-checklist.md)** | 教學互動 UX 檢查表（對標 Bartosz Ciechanowski 與 BioDigital Human，微調反饋／雙語／零遮擋原則） | 設計新導覽章節、手機版互動或浮動測驗卡介面時 |
| **[../README.md](../README.md)** | 專案對外總覽、網址、URL 參數表與實際檔案規格指標 | 確認入口關係、離線開法與 `promotion-tools` 部署路徑時 |

### 5.2 所需對應技能清單（Blender 5.x ／ Three.js ／ 品管工程）

#### A. Blender 5.x 與 3D 模型資產管線（專案環境 Core）
| 技能名稱 | 位置／類型 | 核心職責與對應專案任務 |
|---|---|---|
| **`blender-core`** | 全域技能 (`~/.gemini/config/skills/blender-core/SKILL.md`) | Blender 5.2+ 基礎操作：MCP 即時連線或 headless CLI `bpy`、Context override 與節點查表；**任何 `.blend`／`bpy` 任務首讀** |
| **`blender-5-api`** | 全域技能 (`~/.gemini/config/skills/blender-5-api/SKILL.md`) | **Blender 4.5 / 5.3 API 避坑守則**：Principled BSDF v2 socket 名稱、Slotted Actions、EEVEE ID 變更、Cycles OPTIX/AgX 與無頭 `bmesh` 記憶體安全 |
| **`scripting-blender-scenes`** | 全域技能 (`~/.gemini/config/skills/scripting-blender-scenes/SKILL.md`) | 以程式驅動場景、骨架／動畫／切割／接觸面精準度驗證（特別用於無 Viewport 時查核位置或修復共面穿插） |
| **`blender-asset-qa`** | 全域技能 (`~/.gemini/config/skills/blender-asset-qa/SKILL.md`) | **資產匯出前強制 QA Gate**：自動掃描 Z-fighting、懸浮部件、法線翻轉、非流形邊、未套用縮放（`Apply Scale`）、UV／權重異常並輸出多角度審視表 |
| **`blender-lighting-lookdev`** ／ **`blender-rendering`** | 全域技能 (`~/.gemini/config/skills/blender-lighting-lookdev/`, `blender-rendering/`) | 3 點布光、HDRI、Cycles/AgX 色彩管理與多視角靜幀／轉盤算圖（適合烘焙高質感預覽圖與驗證材質） |
| **`capybala-bpy-qa`** | 全域技能 (`~/.gemini/config/skills/capybala-bpy-qa/SKILL.md`) | 自動化 `bpy` 穿插（clipping）／懸浮／間距定量掃描與校正曝光檢查 |
| **`tripo-3d-pipeline`** | **工作區專屬技能** ([SKILL.md](../.agents/skills/tripo-3d-pipeline/SKILL.md)) | 串接 `.venv-3d` Tripo3D API v3 SDK（[generate_tripo_asset.py](../.agents/skills/tripo-3d-pipeline/scripts/generate_tripo_asset.py)）、Blender 5.3 多網格拆分（例如分離虹膜／角膜／視網膜）與 `gltf-transform` 網頁壓縮 |
| **MCP 與 CLI 輔助工具** | `blender` MCP (`mcp-for-blender`) ＋ `@gltf-transform/cli` (`4.5.1`) | 即時操控開啟中的 Blender 5.3 場景，匯出後執行 `gltf-transform inspect` / `draco` / `webp` 壓縮與檢查 `assets/human_eye.glb` |

#### B. Three.js 互動場景與 Web 光學呈現
| 技能名稱 | 位置／類型 | 核心職責與對應專案任務 |
|---|---|---|
| **`threejs-fundamentals`** | 全域技能 (`~/.gemini/config/skills/threejs-fundamentals/SKILL.md`) | 場景、相機視角（含 `camera.setViewOffset` 偏置取景）、Renderer 色調映射、動畫迴圈與物件階層清理 |
| **`threejs-geometry`** | 全域技能 (`~/.gemini/config/skills/threejs-geometry/SKILL.md`) | 程序幾何眼球（`modelMode = 'simple'` 降級模式）、光線線段、透鏡雙凹／雙凸輪廓、雙焦下區子片幾何 |
| **`threejs-materials`** | 全域技能 (`~/.gemini/config/skills/threejs-materials/SKILL.md`) | 角膜／晶狀體半透明與光學反射設定（嚴防將 `MeshPhysicalMaterial` 的 `clearcoat` 誤加到 `MeshStandardMaterial`）、`eyeGhostOn` 淡化與 `polygonOffset` 分層 |
| **`threejs-lighting`** ／ **`threejs-textures`** | 全域技能 (`~/.gemini/config/skills/threejs-lighting/`, `threejs-textures/`) | `RoomEnvironment` IBL 亮度調控、視盤血管紋理、色彩空間與 Canvas 貼圖（模糊清晰度模擬／石原氏色盲盤） |
| **`threejs-loaders`** ／ **`threejs-asset-pipeline`** | 全域技能 (`~/.gemini/config/skills/threejs-loaders/`, `threejs-asset-pipeline/`) | `GLTFLoader` ＋ `DRACOLoader` 載入 `human_eye.glb`、離線 CommonJS `three.js` 包裝與資產大小／貼圖顯存控管 |
| **`threejs-interaction`** ／ **`threejs-animation`** | 全域技能 (`~/.gemini/config/skills/threejs-interaction/`, `threejs-animation/`) | 軌道相機阻尼＋`setCustomCamera` 導覽軌道插值、Raycasting 23 個器官點擊識別與自測選取、多觸點捏合縮放 |
| **`threejs-shaders`** ／ **`threejs-postprocessing`** | 全域技能 (`~/.gemini/config/skills/threejs-shaders/`, `threejs-postprocessing/`) | 自訂光學暈影、散焦模糊圓著色或進階色覚模擬 shader 擴充 |
| **`threejs-performance`** ／ **`threejs-scene`** ／ **`exploded-view`** | 全域技能 (`threejs-performance/`, `threejs-scene/`, `exploded-view/`) | Draw calls 與貼圖記憶體最佳化、`render-on-demand`（`markDirty`）省電渲染、矢狀剖面展開與標線避讓設計 |

#### C. UI/UX、無障礙、廣東話配音與自動化品管
| 技能名稱 | 位置／類型 | 核心職責與對應專案任務 |
|---|---|---|
| **`site-check`** | 全域技能 (`~/.gemini/config/skills/site-check/SKILL.md`) | 同時以真實無頭 Chromium + WebKit 測試 `1440`、`1180`、`390` 與 `reduced-motion`，檢查 console/page error、溢位、WebGL 畫布與產出總覽圖表 `sheet.jpg` |
| **`ui-ux-pro-max`** ／ **`a11y-debugging`** | 全域技能 (`ui-ux-pro-max/`, `a11y-debugging/`) | 浮動卡片對比色板、44×44 px 觸控熱區、`aria-label`／`aria-expanded`／滑桿無障礙語意查核 |
| **`canton-voice-agent`** | 全域技能 (`~/.gemini/config/skills/canton-voice-agent/SKILL.md`) | 導覽廣東話配音詞庫標音與音準檢查（MiniMax `speech-2.8-hd` 為主力＋字錯率／人耳驗收標準），用於重錄或新增導覽段 `audio/tour_zh/*.mp3` |
| **`debugging-and-error-recovery`** ／ **`code-review`** | 全域技能 (`debugging-and-error-recovery/`, `code-review/`) | 根因排查（如時間軸跨段播舊音、Z-fighting）與交付前雙軸代碼審查 |

### 5.3 AI Agent 接手／二創標準執行流程
1. **先讀基線**：閱讀本手冊 [3d-eye-simulator-playbook.md](./3d-eye-simulator-playbook.md) §1–§4，再依任務打開 §5.1 對應的數值／渲染規格書（如光學改 `ocular-anatomy-optics-spec.md`、模型改 `blender-tripo-asset-pipeline.md`）。
2. **依模組載入對應 Skill**：
   - 修改 Blender `.blend`/`.glb` 結構：先讀 `blender-core` → `blender-5-api` → `blender-asset-qa`（若有自動腳本加讀 `scripting-blender-scenes`）。
   - 修改網頁 Three.js 光線與材質：先讀 `threejs-fundamentals`、`threejs-materials`、`threejs-interaction`。
   - 增補或重錄廣東話導覽音軌：先讀 `canton-voice-agent`。
3. **執行 §4 四步驟 ＋ 三層自動化驗收**：`cap_*.py` 子代理純文字 Visual QA → `site-check`（Chromium＋WebKit 全寬度）→ 完整 `scripts/verify_v2.py` 領域 E2E 全過後，方可在清潔工作樹下推送至目標發佈庫。

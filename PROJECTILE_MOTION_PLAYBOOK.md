# HKDSE 物理 × 數學 3D 拋體運動專案：全流程製作手冊與除錯知識庫

> 本文件整合「**HKDSE 物理 × 判別式 3D 互動實驗室**」、「**37.5 秒 9:16 一鏡到底 IG 爆款宣傳片**」與「**10 段粵語／雙語智能導覽（Scheme A v2 音字分軌＋聲畫同步＋手機劇院模式）**」由零到正式上線的完整架構、所有曾出現及重複出現的錯誤根因與最終修法、所需 Subagent／技能／工具鏈，以及可直接複用於下一個跨科 3D STEM 專案的標準作業流程（SOP）與上線前核對閘門。

---

## 一、專案全貌與交付架構總覽

### 1.1 三大核心交付件

| 交付模組 | 核心規格與用途 | 本地關鍵檔案（`dse-projectile-lab/`） | 線上正式路徑／部署鏈 |
|---|---|---|---|
| **1. 3D 互動網頁實驗室** | 8 大教學預設、3 大視角、3 行編號控制列、2025 DSE 炮彈飛車、真實 3D 地球 vs 月球、6 題仿卷二 DSE 小測、中英雙語切換 | `dse-projectile-lab.html`、`src/labApp.js`、`src/labData.js`、`src/labScene3d.js`、`src/planetModels.js` | **正式部署**：`UniPlusEducation/promotion-tools`（`main` 分支 `cross-topic/3d-projectile-lab/`）→ Cloudflare Pages (`https://uniplus-promotion-tools.pages.dev/cross-topic/3d-projectile-lab/`) → Squarespace 嵌入頁 (`https://www.unipluseducation.com/ai-learning/dseprojectilemotion`)<br>**原公開預覽**：`https://tai-sura.github.io/dse-projectile-3d-lab/` |
| **2. IG 9:16 爆款宣傳片（方案 C）** | 37.5 秒（`1080×1920`、`30 fps`、1,125 幀、AAC `48 kHz` 立體聲、`10,844,127 bytes` / 約 `10.84 MB`）一鏡到底子彈時間，128 BPM 純節奏電子配樂＋SFX＋港式撞色大字 | `cinema_oneshot.html`、`src/oneshotMain.js`、`src/oneshotHud2d.js`、`scripts/render_oneshot_cinema.mjs`、`scripts/generate_oneshot_audio.py`、`assets/projectile_oneshot_128bpm_375s.wav`、`renders/dse_projectile_oneshot_cinema.mp4`、`renders/dse_projectile_oneshot_cover.png`、`renders/dse_projectile_oneshot_overview.png` | 用於 IG Reels / 社交平台引流，結尾 CTA：「DM『UNI+』免費試玩」 |
| **3. 10 段粵語／雙語智能導覽** | Scheme A v2 音字分軌配音（48 kHz mono 128 kbps MP3）＋ Audio-Master 聲畫同步引擎 ＋ 手機劇院模式（方案 A+B） | `tour_zh_v2/`（`DELIVERY-REPORT.md`、`guidedTourData.js`、`scripts.csv`、`stages_meta.json`、`g2p_report.txt`、`verify_results.json`、`audio/tour_zh/01..10.mp3`、`wav_48k/01..10.wav`）、`scripts/build_tour_zh_v2.py`、`scripts/fix_03_range45.py` | 已合併至 `UniPlusEducation/promotion-tools` `main`（`cross-topic/3d-projectile-lab/src/guidedTour.js`、`src/guidedTourData.js`、`audio/tour_zh/01-10*.mp3`、`index.html`） |

### 1.2 專案演進脈絡

1. **受眾與跨科定位重構**：由最初純展示型 2D/動畫轉型為針對香港中學生的 **HKDSE Physics（拋體運動）× Core Maths（二次方程判別式與直線聯立）** 雙科融合互動工具，採用「短片引流 → 互動實驗室動手試玩 → 導覽自學」閉環。
2. **多輪官方考評核對與精簡去蕪**：下載 EDB《數學課程及評估指引》及 HKEAA《考生手冊》《物理數據及公式表》《2026 數學必修卷一評卷參考》逐字查核，刪除超出 Core Maths 的微積分與冗餘卡片，聚焦高頻考點。
3. **跨題型實景整合（2025 DSE ＋ 三尺度總覽）**：加入 2025 DSE Phy Paper 1B Q.2「炮彈飛車」、真實 3D 地球與月球模型，以及由 `2 m` 飛車 → `30.4 m` 平拋／`56.3 m` 牆位 → `200 m` 月球的「全局三尺度總覽」。
4. **宣傳片視覺升級**：由機械剪接與過亮片頭升級為 6 幕「方案 C 一鏡到底子彈時間」9:16 豎屏電影級渲染，並消除 5–7 秒暗屏空檔。
5. **導覽體驗打磨（配音＋同步＋手機版）**：將原本「念規格表」式的 10 段講稿改寫為 Scheme A v2「音字分軌」老師口語並經雙 ASR 與人耳簽收；修正 Cloudflare Pages 上線後的 0.6–2.5 s 聲畫不同步；最後以「手機劇院模式 A+B」解決手機導覽遮蔽畫布與 CSS Grid 錯位問題。

---

## 二、核心功能與教學設計重點

### 2.1 HKDSE 數理規範鐵律（所有跨科專案必守）

- **重力常數分流**：地球主實驗室重力加速度**固定為 `g = 9.81 m s⁻²`**（對齊 HKEAA《物理數據及公式表》），嚴禁設 `g = 10` 或容許地球側滑桿偏離 `9.81`；月球 `g = 1.62 m s⁻²` 僅限「地球 vs 月球」或「總覽」遠景對照時使用，且必須明確標示為「遠景對照重力」。
- **有效數字與單位寫法**：HKEAA 規定數值答案須準確至 **3 位有效數字（3 sf）**；物理單位一律採官方寫法 **`m s⁻¹`**、**`m s⁻²`**（不用 `m/s²`）。
- **常駐物理假設與質量標示**：頂部與主畫面常駐「忽略空氣阻力（Air resistance neglected）」；凡顯示動能／勢能（焦耳 `J`）處必須標明質量（如 `m = 1 kg`）。
- **數學必修（Core Maths）邊界**：
  - 必修不含微積分，嚴禁用 `dy/dx` 作為 Core 解法；最高點應以「對稱軸 `x = −b / 2a` / 頂點 / 切線斜率 = 0」表達，或明確標示為「M2 延伸」。
  - `Δ < 0` 須補齊官方雙寫法：「方程沒有實根（或有兩個非實根）」。
  - 評分指引不可誤導為「必寫關鍵字眼」，應改用 HKEAA 官方的 **「1M／1A 給分點」** 方式呈現。
  - 同頁判別式必須明確區分符號：**牆位判別式 `Δ_w`**、**直線聯立判別式 `Δ_ℓ`**，避免學生混淆。

### 2.2 8 大預設場景（固定編號 `1–8`）

| 編號 | 預設名稱 | 核心教學重點與設計細節 |
|---|---|---|
| **1** | **🏔️ 高台平拋** *(預設登入頁)* | 展示水平分速 `vx` 恆定與垂直自由落體同步；預載附帶「自由落體對照」；`u = 18.0 m s⁻¹`、`θ = 0°`、`h₀ = 14.0 m` → `T = 1.69 s`、`R = 30.4 m`。 |
| **2** | **🎯 45° 最大射程** | 參數調校為 `u = 28.0 m s⁻¹`、`h₀ = 0` 令 `R = 79.9 m`（近 `80 m`）、`Hmax = 20.0 m` 易於直觀心算；支援 `30°/60°` 互餘角對比，並在 `h₀ > 0` 時提醒互餘角等射程公式失效。 |
| **3** | **🧱 Δ_w 牆位判定** | `xw = 44.5 m`、`Hw = 9.5 m`，顯示安全過牆區間 `y − Hw ≥ 0 ⇒ x ∈ [r₁, r₂]`（`[12.1, 44.2]`），示範「`Δ_w > 0` 但牆位落在安全區間之外仍會撞牆」的高頻陷阱。 |
| **4** | **🏀 最高點陷阱** | 展示最高點 `vy = 0` 但 `vx ≠ 0`，最小動能 `KEmin = ½m(u cos θ)² ≠ 0`，且全程加速度維持 `a = g = 9.81 m s⁻²` 向下不變。 |
| **5** | **📏 直線聯立／相切** | 展示拋物線與直線 `y = mx + d` 聯立判別式 `Δ_ℓ = (b − m)² − 4a(c − d)`，強調展開時勿漏減 `m` 與 `d`；按「✨ 一鍵相切 (`Δ_ℓ = 0`)」以解析式 `d = c − (b−m)²/(4a)` 構造精確重根；預設關閉障礙牆免干擾相切示範。 |
| **6** | **🚗 2025 DSE 炮彈飛車** | 還原 2025 DSE Phy Paper 1B Q.2（`vx = 2 m s⁻¹`、`uy = 5 m s⁻¹`、`t ≈ 1.02 s`、`R = 2.04 m`）；切換小車等速 `a = 0`、加速 `a = +2`、減速 `a = −2` 與 `3-4-5` 對照；含並排仰角彈同步墜地、每 `0.25 s` 殘影標記、四輪十字花紋、地面/小車參考系切換，預設 `0.25x` 慢速播放。 |
| **7** | **🌙 地球 vs 月球** | 真實紋理 3D 地球與月球模型同場對照（`g = 9.81` vs `1.62 m s⁻²`），`T` 與 `R` 皆為 `6.06×`（地球 `33.0 m` vs 月球 `200 m`），遠景完整納入 200 m 軌跡；支援 `E/F` 雙目標循環切換。 |
| **8** | **🔭 總覽** | 將近景飛車（`2.04 m`）、中景平拋（`30.4 m`）與牆位（`56.3 m`）、遠景月球（`200 m`）置於同一 3D 坐標系，配備「尺度變焦」、「遠景對照重力 `g`」、「牆距 `xw`」、「牆高 `Hw`」滑桿與 `E/F` 三目標（地球 ↔ 月球 ↔ 飛車）循環特寫。 |

### 2.3 三視角與三行編號控制體系

- **頂部三視角**：`物理視角`（聚焦力學與運動學，保留軌跡狀態）、`數學視角`（聚焦直線聯立與判別式）、`雙科融合`（預設整合模式，切離後返回會還原原有預設）。
- **三行固定按鈕排位（絕不因寬屏自動併行）**：
  - **第 1 行（`1–8`）**：8 大情境預設。
  - **第 2 行（`A–F`）**：鏡頭與視覺圖層——`A 3D 立體視角`、`B 向量標註`（預設 **ON**，統一樣式 `v, θ, g`）、`C 3D 考點標籤`（切換預設時自動關閉防殘留）、`D 2D 考卷正視`、`E 落點／牆位特寫`（多目標循環）、`F 追蹤砲彈`（多目標循環）。
  - **第 3 行（`i–iii`）**：情境開關——`i 30°/60° 比較`、`ii 障礙高牆`、`iii 自由落體對照`（嚴格只於頁 1 與頁 8 出現）；頁 5 顯示「`iii ✨ 一鍵相切 (Δ_ℓ = 0)`」（按下黃色發光、未按統一灰色）；頁 6 置入飛車專屬加速度與參考系控制（互動按鈕全歸控制列，不塞入物理資訊框）。
- **資訊框、滑桿與小測**：
  - 物理與數學資訊框預設收起（登入畫面保持潔淨 3D 視口），點擊開啟後於右側上下堆疊並支援自由拖曳（`pointerdown` 不透傳至 3D 旋轉）。
  - 發射高度 `h₀` 與牆高 `Hw` 滑桿步距統一 **`0.1 m`**。
  - 格線比例尺自動三級切換（`0.5 m` / `10 m` / `25 m`）。
  - 6 題仿卷二 DSE 小測：作答後鎖定選項並記錄分數，完卷設總結畫面，開啟時保存模擬狀態、按關閉或 `Escape` 即自動還原。

### 2.4 37.5 秒 IG 一鏡到底宣傳片（方案 C）

- **節奏與聲畫**：`1080×1920`、`30 fps`（共 1,125 幀）、`128 BPM` 純節奏電子配樂＋SFX＋港式撞色大字，無旁白干擾視覺節奏，片尾 CTA「**DM『UNI+』免費試玩**」。
- **6 幕無縫運鏡**：以 2025 DSE 炮彈飛車 `a = 0 / +2 / −2` 快切作強鉤子（前 4–5 秒）→ 直接帶入旋轉斜角多砲陣交錯（無暗屏過渡）→ 穿過高台平拋、牆位判別式、相切直線與地球 vs 月球遠景一鏡拉通，最後定格三尺度全局圖。

### 2.5 10 段粵語導覽（Scheme A v2 音字分軌＋手機劇院模式）

- **音字分軌原則**：
  - **畫面字幕（`subtitle.zh`）**：保留書面語及精確數學符號（如 `Δ_w`、`vₓ ≠ 0`、`g = 9.81 m s⁻²`），方便學生對照考評用詞。
  - **TTS 配音稿（`tts_input`）**：轉寫為香港老師講解口語，**每句 ≤15 字**、**句號代替分號**（控制停頓 0.3–0.5 s）、先問／先睇現象再講公式、數字綁定日常錨點（如 `30.4 m` ≈ 一個籃球場、`200 m` ≈ 半個運動場跑道）、並將 `≠ / ½ / Δ_w` 展開為口語讀音，構成 `01`（三大約定）→ `09`（由 2 米打通至 200 米）的首尾呼應敘事弧。
- **手機劇院模式（方案 A+B）**：
  - 開啟導覽即鎖定**單行頂欄**＋隱藏繁雜假設欄；預設**單語字幕**＋一按 `⌄`/`⌃` 摺疊字幕；關卡膠囊改為**單行橫向滑動**（`scrollTo` 居中）；手機 HUD 讀數欄預設收起（`mobHudTab: 'hide'`）；底部「結束導覽 · 自由探索」固定條右側保留 `58px` 避讓母頁右下角 WhatsApp 懸浮掣。

---

## 三、🔴 高危黑名單：重複出現過的 5 大類錯誤（核對問題與最終根治）

> **編制說明**：本節專門收錄整個開發過程中**反覆發生 2 至 3 次以上**的同類錯誤。日後製作任何新 DSE 課題時，務必優先用本節逐一防呆。

| # | 重複錯誤類型（出現次數） | 曾核對出的具體問題（歷次反覆現象） | 根本原因分析 | 最終修正方案與落實位置 | 防止再犯的永久閘門 |
|---|---|---|---|---|---|
| **1** | **牆位判別式 `Δ_w` 文案、碰撞判定與預設命名自相矛盾**<br>*(重複 3 次)* | 1. 牆距雖有交點（`Δ = 0.59 > 0`），徽章卻寫 `Δ < 0 · 撞牆（無實根）`；擦頂 `Δ = 0` 從未觸發。<br>2. 預設名「Δ 跨越高牆」初版（`u=19, θ=42°, Hw=9.5`）及改版（`xw=44.5` 超出區間 `[12.1, 44.2]`）均實為撞牆，總覽卡仍寫「跨越高牆」。<br>3. 牆設於落點後（`xw=6 > R=3.7`）仍判 `hitWall=true` 並顯示地下負高度 `y=-3.81 m`。<br>4. 頁 5「直線聯立」在雙科融合曾預設開牆並於 `xw=34.1` 撞牆，干擾相切示範。 | 將「拋物線最高點是否及牆高（`Δ_w ≥ 0`）」與「牆距是否落在安全區間 `[r₁, r₂]` 內且 `xw ≤ R`」混為單一判定；修改預設座標後沒有同步更新預設名稱、文案及總覽卡描述。 | **`src/labScene3d.js`**：建立明確 5 態判定（`cleared` / `grazing` / `hit_low_peak` / `hit_wrong_dist` / `beyond_range`），`beyond_range` 設 `hitWall=false` 並隱藏負數 `y(xw)`。<br>**`src/labData.js`**：更名「`Δ_w 牆位判定`」、顯示安全區間 `x ∈ [r₁, r₂]` 及「停牆 `x=...` (無牆 `R=...`)」；頁 5 預設關閉障礙牆。 | `verify_lab_regression.mjs` 的 `PASS [4]` 與 `PASS [5]` 強制驗證 5 態輸出、頂點撞停及頁 5 預設無阻擋；凡改參數必須核對「**狀態碼、數學符號、視覺停球點、按鈕／總覽名稱**」四者完全一致。 |
| **2** | **切換三視角洗走用戶預設且返回不還原**<br>*(重複 2 次)* | 1. 在 `45° 最大射程` 切換「數學視角」跳轉至 `直線聯立`，切回「雙科融合」時停在 `直線聯立` 不還原。<br>2. 在 `直線聯立` 切換「物理視角」時強制跳往「高台平拋」，原有 `u=22, θ=48°` 軌跡無故消失。 | 視角切換函數直接覆寫 `state.preset`，缺乏進入單科視角前的狀態記憶堆疊，且物理視角過濾預設清單時過度強制重設。 | **`src/labApp.js`**：切入單科視角時保存切換前預設（如 `savedFusionPreset`），返「雙科融合」即完整還原；切入「物理視角」時保留當下軌跡物理參數，不再強跳「高台平拋」。 | 回歸腳本 `PASS [1]` 必須跑完整閉環測試：`45° → 數學視角 → 雙科融合` 及 `直線聯立 → 物理視角 → 雙科融合`，斷言軌跡與預設編號完全保留／還原。 |
| **3** | **多場景鏡頭未復位／多目標特寫與追蹤對錯目標**<br>*(重複 3 次)* | 1. 經手動旋轉鏡頭或從飛車切換至預設 1–5、7 時，鏡頭未回到該頁最佳預設角度。<br>2. 頁 7 月球 `200 m` 射程曾被舊鏡頭截斷在 `96 m`。<br>3. 頁 7 與頁 8 按 `E 落點特寫`／`F 追蹤砲彈` 時，只對準地球或錯對準 `44.5 m` 高牆，無法切換至月球（`200 m`）或飛車（`2.04 m`）。 | 預設切換未統一呼叫鏡頭重設；特寫與追蹤目標邏輯寫死單一座標 `stopX`，未針對雙球／三尺度情境建立目標輪替索引。 | **`src/labScene3d.js` & `src/labApp.js`**：每次切換預設強制還原對應預設鏡頭；頁 7/頁 8 的 `D`/`E`（或現 `E`/`F`）按鈕改為多目標循環（頁 7：地球 ↔ 月球；頁 8：地球 ↔ 月球 ↔ 飛車），並保證遠景 `camDist > 120` 納全 200 m。 | 回歸腳本 `PASS [8]` 與 `PASS [10]`：強制測試「手動 Orbit 旋轉 → 逐一按 1–8 驗 `camYaw/Pitch/Dist` 復位」及「在頁 7／頁 8 連續點擊特寫與追蹤按鈕驗證目標座標精確跳轉」。 |
| **4** | **響應式畫布壓扁、手機控制溢出與導覽 CSS Grid 軌道錯位**<br>*(重複 3 次)* | 1. 僅監聽 `window.resize`，開關滑桿列令 dock 增高時 WebGL 畫布垂直壓扁、3D 標籤錯位。<br>2. 直向與橫向手機將播放列擠出視窗，且單指拖曳旋轉與頁面捲動打架。<br>3. 手機開啟導覽後，頂欄＋假設欄＋雙語字幕＋控制列疊壓遮死 **100% 3D 畫布**。<br>4. 以 `display: none !important` 隱藏 `.assumptions-bar` 卻漏改 `#app` 的 `grid-template-rows: auto auto 1fr auto`，導致 `.controls-dock` 搶佔 `1fr` 出現 `285 px`（由桌面縮至手機時更達 `627 px`）空洞！ | WebGL 畫布尺寸未隨容器變動更新；在 CSS Grid 容器隱藏直屬子節點卻未同步重定義軌道數；測試僅在初始視窗寬度進行，未覆蓋「桌面開導覽後縮窗／Squarespace `743 px` 實高 iframe」。 | **`src/labApp.js`**：改用 `ResizeObserver` 監聽舞台尺寸、`setPointerCapture` + `touch-action: none`、sticky 播放列與 dock 內部捲動。<br>**`index.html` & `src/guidedTour.js`**（commits `b8dbbf5`、`4db1eed`）：加 `body.tour-open #app { grid-template-rows: auto 1fr auto; }`、手機劇院模式（A+B）與 `resize` 同步摺疊態、關卡膠囊改用容器 `scrollTo({ left })` 取代 `scrollIntoView()` 防帶捲外層網頁、右側留白 `58 px` 避開母頁 WhatsApp。 | 上線前強制實測 `390×844`、`390×743`（Squarespace iframe 實高）、`360×640`、`844×390` 及「桌面開導覽→縮至手機寬」，確認 `verify_lab_regression.mjs` `PASS [11]` 通過及**未遮擋畫布佔比 ≥ 70%**。 |
| **5** | **粵語 TTS 發音偏差、響度不一致與線上聲畫不同步**<br>*(重複 2 次以上)* | 1. **v1 音檔**：P0 錯讀（`01 g→J`、`03 R→E`）、P1 錯讀（`04 扣分→吐分`、`10 Δ_w→Delta Warp`）、`05` 偏大聲 `+1.6~2.3 dB`、機械讀「下標」。<br>2. **v2 初版**：`07` MP3 壓縮後 Whisper 認出異常，人耳試聽又發現 `03` 句首「平地」將 `平` 讀偏。<br>3. **線上實測**：Cloudflare Pages 播導覽時聲畫脫節 **`0.6–2.5 s`**（畫面早於旁白跳轉）。 | 單字母／多音字置於句首或無語境會令 TTS 引擎猜錯讀音；舊版 `guidedTour.js` 用牆鐘 `T.elapsed += dt` 在音檔未緩衝完即空跑、`SEEK_TOL = 1.0` 容差過寬、Cloudflare Pages 對 MP3 回傳無 `Content-Range` 的 HTTP `200` 令 Chrome seek 停滯，且未重度測 v2 音檔真實句點時間。 | **`scripts/build_tour_zh_v2.py` & `fix_03_range45.py`**：語境詞包覆（「喺平地」「地球重力加速度 G」「平地射程 R」）、改寫易錯詞（「扣分」→「失分」、「Δ_w」→「Delta W」）、3-take 雙層 CER 擇優、統一響度 `-20.4~-20.7 LUFS`、人耳終審。<br>**`src/guidedTour.js` & `src/guidedTourData.js`**（commits `0e136cf`、`6065815`）：Audio-Master 時鐘鎖定 `audio.currentTime`、`waitFrozen` 載入凍結、`audioBlobReady` `fetch`→`blob:` 預載繞過 Range 問題、`SEEK_TOL = 0.15`、重填實測 `timelineZh`/`focusZh`。 | 建立不可跳過之 6 步音頻發布鏈：G2P 檢查 → 3-take → 統一響度 → **Final MP3 覆核** → **人耳簽收（重點聽句首異讀字與單字母）** → **實測音軌時間碼並更新 `timelineZh` → 真實 CDN 頁面驗同步**。 |

---

## 四、完整錯誤與修正紀錄（按模組歸類）

### 4.1 數理精確度與 HKDSE 考評規範修正

| 編號 | 發現的問題 | 根因 | 最終修正位置與方法 |
|---|---|---|---|
| **M-01** | 配方法第 ② 步顯示 `−0.0203[(x − 24.7)² − (24.7)²]` 與第 ① 步 `−49.34x` 矛盾（`2×24.7=49.4`）；顯示係數推算頂點 `24.63` 與畫面 `24.7` 不一 | 混用 `toFixed(2)` 與 `toFixed(1)` | 精簡數學卡並全站統一 **`3 significant figures`**（3 sf）格式化；移除過時 `y ≈` 約等號 |
| **M-02** | 「牆高」預設 `9.5 m` 不在滑桿步距上（當時 `step=0.2`），微調即跳 `9.6` | 預設值與滑桿 `step` 未對齊 | 發射高度 `h₀` 與牆高 `Hw` 滑桿統一改為 **`step = 0.1`** |
| **M-03** | 「一鍵相切」用 `|Δ_ℓ| ≤ 0.015` 近似判定，畫面寫「剛好相切」同時卻顯示 `Δ_ℓ = 0.003` | 數值搜尋步距容差而非代數精確解 | `src/labScene3d.js` / `labApp.js` 改以解析式 `d = c − (b − m)² / (4a)` 直接構造 `Δ_ℓ = 0` 精確相切 |
| **M-04** | `θ = 90°` 豎直上拋以 `y(x)` 計算出現天文係數 | `vx0` 下限硬 clamped 至 `0.05` 仍代入二次函數 `y(x)` | 改用時間參數式 `x(t), y(t)` 渲染及計算 `θ = 90°`，`R = 0 m` 並標註「純豎直上拋」 |
| **M-05** | `Δ₀ ≥ 0` 晶片恆為真、多餘；全頁出現 3 個 `Δ` 符號 | 因 `a < 0, c = h₀ ≥ 0` 必有實根；符號未區分 | 刪除冗餘 `Δ₀` 晶片；全站統一區分 `Δ_w`（高牆）與 `Δ_ℓ`（直線聯立） |
| **M-06** | Core Maths 頁面使用微積分詞彙 `dy/dx = 2ax + b`；「評分參考必寫字眼」不符 DSE；小測寫「跨科 MC」 | 微積分屬 M1/M2；HKEAA 按 M/A 分逐行給分；卷二全為純數學題 | 改寫為切線斜率／對稱軸，改「1M/1A 給分點」，小測更名「仿卷二風格原創題」 |
| **M-07** | 重力考點寫死 `9.81`、加速度缺 `m s⁻²` 單位、能量條無質量 `m`、英文漏譯「頂點」與 `Hits Wall!`、撞牆凍結時無能量損耗說明 | 字串寫死或 i18n 遺漏 | 全數接入動態 `g`／i18n 字典、`m = 1 kg`、標示「未計碰撞反彈與能量損耗」 |
| **M-08** | 手繪樣條曲線輕微偏離真拋物線；預設參數多小數不利學生心算 | 採樣數不足及初速預設欠佳 | 提高軌跡曲線採樣貼合度；預設 2（45°）改用 `u = 28.0 m s⁻¹` |

### 4.2 UI、互動、無障礙與前端工程修正

- **按鈕排位與視覺層級**：鎖定 3 行按鈕網格（`1–8` / `A–F` / `i–iii`），於 `1920×1080` 寬屏下 `A–F` 仍穩居第 2 行；全站統一發光色階；頁 5「一鍵相切」按下時改回黃色高亮、未按保持一致灰色。
- **考點標籤與 HUD 管理**：3D 考點標籤改於 `A–F` 第 2 行（`C` 按鈕），**切頁即自動重置為關閉**；加入螢幕邊界夾制＋碰撞避讓防與 HUD 重疊；登入預設關閉兩張 HUD 卡片，展開後停駐右側並支援獨立拖曳。
- **炮彈飛車視覺還原**：將飛車按比例合理放大至最清晰尺寸，**四個車輪均補上十字花紋**以明確呈現滾動；射出後每 `0.25 s` 保留虛影標記；將車內物理框互動按鈕全數移入控制列，僅留純數據顯示。
- **播放列與無障礙（A11y）**：修正 6 元素導致播放列換行問題；為 9 個滑桿補上 `<label for>`／`aria-label`；加入 `Escape` 關閉彈窗與焦點還原；切換 English 時同步更新 `<html lang="en">`；加 `:focus` 與 `prefers-reduced-motion` 支援。
- **小測完整閉環**：補齊實時計分、作答後鎖定選項、總結畫面、`aria-live` 解析播報，以及關閉小測後自動還原打開前之模擬參數。
- **效能與載入穩定性**：暫停或分頁切背景（`visibilitychange`）停止每幀重算與 HUD 重寫；`preserveDrawingBuffer` 預設關閉；解除 `document.fonts.ready` 對啟動之阻塞並設本地字型後備；使用壓縮版 Three.js (`minified`)。

### 4.3 3D 宣傳片渲染修正（9:16 豎屏）

- **片頭與運鏡**：修正首 3 秒過亮與分鏡生硬問題，改為 6 幕方案 C「一鏡到底子彈時間」。
- **5–7 秒暗屏空檔（Act 2 視覺陷阱）**：
  - **問題**：第 5–7 秒畫面幾乎只見暗黑格線。
  - **根因**：`labScene3d.js` 會依畫面長寬比縮放參考距離：`9:16` 豎屏（`aspect = 0.5625`）時 `aspScale = Math.max(1, 1.35 / aspect) = 2.40`，導致系統要等到 `dist > 19.2` 才開始淡入中景軌跡、`dist ≥ 38.4` 才顯示中景向量；而原 Act 2 起點僅 `dist = 8.4`，結果中景物件全程被隱形！
  - **修法**：直接於 Act 2 以遠距斜角多砲陣交錯開場（`dist: 80 → 162`、`yaw: -0.76 → 0.03`、`tx: 15.5 → 27.5`、`ty: 1.5 → -3.5`），並經過微調避免左右兩側 3D 標籤貼邊裁切；經子代理檢查 4 張關鍵格截圖確認 4/4 PASS 後渲染最終 MP4。

### 4.4 已知遺留待清理小項（不影響教學與上線，下版順手清理）

1. **字體 404**：`index.html` 引用 `assets/fonts/NotoSansHK-VF.ttf` 與 `NotoSerifHK-VF.ttf` 目前於 `pages.dev` 回傳 404（雖自動優雅回退至系統港式繁體字型，仍建議補齊字型檔或移除失效預載標籤）。
2. **`dse-projectile-lab.html` 與 `index.html` 分叉**：正式倉庫 `promotion-tools` 內的 `dse-projectile-lab.html` 屬舊版靜態檔（不含導覽模組），切勿誤以為兩者位元組相同而只改單檔。
3. **Squarespace 手機容器位移**：在 `390px` 寬度下，Squarespace 外框 padding 令 `width: 100vw` 的 iframe 水平偏左 `x = -7.67px`，可於母頁 Embed Block CSS 微調外框邊距消除。
4. **Windows Shell 指令注意事項**：Windows PowerShell 5.1 傳入內嵌 `-c` / `-e` 引號容易截斷，跨多行腳本務必改用 here-string（`@' ... '@ | python -` 或 `node --input-type=module -`）搭配 `process.argv.slice(2)`。

---

## 五、必備技能（Skills）、Subagent 分工與技術工具鏈

### 5.1 技能（Skills）調用對照表

| 製作階段 | 必讀技能（`SKILL.md`） | 實戰用途與注意事項 |
|---|---|---|
| **3D 核心與渲染** | `threejs-fundamentals`、`threejs-materials`、`threejs-lighting`、`threejs-animation`、`threejs-scene` | 建立高精度拋物線、3D 地球與月球紋理著色、砲彈殘影、向量箭頭與相機預設復位架構 |
| **前端版面與除錯** | `ui-ux-pro-max`、`site-check`、`debugging-and-error-recovery` | 確立三行色階與面板排版、桌面/手機/WebGL 自動化體檢、系統性定位 CSS Grid 與狀態機根因 |
| **短片製作與擷取** | `threejs-reel`、`frame-capture`、`hyperframes` | 雙畫布逐幀確定性渲染、60/30 fps 虛擬時鐘擷取與合成 9:16 電影級 MP4 |
| **粵語配音與同步** | `canton-voice-agent` | MiniMax `speech-2.8-hd` 調音、港式字表 G2P 預檢、雙層 CER + GPU Whisper ASR 驗證、LUFS 響度對齊與人耳簽收 |
| **上線前審查** | `code-review` | 對照考評規格（Spec）與程式標準（Standards）雙軌檢查變更 |

### 5.2 Subagent 分工策略

1. **`browser` Subagent（預設 `Model: "flash"`）**：
   - 專門負責**真實線上環境驗收**（包括 `pages.dev` 直連與 `unipluseducation.com` Squarespace iframe 嵌入頁）、驗證 `console.error === 0`、點擊切換導覽／視角／小測、實測手機 `390×844` 與 `390×743` 版面佔比與聲畫 `currentTime` 同步狀態。
2. **`research` Subagent（只讀審查，遵循 `agy-fast` Rule 3）**：
   - 當對話上下文超過 ~150k token 或需要**批量檢視多張截圖／影片抽幀 PNG** 時，一律委派 `research` 子代理閱讀 PNG 並**僅回傳純文字檢核結果**（如標籤有否裁切、物件有否穿透），切勿在主對話連續直接讀取大量圖片，以免觸發 prompt cache 失效造成推論延遲暴增（40–97s/turn）。

### 5.3 核心技術與命令工具鏈

| 類別 | 具體工具／模型／指令 | 用途說明 |
|---|---|---|
| **3D 與無頭瀏覽器** | Three.js r169（minified）+ `puppeteer-core` + `chrome-headless-shell` (`--enable-unsafe-swiftshader`) | 免視窗環境離線執行 WebGL 渲染、宣傳片逐幀擷圖及 `verify_lab_regression.mjs` 12 大關卡回歸測試 |
| **影音處理與檢測** | `ffmpeg` / `ffprobe` (`loudnorm`、`ebur128` / `volumedetect`、`fps=30`) | 音軌母帶統一 `-20.5 LUFS`、封裝 48 kHz mono 128 kbps MP3、9:16 圖片序列＋128 BPM WAV 壓製成 H.264/AAC MP4 |
| **粵語 TTS 與雙 ASR** | MiniMax `speech-2.8-hd`（音色 `Cantonese_ProfessionalHost（F)`）、`minimax_say.py`、`g2p.py`、`cer.py`、`asr_verify.py`、本地 GPU `alvanlii/whisper-small-cantonese`（`hk-tts-eval` venv，需適時 `BypassSandbox: true`） | 每段生成 3 take，透過漢字 CER ＋ 粵拼/音節 CER 擇優，並以「最終交付 MP3」再跑 Whisper 確保壓縮後不飄音 |
| **版本控制與部署** | `gh` CLI / GitHub Contents & Git Trees API (`UniPlusEducation/promotion-tools` `main`) | 直接提交並觸發 Cloudflare Pages 自動部署（`gh` 網路指令設 `BypassSandbox: true`） |

---

## 六、官方考評依據、線上紀錄與檔案索引

### 6.1 香港考評局／教育局官方文件（逐字核對依據）

- **HKEAA《香港中學文憑考試 物理科數據及公式表》**：[`Phy-Formulae-E.pdf`](https://www.hkeaa.edu.hk/DocLibrary/HKDSE/Subject_Information/phy/Phy-Formulae-E.pdf)（確認 `g = 9.81 m s⁻²` 與標準單位寫法 `m s⁻²`）
- **EDB《數學課程及評估指引（中四至中六）》**：[`CA_2017_tc_202611.pdf`](https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/ma/curr/CA_2017_tc_202611.pdf) ／ [`CA_2017_e_202611.pdf`](https://www.edb.gov.hk/attachment/en/curriculum-development/kla/ma/curr/CA_2017_e_202611.pdf) ／ [`explancp_c.pdf`](https://www.edb.gov.hk/attachment/sc/curriculum-development/kla/ma/res/explancp_c.pdf)（確認 Core Maths 邊界、判別式「沒有實根／兩個非實根」、斜率與傾角用詞、微積分屬延伸部分）
- **HKEAA《考生手冊各科作答指引》**：[`5_25Instructions_on_Individual_Subjects_E.pdf`](https://www.hkeaa.edu.hk/DocLibrary/HKDSE/Candidate_Handbook/5_25Instructions_on_Individual_Subjects_E.pdf)（確認 3 significant figures 要求）
- **HKEAA《2026 數學必修部分卷一簡報會評卷參考》**：[`PowerPoint-MATH-CP1-2026.pdf`](https://www.hkeaa.edu.hk/DocLibrary/HKDSE/Subject_Information/math/PowerPoint-MATH-CP1-2026.pdf)（確認 M 分／A 分逐行給分規範）

### 6.2 正式環境關鍵 Git Commits（`UniPlusEducation/promotion-tools`）

1. **`0e136cf`**（`0e136cfb54a0892f3c884bbc9b5d5ab407921ba7`）：部署 Scheme A v2 10 段粵語 MP3 與 `src/guidedTourData.js`。
2. **`6065815`**（`6065815ea6a481c25419f2b8ea6a6e872929e105`）：升級 `src/guidedTour.js` Audio-Master 時鐘（鎖定 `audio.currentTime`、`waitFrozen` 載入凍結、`audioBlobReady` `blob:` 預載繞過 Cloudflare 無 Range HTTP 200、`SEEK_TOL = 0.15`）＋ 實測 `timelineZh` / `focusZh` 雙軌時間點。
3. **`b8dbbf5`**（`b8dbbf52be39f45d2364fe8b8f37199257e5413d`）：部署手機導覽劇院模式（方案 A+B）至 `index.html`、`src/guidedTour.js`、`src/labData.js`、`src/labApp.js`。
4. **`4db1eed`**（`4db1eed8a9c59462d1f93b089f75444863e5dfc7`）：修正 `body.tour-open #app` CSS Grid 軌道錯位（`grid-template-rows: auto 1fr auto`）及桌面→手機縮窗同步監聽。

---

## 七、下一套跨科 3D STEM 專案：標準作業流程（SOP）與上線前核對閘門

### 7.1 六階段標準作業流程（SOP）

1. **階段一：考評規格鎖定（開碼前必做）**
   - 下載或核對最新 EDB 課程指引與 HKEAA 公式表，先立規矩表：**常數精確值**（如 `g = 9.81 m s⁻²`）、**有效數字位數**（3 sf）、**必修 vs 延伸／物理標籤**（避免將 M1/M2 符號放進 Core Maths）、**狀態機定義**（所有臨界與異常分支需各有明確數學式與 UI 文案）。
2. **階段二：3D 引擎、參數與數學精確構造**
   - 儘量選用能產生清晰／整數核心數據的預設參數；極限角度（如 `θ = 90°`）以時間參數式代替 `y(x)`；特殊幾何（如「一鍵相切」）採用**解析構造**而非數值近似容差；所有物理模型假設常駐頁頂。
3. **階段三：分層 UI、響應式 Grid 與無障礙實作**
   - 依任務順序固定控制列排位（`1–N` / `A–F` / `i–iii`）並禁止寬屏併行亂序；WebGL 畫布一律以 `ResizeObserver` 同步尺寸；為滑桿與彈窗建立完整 `aria-*`／`Escape`／狀態保存與還原機制；CSS Grid 容器若會於某模式隱藏直屬子列，**必須在同一個選擇器內重寫 `grid-template-rows`**。
4. **階段四：自動化回歸腳本（`verify_lab_regression.mjs` 模式）**
   - 將每項數學公式、狀態分支、視角保存／還原、鏡頭復位、按鈕作用域、HUD 拖曳、i18n 漏譯、以及 4 種視窗尺寸／縮窗路徑寫進 headless Chrome 回歸腳本，作為每次改碼後的唯一事實來源。
5. **階段五：9:16 IG 宣傳片製作與抽幀檢核**
   - 若採用雙畫布一鏡到底渲染，**必須特別計算豎屏 `aspect = 0.5625` 帶來的 `aspScale` 淡入距離係數**，於實質幀擷取前先用測試幀確認首 5 秒無黑洞、左右標籤無裁切；交由 `research` subagent 抽查多張 PNG 回報純文字判定後再壓製最終 MP4。
6. **階段六：粵語導覽音字分軌、聲畫同步與實機／iframe 驗收**
   - 分離字幕文稿與 TTS 口語稿（≤15 字短句＋句號停頓＋語境包覆字母／多音字）；跑 3-take → 統一 `-20.5 LUFS` → Final MP3 Whisper 覆核 → **人耳簽收**；實測每句 MP3 真實秒數後更新 `timelineZh`，採用 `blob:` 預載＋Audio-Master 時鐘；最後派 `browser` subagent 在 **Cloudflare Pages ＋ 正式網站 iframe 實高環境**（含手機 `390×743` 劇院模式與 WhatsApp 按鈕避讓）完成最終實機確認。

### 7.2 上線前 15 項必檢閘門（Pre-Ship Gate）

- [ ] **常數與單位**：地球 `g` 是否鎖死 `9.81 m s⁻²`（無 `g=10`）、全站單位使用 `m s⁻¹`／`m s⁻²`、數值統一 3 sf？
- [ ] **課程邊界**：Core Maths 模式是否已排除 `dy/dx` 等延伸內容，且評分提示採「1M／1A 給分點」？
- [ ] **臨界與超出邊界分支**：`Δ = 0`（解析相切）、`θ = 90°`、目標在落點之外（`beyond_range`）等狀態與名稱、符號、視覺停位是否四者完全一致？
- [ ] **符號與假設常駐**：`Δ_w` 與 `Δ_ℓ` 是否清晰區分？忽略空氣阻力與能量計算質量 `m` 是否清楚標示？
- [ ] **視角與鏡頭閉環**：切換「物理／數學／雙科融合」後是否正確保留／還原預設？手動旋轉鏡頭後再切預設 1–8 是否復位至預設角？
- [ ] **多目標循環與按鈕清理**：多體／多尺度分頁（如地球 ↔ 月球 ↔ 飛車）的 `E`/`F` 按鈕是否能正常循環對焦？切換預設時 3D 考點標籤有否自動重置關閉？
- [ ] **雙語全覆蓋**：切至 English 後有否遺留中文（如「頂點」）、漏譯撞牆結果或忘記更新 `<html lang>`？
- [ ] **畫布與容器響應**：是否使用 `ResizeObserver`？開關任何抽屜／導覽時 `controls-dock` 有否產生空白軌道？
- [ ] **手機劇院與 iframe 實測**：於 `390×844` 與正式 iframe 實高 `390×743` 下，導覽開啟時未被遮擋的 3D 畫布是否維持 **≥ 70%**？橫掃膠囊有否誤捲父頁面？有否預留右下角懸浮按鈕避讓空間？
- [ ] **9:16 短片 `aspScale` 檢查**：豎屏鏡頭有否因寬高比係數令物件低於 `midFade` 閾值而變成空畫面？
- [ ] **粵語配音雙軌道與人耳簽收**：是否分開 `subtitle.zh` 與 `tts_input`？有否通過 3-take CER 擇優、`-20.5 LUFS` 響度統一、**Final MP3 覆核**及**真人耳聽簽收**？
- [ ] **聲畫同步實時鎖定**：是否已將 `timelineZh` 對齊實測秒數、啟用 Audio-Master（鎖定 `audio.currentTime`）及 `fetch → blob:` 預載解決 CDN Range 問題？
- [ ] **自動化回歸全綠**：改動後有否重跑 `node scripts/verify_lab_regression.mjs` 並取得全部項目 `PASS`？
- [ ] **線上海外連結驗證**：有否以 `browser` subagent 直接開啟正式網站（如 Squarespace 嵌入頁）確認 `console error = 0`、音檔播放與互動無異常？
- [ ] **安全與倉庫衛生**：交付文件與提交內容是否完全不含任何 API 金鑰、臨時測試檔或錯誤的重複 HTML 覆寫？

# 3D 人耳與聽覺力學模擬器 — 完整功能、踩坑實錄與 AI Agent 參考庫

> **用途**：供後續開發「HKDSE 3D 跨學科數理教學模擬器」之 AI Agent、技術人員及內容審校團隊直接查閱與複用，完整收錄現行功能規格、手機／內嵌版面標準、開發歷程踩坑與修復對策、Blender / Three.js 技能樹，以及防止同類錯誤重演的 6 道驗收閘門。

---

## 一、專案總覽、正式連結與資產／授權邊界

- **正式上線主頁**：https://www.unipluseducation.com/ai-learning/3dhumanear
- **部署目標倉庫（Uni+ Promotion Tools）**：https://github.com/UniPlusEducation/promotion-tools/tree/main/cross-topic/3d-ears-simulator （Cloudflare Pages 自動由 `main` 建置發布；舊個人 GitHub Pages 連結已關閉，切勿再推送至已關閉的舊 `origin`）
- **技術棧**：`Vite 6` + `React 19` + `TypeScript 5.8` + `Three.js r183` + `Blender 5.3`（Cycles GPU / PBR Bake）+ 深色醫學儀器風格 UI
- **共同製作與授權邊界**：
  - **程式碼、粵英雙語旁白與 DSE 自測題庫**：Uni+ Education 薈進教育版權所有（共同製作人：Dr Kaho Chan、Tai Sir、Michael Sir）。
  - **3D 基礎解剖幾何**：改編自 **Z-Anatomy / BodyParts3D（DBCLS）**，採用 **CC BY-SA 4.0**（檔案位於 `public/assets/human_ear.glb`、`public/assets/brain_cortex.glb`、`public/assets/pinna_thickness.png`），必須在頁面與文件保留明確署名與授權標示（例如左下角 `右耳解剖模型 · 3D Anatomy: Z-Anatomy / BodyParts3D (CC BY-SA 4.0)`）。
  - **Draco 解碼器**：`public/draco/*`（Google Draco，Apache-2.0）。
  - **導覽語音音檔**：`public/audio/tour_zh/*.mp3`、`public/audio/tour_en/*.mp3`，使用 MiniMax `speech-2.8-hd` 合成（粵語統一採用 `Cantonese_ProfessionalHost (F)`；英語採用 `WiseScholar`）。
  - **GEO / SEO / 網站嵌入套件**：[index.html](../index.html) 內含 Canonical URL、Open Graph / Twitter 大圖卡片、`WebApplication` JSON-LD 結構化資料與 `<noscript>` 教學摘要；配套行銷與 GEO 文件位於 [docs/geo/](../docs/geo/)。

---

## 二、完整現有功能與特色清單（已逐檔核對現行程式碼）

### 1. 主分頁 `3D 解剖`（`anatomy`）
- **26 個具名互動構造**（`PART_ORDER` 於 `src/data/earAnatomy.ts`）：涵蓋 **23 個解剖構造**（外耳、中耳、內耳、顱骨與襯層組織）及 **3 個純外觀完整封閉外殼**（`Auditory_Canal_Front`、`Eustachian_Tube_Front`、`Cochlea_Shell_Front`；`Temporal_Bone_Front` 已移除，切換至「外觀」模式時外耳道、耳咽管與耳蝸顯示完整 360° 封閉形態，不再殘留剖切缺口）。
- **視圖與拆解控制**：支援 **剖視（Cutaway）／外觀（Exterior）／X-Ray** 三模式切換、顱骨與軟組織開關、**0–100% 階層式拆解（Explode）**、**5 個鏡頭預設**（`正剖面全覽`、`3/4 立體視角`、`聽小骨特寫`、`耳蝸與半規管`、`外耳廓側面`）。
- **檢測儀面板（`InspectorPanel.tsx`）**：提供 **HKDSE 學科篩選器（「全部 ／ 跨科（物＋生）／ 生物」）** 與同步雙語 badge、區域顯示切換、單一部位隔離（Isolate）／隱藏、雙語構造筆記與引線標註開關；選中當下視圖隱藏的部位時提供視覺提示或模式連動，避免「點 A 見 B」或選中卻無反應。
- **獨立微觀場景：3D 柯蒂氏器（`CortiMicroStage` + `CortiInspectorPanel.tsx`）**：
  - **正確徑向剪切軸**：基底膜上下振動帶動蓋膜沿 **+Z / -Z 徑向** 剪切（非錯誤的 X 長軸），`+Z` 向較高纖毛傾倒為興奮、`-Z` 傾倒為抑制。
  - **內／外毛細胞形態與功能分離**：**1 行梨形內毛細胞（IHC，約 3,500 個）** 纖毛呈直線排列且不直接插入蓋膜、靠內淋巴流動推彎並承擔約 **95%** 傳入聽覺訊號；**3 行圓柱形外毛細胞（OHC，約 12,000 個）** 呈 V 形階梯纖毛插入蓋膜底並作主動長度機械放大。
  - **因果突觸放電與支持架構**：具 Deiters 支持細胞、網狀板與內外柱細胞構成的柯蒂氏隧道；僅在 `+Z` 興奮半週期從 IHC 底部突觸釋放金色脈衝，脈衝密度隨分貝音量提高。
  - **專屬微觀操控**：3 個專屬角度（橫切特寫、頂視排列、底視神經）、定格講解模式（動態／定格興奮峰／定格抑制谷）、8 個緊貼模型移動的微觀標註、以及耳蝸基部↔頂部音調定位條。

### 2. 分頁 `① 訊號轉換`（`transduction`）
- **物理 × 生物雙軌逐步流程**（`PHYSICS_TRANSDUCTION_STEPS` / `BIOLOGY_TRANSDUCTION_STEPS`）：完整示範「空氣疏密波（3D 縱波粒子）→ 外耳廓皮膚自然色收集（不誤染黃色高亮）→ 鼓膜放射狀膠原纖維振動 → 聽小骨槓桿 → 卵圓窗推入（圓窗反相外凸釋壓）→ 耳蝸行波與毛細胞去極化 → CN VIII 聽神經電脈衝 → 延遲載入的 Z-Anatomy 3D 大腦皮層（`brain_cortex.glb`）腦幹中繼站至顳葉聽覺中樞」。
- **單脈衝慢動作追蹤（Single-Pulse Relay）**：一鍵觸發單次訊號由外耳一路傳遞至大腦顳葉高亮點亮，釐清「圓窗與卵圓窗屬即時反相釋壓，而非大腦詮釋後才發生」。

### 3. 分頁 `② 壓強與分貝`（`pressure`）
- **中耳 26× 壓強放大交互計算**：
  - 明確並排 **HKDSE 物理教科書基準**（鼓膜／卵圓窗面積比 **20×** × 聽小骨槓桿 **1.3×** = **26×**，約 **+28.3 dB**）與 **生理實測估算**（$55\text{ mm}^2 / 3.2\text{ mm}^2 \approx 17.2\times \times 1.3\times \approx 22.4\times$）。
  - 提供 **「停用聽小骨 (1×)」** 與 **「3D 槓桿與力箭頭」** 疊加層，即時在 2D 力矩示意圖（具完整封閉卵圓窗鐙骨足板與對齊 `d_oval` 標示）及 3D 場景同步顯示壓強放大與能量損失差異。
- **分貝對數與波動物理**：
  - 採用聲強級參考值 $I_0 = 10^{-12}\text{ W m}^{-2}$ 標明 **dB (SIL)**：$L = 10\log_{10}(I/I_0)$。
  - 支援 **多聲源疊加**（2 部相同聲源 $+3.01\text{ dB}$）、**距離反比平方衰減**（距離加倍、壓強／聲強跌約 $-6.02\text{ dB}$）、**日常聲源預設**（耳語 25 dB 至演唱會／耳機高音量，標示 85 dB 聽損風險與 120 dB 痛閾）。
  - 提供 **近似 ISO 226 等響曲線（dB SPL，清楚標註示意／近似）**，以及外耳道 $25\text{ mm}$ 閉開管基頻共振（$v = 343\text{ m s}^{-1}$，$f_1 = v / (4L) = 3430\text{ Hz}$）。

### 4. 分頁 `③ 頻率分辨`（`cochlea`）
- **Greenwood 音調定位（Tonotopic Map）**：以 $f(x) \approx 165.4\,(10^{2.1(1-x)} - 0.88)$ 將 $20\text{ Hz}–20\text{ kHz}$ 精確映射至基底膜（$4\text{ kHz}$ 位於距基部約 **33%** 處，高頻基部、低頻頂部單調推進）。
- **3D 聯動與雙頻比較**：水晶透視耳蝸（Crystal 3D）同步將 3D 聽神經脈衝由當前共振峰位置發出（避免誤由固定起點發射）；支援 **自訂雙頻比較（$f_1$ 與 $f_2$）** 及 **日常聲音預設**（男聲 130 Hz、女聲 250 Hz、母音 1000 Hz、電話鈴／子音 3500 Hz、雀鳥叫 6000 Hz）。
- **2D 雙視圖 + 分頁內直入 3D 毛細胞微觀**：右上圖表可切換「耳蝸三腔展開剖面／三腔橫切面」，下方柯蒂氏器 2D 微觀具穩定無閃爍狀態標籤；分頁頂端提供「3D 毛細胞微觀」一鍵切換且保留全部 8 個 3D 標註。

### 5. 分頁 `病理與自測`（`pathology`）
- **5 種聽力與氣壓病理情境**：
  - `normal`（正常）
  - `blockedEustachian`（耳咽管阻塞）：細分為 **「飛機上升外凸 (`ascentOutward`)」**、**「傷風／下降內陷 (`fluDescentInward`)」** 與 **「吞口水／打呵欠平衡 (`equalized`)」**，連動 3D 鼓膜穹頂外凸／內陷變形、應力熱圖與嚴格限制於管腔內的閥門開合及氣流箭頭。
  - `conductiveLoss`（傳導性失聰）：說明中耳阻斷導致聽小骨幾乎靜止而鼓膜側仍見受阻振動能量。
  - `nihl`（噪音性高頻聽損）：臨床聽力圖明確顯示 **4 kHz 切跡（Notch）**，並於 3D 耳蝸基部與毛細胞微觀呈現受損狀態。
  - `boneConduction`（骨傳導路徑）：並排比較 **普通耳機（空氣傳導）**、**骨傳導耳機（繞過外耳／中耳直入耳蝸）** 與 **傳統助聽器（放大空氣聲）**，並標註網頁純音模擬僅作示意。
- **臨床聽力圖與合規免責**：繪製 dB HL 聽力圖（區分 dB HL 與 dB SPL／SIL），底部附清晰教育用途免責聲明；另設 **12 題 HKDSE 物理／生物自測題庫**（可依全部／Physical／Biology 篩選，含完整文字解說）。

### 6. 電影級 7 站導覽系統（Guided Tour v3，`GuidedTourOverlay.tsx` + `guidedTourData.ts`）
- **可自由拖曳與視窗邊界限制**：支援指標拖曳移動與雙擊重設位置。
- **互動時間軸與卡拉 OK 雙語字幕**：可拖動時間軸進度條＋7 站章節刻度（`m:ss / m:ss`），同步按進度高亮中／英雙語 HKDSE 關鍵詞；提供「粵語旁白／EN Voice」與「雙語字幕」開關。
- **微視窗 HUD + 3D 脈動瞄準環**：桌面左上角顯示 `即時力學與生理微視窗` 實時數據；3D 場景投射雙層脈動瞄準環與雙行功能標籤卡（如 `聽小骨鏈｜1.3× 槓桿放大力`、`卵圓窗｜20× 面積 → 26× 壓強`）。
- **每站專屬微互動條**：第 3 站支援 `正常 26× 放大` / `停用聽小骨 (1×)` / `淡化外耳與顳骨（Ghost Mode）`；第 4 站切換耳咽管 3 種氣壓平衡；第 5 站切換頻率與微觀毛細胞；第 6 站互動切換前／外／後半規管（點頭 Pitch、搖頭 Yaw、側傾 Roll）示範僅走前庭神經、不產生聽覺；第 7 站顯示全腦與顳葉並附 `重播導覽` 及 `▶ 進入 DSE 自測` 按鈕。

### 7. 系統級教學與無障礙能力
- **安全預設靜音純音引擎（`EarAudioEngine.ts`）**：僅於使用者手動開啟時建立 `AudioContext`，輸出增益上限鎖定 `<= 0.13` 保護耳機聽力，並標明壓縮保護。
- **課堂提問模式（`課堂提問` / `teachMode`）**：隱藏 3D 標註與自測正解，方便教師堂上先問後揭。
- **畫質 3 檔切換（`畫質：高／均／速`）**：可由使用者手動切換或依螢幕寬度自動降載（`high` 含 MSAA + MedicalGTAO + Bloom；`balanced` 關 GTAO；`fast` 關閉後處理以保流暢）。
- **語言持久化與 11 項 URL 深層連結參數**：支援 `localStorage`（`ear_sim_lang`）同步 `<html lang>`；支援 `?lang=`、`?tab=`、`?lock=1`、`?teach=1`、`?mode=`、`?view=`、`?quality=`、`?bone=`、`?labels=`、`?explode=`、`?motion=`。

---

## 三、手機簡潔版與內嵌網頁（Uni+ iframe）響應式設計規範

在實際部署至 Uni+ Education（桌面常見內嵌寬度約 `1180–1280px`、手機寬度約 `390×844px`，且母網頁右下角常駐綠色 WhatsApp 浮動按鈕）後，確立以下版面規則：

| 場景 | 斷點／尺寸 | 實作規則與保護區 | 達成效果 |
|---|---|---|---|
| **手機精簡導覽卡** | `window.innerWidth < 900`（`isCompactScreen`） | 導覽進行時自動隱藏 `InspectorPanel` 與底層工具列；導覽卡採精簡雙鈕頂欄（`收簡／展開`）、單行 `1..7` 數字步驟鈕、預設單語字幕（可切換雙語），寬度 `calc(100% - 82px)` | 釋出 **≥ 66% 淨空 3D 畫布**，右側留足 `74–82px` 避讓母站 WhatsApp 浮鈕 |
| **手機雙欄頂部／底部工具** | `< 900px` | 頂列簡化為標題＋`導覽`＋`純音`＋`語言`＋`更多`收納選單（收進課堂提問／畫質／重設）；分頁 `①②③`／病理支持 `3D 42% ↔ 28%` 一鍵縮放；底部操控列預設單條精簡欄，可點開 `44vh` 捲動抽屜 | 不再上下擠壓成細縫、無橫向溢位 |
| **桌面內嵌導覽底卡** | `>= 900px`（含 `1180×740` 窄桌面） | 傳入 `inspectorCollapsed` 至 `GuidedTourOverlay`；右側面板展開時改為 `left: calc(50% - 165px)`、`width: min(740px, calc(100% - 358px))` | 導覽卡居中於左側可用 3D 畫布，距右側 `3D 解剖構造檢測儀` 保持 `> 60–113px` 淨空 |
| **桌面 3D 雙行功能標籤** | `>= 900px` | `placedTourTargets` 設 `bottomSafeZone = 360`、`maxPillX = dims.w - (inspectorCollapsed ? 112 : 462)`，並執行向上＋向下雙向 `minGap = 54` 推開與左上 HUD 避讓 | 確保第 3 站「卵圓窗（20× 面積 → 26× 壓強）」等長標籤完全處於底卡上方（`+36px`）且距右側面板 `> 70px` |
| **第 7 站全腦鏡頭構圖** | `>= 900px`（尤其 `1180px`） | `brainCortex` 鏡頭設為 `cameraPos: [2.18, 0.26, 5.75]`、`cameraTarget: [2.32, -0.04, 0.06]` | 確保 1180px 窄桌面下整個大腦皮層與腦幹仍完全落於右側面板以左 |

---

## 四、開發歷程「中過的錯誤與踩坑大全」（症狀 → 根因 → 修復法）

### A. Blender 5.3 解剖建模、材質與穿模坑
1. **外耳道封閉／有空洞或網格起格**
   - *症狀*：剖視下外耳道入口被填實看不見通向鼓膜的路徑，或腔壁破洞起格。
   - *根因*：Z-Anatomy 原始骨道與軟組織布林剖切／Remesh 邊界未留開放管腔與高密度細分。
   - *解法*：在 `build_human_ear_pro.py` 重建開放 S 型導聲管腔並補強軟組織開口平滑與壁厚，於剖視與外觀視圖各自檢查透光通孔。
2. **「外觀」模式出現未封口剖面或殘留 `Temporal_Bone_Front`**
   - *症狀*：切至 `Exterior` 時，耳蝸、外耳道或耳咽管仍像剖開半邊、顳骨塊突兀遮擋。
   - *解法*：刪除多餘的 `Temporal_Bone_Front`，補齊 `Auditory_Canal_Front`、`Eustachian_Tube_Front`、`Cochlea_Shell_Front` 並透過 `CUTAWAY_PAIR_MAP` 在 `Exterior` 模式顯示完整 360° 封閉殼體。
3. **前庭／半規管與鼓室襯層（`Tympanic_Cavity_Lining`）或耳咽管重疊穿模**
   - *症狀*：轉動視角可見前庭、外半規管或耳咽管壁穿入中耳腔襯層。
   - *解法*：於 Blender 進行體素差集／空間退讓裁剪（`5b2f316`、`a17297c`、`31c37ba`），並以多角度渲染驗證零交錯穿模。
4. **耳蝸圈數與立體螺旋失真**
   - *症狀*：耳蝸外觀太扁平或圈數不足，基底膜展開與 3D 結構對不上。
   - *解法*：依真實人類 **~2.65 圈** 圓錐螺旋重建耳蝸殼體與基底膜（`31c37ba`），對齊卵圓窗／圓窗端點。
5. **神經線與腦幹之間出現斷裂懸空縫隙**
   - *症狀*：第 7 站放大時，前庭耳蝸神經（CN VIII）與大腦腦橋（Pons）間斷開不連貫。
   - *解法*：於 `EarSceneManager.ts` 提取真實神經斷面 24 分區輪廓（`audSlices` / `vestStump`），透過 `BrainCortexModule.buildProfiledLoftTube()` 沿 `CatmullRomCurve3` 無縫放樣接駁進入腦橋（`37b42ca`）。
6. **耳咽管氣流箭頭與閥門飄出管腔外**
   - *症狀*：閥門環與氣流粒子穿出 `Eustachian_Tube` 管壁。
   - *解法*：以管腔實測中心線與內徑取樣 `sampleInLumen(...)` 嚴格約束所有箭頭與顆粒半徑（`b4782a5`）。
7. **Procedural `Voronoi DISTANCE_TO_EDGE` 材質極性反轉**
   - *症狀*：骨小梁海綿孔與骨刺凹凸、色澤相反（洞變凸、骨壁變暗）。
   - *牢記規則*：`Voronoi DISTANCE_TO_EDGE` 的 **`0.0` 是細胞邊界**、**`> 0.1` 是細胞中心**。顳骨小梁必須將亮象牙骨壁與高 Bump (`1.0`) 放在 `0.00–0.11`，暗褐色骨髓孔洞與低 Bump (`0.0`) 放在 `0.16–0.40`；脂肪組織將紅褐分隔膜放 `0.00–0.05`，金黃脂肪球放 `0.10–0.38`。
8. **簡陋程序化大腦替換為真實 Z-Anatomy 大腦**
   - *症狀*：初版幾何大腦太假且未突顯顳葉聽覺中樞。
   - *解法*：`scripts/build_brain_cortex.py` 建置含皮層、顳葉聽覺中樞、小腦與腦幹並烘焙 AO 紋理的 `brain_cortex.glb`，再以 Draco 壓縮與延遲載入（`4084c89`、`44650d4`）。

### B. Three.js 渲染、動畫與物理模型坑
1. **神經電脈衝因「車輪效應（Wagon-Wheel Aliasing）」看似倒流**
   - *症狀*：調高頻率或特定速度下，聽神經上的亮點顆粒視覺上往回退回耳蝸（`1797185902475_6d17cc77.jpg`）。
   - *根因*：電脈衝流動速度直接乘上跟聲頻連動的高倍率 `simTime`，每幀相位步進超過半個顆粒間距，形成視覺時間混疊（Temporal Aliasing）。
   - *解法*：於 `EarSceneManager.ts` 把脈衝前進時間 **`pulseTime` 與聲波高頻振動 `simTime` 解耦**，保持順向單調上行進腦幹（`247077a`）。
2. **`dt` 上限截斷導致攝影機飛行動畫在低 FPS／軟件渲染下嚴重落後**
   - *症狀*：`animate()` 內 `dt = Math.min(this.timer.getDelta(), 0.05)`，當環境只有 ~5–8 FPS（或 `brain_cortex.glb` 上傳 GPU 卡頓）時，原本 0.9 秒的飛行動畫拖長成 4–6 秒，導致導覽旁白已播完下一段、鏡頭仍停在耳廓或被右側面板遮住大腦。
   - *解法*：`splineAnim` 與 `cameraAnim` 改以 **`performance.now() - startTimeMs`** 真實經過時間計算歸一化進度 `u`（`EarSceneManager.ts`），物理解算阻尼仍保留安全 `dt`。
3. **柯蒂氏器 3D 微觀初版軸向錯誤、內外毛細胞無差別且神經無因果性**
   - *症狀*：初版纖毛沿長軸 X 左右擺動、IHC/OHC 形狀相同且全部插進蓋膜、金色脈衝固定循時間出現與纖毛偏轉方向無關。
   - *解法*：全面重構 `CortiMicroStage`（`44ba8d5`）：改為繞 X 軸傾倒之 **徑向 Z 軸剪切**；分拆梨形 IHC（直線短纖毛不碰蓋膜）與圓柱形 OHC（V 形纖毛嵌入蓋膜）；僅在興奮半週期（`+Z`）於 IHC 底部突觸釋放脈衝；並加入微觀鏡頭角度預設與進入 ③ 頻率分辨分頁時的 8 標註保留（`4ebb7cf`、`e04ca58`）。
4. **外耳廓（Pinna）在「訊號轉換」分頁誤染為整塊黃色**
   - *症狀*：進入 `① 訊號轉換` 第一步時高亮材質覆蓋整個耳廓底色，失去皮膚真實感（`a28ddfb`）。
   - *解法*：針對含膚色紋理與 SSS 的外耳廓採用細微輪廓緣光／限制自發光強度，保留自然膚色。
5. **耳蝸音調定位線性 `log10` 映射錯位**
   - *症狀*：初版把 4 kHz 擺在距基部 ~16%、8–20 kHz 全擠在最前端，對不上臨床 4 kHz NIHL 切跡位置。
   - *解法*：全面統一改用 Greenwood 公式（`freqToBasilarNorm`，4 kHz 位於 ~33.4%），同時讓 3D 聽神經脈衝確實從當前活躍共振峰位置發出（`44650d4`、`d126cdb`）。
6. **分頁切換殘留半規管平衡高亮、點擊隱藏外殼「點 A 見 B」**
   - *解法*：切換分頁時重設 `balanceAxis = 'none'`（`d126cdb`）；在 `InspectorPanel` / `selectPart` 處理不同視圖下成對外殼的可見性連動或提示，防止選中隱藏網格無反應（`44650d4`）。
7. **2D SVG 示意圖細節失真與狀態標籤跳動**
   - *症狀*：2D 壓強圖中的鐙骨足板開叉、缺乏完整卵圓窗接觸面；2D 柯蒂氏器右上方「纖毛向右彎曲／靜息」膠囊隨寬度變化引起版面抖動（`cb2eea2`、`54c2f69`）。
   - *解法*：修正 SVG 閉合足板與對齊標示，並固定徽章尺寸防止跳動。
8. **冷載體積過大（> 5 MB）拖慢首屏**
   - *解法*：把 `brain_cortex.glb` 改為進入「訊號轉換」或導覽第 7 站時 **Lazy Load**，並加上載入進度百分比與預編譯 `compileAsync()`。

### C. HKDSE 學科術語、物理定義與合規坑（已鎖入回歸腳本檢查）
| 錯誤／問題 | 正確修正與原因 |
|---|---|
| 錯別字「**蹬骨**」 | 正確解剖名為「**鐙骨**」（Stapes，馬鐙之鐙） |
| 錯別字「**顎帆張肌**」 | 應為「**腭帆張肌**」（Tensor veli palatini，上腭之腭） |
| `Spiral organ containing perilymph...` | Spiral organ＝**柯蒂氏器**（位於中階內淋巴），不是整個耳蝸，不可混稱 |
| 「前庭＝平衡感知**中樞**」 | 改為平衡**感受器**（真正中樞是大腦／小腦） |
| 畫面殘留內部標籤 `[WEAK]` 或補習筆記頁碼 `MichaelY P.13` | 全面刪除內部開發標記，改寫為「課程常見答法／DSE 常考重點」 |
| 「DSE **高頻**考點」混同「聲音**高頻**」 | 統一改為「**常考**考點」，消除中文歧義 |
| 英文滑桿把「高／低頻」寫成 `High/Low Pitch`，又與 `Pitch/Nodding` 撞詞 | 統一改用 **`Frequency`**（物理客觀頻率，Pitch 屬主觀音高）；半規管用 `Nodding (Pitch Axis)` 明確區隔 |
| 耳咽管阻塞只寫「鼓膜外凸」未分升降情境 | 依 DSE 生物得分鏈保留凸出說明，同時在互動上明確拆出「飛機上升外凸」vs「傷風／下降內陷」＋「吞嚥／打呵欠平衡」 |
| 雙頻比較按鈕寫 `(+300 Hz)` | 易誤導為主頻加 300 Hz，已改為自由雙頻（$f_1$ 與 $f_2$）比較與明確按鈕名稱 |
| 英文文法 `less hair cells` | 可數名詞改為 **`fewer hair cells`** |
| 未區分 **dB SIL / dB SPL / dB HL**、缺耳機增益壓縮註記與醫療免責 | 狀態列明確標註 **`dB (SIL)`**，ISO 圖標 **`dB SPL（近似）`**，聽力圖標 **`dB HL`** 並於聽力圖下方置放教育用途免責聲明 |

### D. 語音配音（TTS）與導覽同步坑
1. **引擎選定與跨平台不可用備援**：`gemini-3.8-flash-tts` 當下無可用配額／權限，成功轉用 **MiniMax `speech-2.8-hd`**（國際站 API）配合 `canton-voice-agent` 流程驗證。
2. **粵語多音字與聲線一致性**：初期曾出現「卵／咽」讀音偏差及男／女聲混用問題，最終統一全套中文 7 段旁白為 **`Cantonese_ProfessionalHost (F)`** 女聲，英文統一 **`WiseScholar`**，並微調語速（~1.12）及重錄異常字詞。
3. **雙語音檔時長不同步**：中、英旁白實際秒數不同（例如第 2 段中文 11 秒、英文 8 秒），`tourStage` 必須同時維護 `durationSec` 與 `durationSecEn` 才不會出現字幕過早切走或空等（`67df2ca`）。
4. **進入微觀場景時字幕錯配**：第 7 站若殘留字幕在微觀柯蒂氏器畫面會讓學生誤以為仍在講解大腦；已修正微觀切換與階段狀態連動。

### E. 手機版、第三方內嵌與工具部署坑
1. **手機導覽滿屏遮擋模型**：導覽卡、右側面板與底部工具列同時展開，導致 3D 模型僅剩一條細縫。見第三節手機精簡版規範修復。
2. **桌面內嵌（`1180px`）底卡與右側面板重疊、標籤被裁切**：最初底卡置中於整個畫布（`left: 50%`）而忽略右側固定 `308px` 面板，導致右側重疊且偏下的「卵圓窗」雙行標籤被底卡與面板左緣夾殺。見第三節桌面安全區規則修復。
3. **舊網址關閉與目標倉庫清理**：`Tai-sura/3D-ear-simulator` 已停用，需複製 `dist/` 至 `UniPlusEducation/promotion-tools` 的 `cross-topic/3d-ears-simulator/`，**且每次更新必須先刪除舊 Hash 的 `assets/index-*.js` / `index-*.css`**，避免倉庫累積大量死檔。
4. **Windows 環境自動化踩坑**：
   - OneDrive 同步目錄內 `.git/index.lock` 在沙盒下可能被拒寫，需先試沙盒、再視權限按規範重試。
   - Playwright 驗證 3D/GLB 網頁 **禁止使用 `waitUntil: 'networkidle0'`**（易掛死），應使用 `domcontentloaded` + `waitForFunction(() => window.__ready === true)`，並在截圖前等待攝影機世界座標實質收斂。

---

## 五、對應技能樹（Skills）與既有參考內容導覽

### 1. 本專案必備技能清單（開發同系列 3D DSE 教材時請先讀取）

| 領域 | 技能名稱 | 實戰用途與觸發時機 |
|---|---|---|
| **專案專屬契約** | `ear-anatomy-pbr-pipeline`（[SKILL.md](../.agents/skills/ear-anatomy-pbr-pipeline/SKILL.md)） | 本專案 26 零件命名契約、Cycles GPU Bake 參數、`Voronoi` 極性規則、`qa_check.py` 與 Three.js 渲染架構 |
| **Blender 5.3 建模與品檢** | `blender-core`、`blender-5-api` | **凡寫 `bpy` 腳本前必讀**：Blender 5.x 新版 API 差異（Slotted Actions、`compositing_node_group`、Principled BSDF v2、EEVEE ID） |
| **Blender 幾何檢查閘門** | `blender-asset-qa`、`scripting-blender-scenes` | 檢查破面、法線翻轉、穿模重疊、未套用縮放、孤立碎片與多角度自動審查圖表 |
| **Blender 燈光與烘焙** | `blender-lighting-lookdev`、`blender-rendering` | 統一診斷 PBR 紋理與 Cycles OPTIX 烘焙、AgX 色彩管理與打光 |
| **Three.js 渲染與優化** | `threejs-fundamentals`、`threejs-materials`、`threejs-lighting`、`threejs-shaders`、`threejs-postprocessing` | `MeshPhysicalMaterial` 調校、`onBeforeCompile` 頂點／片元著色器補丁、`RectAreaLight` + PMREM + GTAO + Bloom 管線 |
| **Three.js 互動與效能** | `threejs-asset-pipeline`、`threejs-performance`、`threejs-animation`、`threejs-interaction`、`exploded-view` | `gltf-transform` Draco/WebP/KTX2 壓縮、Zero-GC 渲染迴圈、拆解動畫、3D 射線拾取與引線標註避讓 |
| **跨瀏覽器自動驗收** | `site-check`、`chrome-devtools`、`debug-optimize-lcp`、`a11y-debugging` | 多解析度（1440／1180／768／390）Headless WebGL 像素檢查、FPS／Draw Call 量測、無障礙與 LCP 優化 |
| **粵語配音與前端 UI** | `canton-voice-agent`、`ui-ux-pro-max`、`debugging-and-error-recovery`、`code-review` | 粵語 TTS 音準／多音字／CER 查核、深色儀器 UI 設計系統與結構化除錯 |

### 2. 本機參考資料庫檔案地圖

| 檔案路徑 | 內容摘要 |
|---|---|
| [references/README.md](./README.md) | 技術參考包總目錄與 Blender / `gltf-transform` / Vite 驗證標準指令 |
| [references/auditory-anatomy-physics-spec.md](./auditory-anatomy-physics-spec.md) | HKDSE 物理與生物精確生物參數常數（25 mm 耳道、20×1.3=26×、Greenwood、$I_0$、考綱邊界） |
| [references/threejs-ear-rendering-guide.md](./threejs-ear-rendering-guide.md) | 全部構造的材質參數表、GLSL 補丁、PMREM + RectAreaLight + MedicalGTAOPass 與畫質分級契約 |
| [scripts/build_human_ear_pro.py](../scripts/build_human_ear_pro.py) | Blender 5.3 自動建置人耳 GLB、烘焙 PBR 與倒置法線厚度貼圖之核心腳本 |
| [scripts/build_brain_cortex.py](../scripts/build_brain_cortex.py) | Blender 5.3 自動抽取 Z-Anatomy 大腦／腦幹／顳葉聽覺中樞並對齊腦橋接駁座標之腳本 |
| [scripts/verify_content_regression.mjs](../scripts/verify_content_regression.mjs) | 關鍵詞禁詞掃描與 HKDSE 物理數學公式自動回歸測試 |
| [scripts/verify_site_check.mjs](../scripts/verify_site_check.mjs) | Desktop / Tablet / Phone / `prefers-reduced-motion` 自動化 WebGL 與 DOM 檢查腳本 |
| [docs/geo/](../docs/geo/) | Uni+ Squarespace AIO/GEO 知識庫、速查小抄 HTML、YouTube 發布包與 GEO 追蹤基線 |

---

## 六、防止下次再出現相同錯漏的「6 道強制閘門 SOP」

任何 AI Agent 在製作或修改 3D 跨學科教具並準備上線前，**必須按序通過以下 6 道檢查**，未通過前不得宣告完成：

1. **閘門 1｜Blender 3D 結構與物理極性檢查**
   - 先讀 `blender-5-api` 與 `blender-asset-qa`；檢查內外空間（如管腔、腔室、神經接駁口）有否穿模或被堵死；檢查 `Voronoi DISTANCE_TO_EDGE` 細胞邊界／中心極性；確認所有互動零件與外觀封蓋零件皆為獨立命名 Mesh，並在 Blender 跑完 `qa_check.py`（`"pass": true`）與 `gltf-transform validate`。
2. **閘門 2｜HKDSE 學科術語、公式與授權回歸（自動化）**
   - 建立類似 [scripts/verify_content_regression.mjs](../scripts/verify_content_regression.mjs) 的回歸腳本，把所有**已知錯別字／超綱詞／內部殘留記號**列入 `BANNED_STRINGS` 每次必跑；檢查公式基準（如 `26×`、`+3.01 dB`、`-6.02 dB`、`3430 Hz`、Greenwood `4 kHz @ 33%`）、單位標註（`dB SIL / SPL / HL`）、醫療免責與 `CC BY-SA 4.0` 出處。
3. **閘門 3｜Three.js 動畫確定性與效能預算**
   - 凡攝影機飛行動畫或導覽時間軸，必須以 `performance.now()` 真實經過時間驅動（不可只靠 clamped `dt` 累加）；週期流動粒子（神經脈衝／聲波）的相位時間必須與高頻振動分離以防車輪倒轉錯覺；重型次級模型（如大腦）採 **Lazy Load**；在 `high` 畫質與手機 `fast` 下檢查實測 FPS 與無 `console`/`pageerror`。
4. **閘門 4｜四種真實視窗 DOM 碰撞＋視覺截圖雙驗**
   - 上線前必須在真實載入後的瀏覽器測量：
     1. 寬桌面（`1440×900`）
     2. **窄桌面／第三方內嵌常用寬度（`1180×740`）**
     3. 平板（`768×1024`）
     4. **手機（`390×844`）**
   - 程式化驗證所有 `calloutRect` 與 `tourDockRect`、右側 `aside` 邊界 **完全零重疊、零裁切**，並預留右下角第三方浮動按鈕安全區（`74–82px`）；接著必須打開截圖實際目視檢查（在主對話應委派唯讀 `research` subagent 檢視截圖回傳純文字結論，保持快取與上下文潔淨），禁止只信 DOM 數字而不看圖。
5. **閘門 5｜多語配音（TTS）與字幕時間軸鎖定**
   - 中文語音必用 `canton-voice-agent` 檢核多音字（如 `卵`、`咽`、`鐙`）並鎖定單一核准聲線；中英文各自設定獨立的 `durationSec` 與 `durationSecEn`；切換子場景（例如進入微觀視角）時字幕與指令列必須即時跟隨切換。
6. **閘門 6｜乾淨發布與線上實頁終檢**
   - 建置後推送至目標發布倉庫（現為 `UniPlusEducation/promotion-tools` 的 `cross-topic/3d-ears-simulator/`）時，同步清除舊 Hash 的 `assets/index-*.js`／`.css`；推送後透過遠端 API 驗證新 Hash 已寫入 `index.html`，最後實際開啟正式公開連結（https://www.unipluseducation.com/ai-learning/3dhumanear）確認載入的正是最新 JS Bundle、功能互動正常且畫面無破版。

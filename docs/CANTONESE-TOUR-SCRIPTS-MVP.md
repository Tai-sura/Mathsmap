# 《一個點嘅旅程》V2.5–V3.2 雙語三軌語音導覽講稿及發音詞庫

> **規格狀態**：方案 `1A + 2B`（共 10 站 × 3 軌 = **30 段獨立 MP3 已生成並整合至 `audio/manifest.json`**）  
> **製作引擎**：MiniMax `speech-2.8-hd`（`t2a_v2`）＋ 本地原生 DSP 響度母帶管線（`libsoxr` ＋ ITU-R BS.1770-4 ＋ `libmp3lame` ＋ `libmpg123`）  
> **唯一定義源（SSOT）**：所有導覽結構、聲線參數、發音詞典及講稿均與 [`scripts/voice_manifest.json`](../scripts/voice_manifest.json) 逐字同步。

---

## 一、三軌聲線配置與音訊母帶標準

本版本統一採用歷代《3D Human Ear》及《3D Human Eye》驗證的男女聲線分工，將「主導覽講解」與「火柴人小老師點撥」在聽覺上明確分離，確保課堂演示與手機自學均清晰不串音：

| 音軌 Track | 輸出路徑 | 角色定位 | MiniMax `voice_id` | 語速 `speed` | `language_boost` |
|---|---|---|---|---:|---|
| `tour_zh` | `audio/tour_zh/00-s0.mp3` – `09-s9.mp3` | 主導覽旁白（粵語女聲） | `Cantonese_ProfessionalHost（F)` | `1.10` | `Chinese,Yue` |
| `tutor_zh` | `audio/tutor_zh/00-s0.mp3` – `09-s9.mp3` | 互動小老師點撥（粵語男聲） | `Cantonese_ProfessionalHost（M)` | `1.08` | `Chinese,Yue` |
| `tour_en` | `audio/tour_en/00-s0.mp3` – `09-s9.mp3` | Main Guided Narration (English Male) | `English_WiseScholar` | `1.04` | `English` |

### 母帶與驗證契約（Audio-Master Contract）

- **取樣率 / 位元率 / 聲道**：統一輸出 **48 kHz / 128 kbps / Mono (CBR)** MP3（與《3D Human Ear》生產標準對齊）。
- **目標響度與峰值保護**：依 **ITU-R BS.1770-4** K-加權閘控量度並歸一化至 **−20.5 LUFS**，軟限幅峰值上限 **−1.5 dBFS**；編碼後由 `libmpg123` 重解碼覆測響度，規定落入 **[−21.2, −19.8] LUFS** 容差帶。
- **Scheme A v2 音字分軌**：
  - `subtitle` 顯示準確數學符號與公式（如 `x ≥ 0`、`m₁ × m₂ = −1`、`Δ = 0`、`A = −2(x−6)² + 72`）。
  - `ttsInput` 全面轉化為自然香港口語及全寫讀法，**嚴禁出現原始數學／Unicode 符號**（`≥ ≤ ≠ ⊥ ⇒ → ² ³ ˣ ₁ ₂ ′ × − Δ | ∞ ± △ ° $ / _`），粵語子句控制於 **15–18 字以內**。
- **Audio-Master `blob:` 預載同步**：前端 [`TourAudioEngine`](../src/tourAudioEngine.js) 透過 `preloadAudio()` 將 MP3 預載為 `blob:` URL，確保字幕進度、鏡頭與互動小老師表情依實際音訊播放時間驅動。

---

## 二、HKDSE 數學粵語／英語發音校對詞庫

### 2.1 `pronunciationDict` 合成字典設定

| 語言 | Dict Rule (`pronunciation_dict.tone`) | 用途說明 |
|---|---|---|
| 粵語 (`zhTone`) | `PiP/畫中畫` | 確保教學畫中畫組件以粵語「畫中畫」自然讀出，避免逐字母誤讀 |
| 粵語 (`zhTone`) | `Euler/歐拉` | 統一歐拉線（Euler line）中文譯名發音 |
| 粵語 (`zhTone`) | `Delta/Delta` | 保持判別式 $\Delta$ 在港式課堂習慣下自然讀作「Delta」 |
| 英語 (`enTone`) | `PiP/picture in picture` | 英文導覽以完整詞組讀出畫中畫視窗 |
| 英語 (`enTone`) | `DSE/D S E` | 避免英文模型把縮寫連讀成單音節字 |
| 英語 (`enTone`) | `HKDSE/H K D S E` | 強制逐字母清晰拼讀 HKDSE |
| 英語 (`enTone`) | `GB/G B` | 數據用量單位讀作 `G B`，避免誤作其他縮寫 |

### 2.2 講稿撰寫與術語規範（口語避雷清單）

| 類別 | 畫面公式／常見寫法 | `ttsInput` 口語處理 | 避雷原因 |
|---|---|---|---|
| 數據單位 | `10 GB`、`GB` | `十 G B`、`每 G B`（英文讀 `gigabytes`） | 加空格避免中英連音吞字 |
| 變數與坐標點 | `x`、`P₁, P₂`、`P′`、`x = k` | `用量 x`、`點 P 一`、`點 P 二`、`點 P 撇`、`x 等於 k` | 用中文字詞包裹單一拉丁字母，防聲調飄移 |
| 乘積與斜率 | `m₁ × m₂ = −1`、`1/2`、`−0.5` | `斜率 m 一乘以 m 二，必須等於負一`、`二分一`、`負零點五` | 清除 `×`、`−`、`/`、`₁`、`₂` 等無法直讀符號 |
| 冪次與係數 | `2x² + 2y²`、`3·2ˣ` | `二 x 平方，加二 y 平方`、`三乘二嘅 x 次方` | 清除上標 `²`、`ˣ` 與點乘符號 |
| 領域限定詞 | `0 < x < 12`、`x ≥ 0`、`> 0` | `大過或等於十二`、`大過或等於零`、`嚴格大於零` | 避免比較符號於不同 TTS 系統出現跳字 |
| 對數與判別式 | `log-log`、`log_b(k)`、`Δ = 0` | `雙對數`、`底數嘅 c 次方`、`判別式 Delta 等於零` | 口語化區分基數、真數與截距關係 |
| 公開試用語 | 常見錯誤／失分提醒 | 統一使用「失分」「高危失分位」 | 避免使用不自然的同義誤譯用字 |

---

## 三、全十站三軌導覽講稿明細（S0 – S9）

> 以下所有 `id`、`outFile`、`title`、`academic`、`subtitle`、`ttsInput` 與 `riskTerms` 均直接對應 [`scripts/voice_manifest.json`](../scripts/voice_manifest.json)。

### S0｜Scene 0：兩個收費計劃之戰（交點與定義域）

- **主導覽粵語 `tour_zh`**（`tour_zh_00_s0` → `audio/tour_zh/00-s0.mp3`）
  - **標題**：兩個收費計劃之戰：交點與定義域
  - **學術摘要**：聯立兩條一次方程可得兩方案收費相等之交點，惟實際數據用量須滿足 x ≥ 0。
  - **畫面字幕**：計劃 A ($100x) 與計劃 B ($400+$60x) 於 (10 GB, $1000) 相交；實際用量須滿足 x ≥ 0。
  - **語音講稿 (`ttsInput`)**：
    > 你有冇諗過。兩張電話月費單，可以畫成兩條直線。計劃 A，每 G B 收一百蚊。計劃 B，月費四百蚊，加每 G B 六十蚊。試下拖動用量 x。你會睇到喺十 G B，兩個計劃同時收一千。呢個交叉點，就係聯立方程嘅解。
  - **高危檢核詞**：`G B`, `計劃 A`, `計劃 B`, `用量 x`

- **小老師粵語 `tutor_zh`**（`tutor_zh_00_s0` → `audio/tutor_zh/00-s0.mp3`）
  - **標題**：小老師點撥：負數交點定義域陷阱
  - **學術摘要**：即使代數聯立解存在，當 x < 0 時不符實際數據用量定義域，兩方案在 x ≥ 0 不相交。
  - **畫面字幕**：小老師提醒：代數算出負數交點時，實際 x ≥ 0 範圍內兩計劃永不打和！
  - **語音講稿 (`ttsInput`)**：
    > 小心定義域陷阱。如果你改咗收費參數，兩條線可能喺負區相交。記住。實際用量 x，一定要大過或等於零。喺呢個範圍內，兩個計劃唔會打和。
  - **高危檢核詞**：`定義域`, `用量 x`, `負區`

- **主導覽英語 `tour_en`**（`tour_en_00_s0` → `audio/tour_en/00-s0.mp3`）
  - **Title**: Two Tariff Plans: Intersection and Practical Domain
  - **Academic**: Solving two linear equations yields the break-even intersection, subject to x >= 0.
  - **Subtitle**: Plan A ($100x) and Plan B ($400 + $60x) cross at (10 GB, $1000) under practical domain x ≥ 0.
  - **語音講稿 (`ttsInput`)**：
    > Two phone tariff plans naturally form two straight lines. Plan A charges one hundred dollars times usage x in gigabytes, while Plan B starts at four hundred dollars plus sixty x. Drag usage x to see both plans meet at ten gigabytes and one thousand dollars, giving the simultaneous solution, provided practical usage x is greater than or equal to zero.
  - **Risk Terms**: `Plan A`, `Plan B`, `usage x`, `one thousand dollars`

---

### S1｜Scene 1：聯立方程三結局與一般式垂直線

- **主導覽粵語 `tour_zh`**（`tour_zh_01_s1` → `audio/tour_zh/01-s1.mp3`）
  - **標題**：聯立方程三結局與一般式垂直線
  - **學術摘要**：一般式 Ax + By + C = 0 統一表達斜線、水平線與垂直線 x = k，並對應唯一解、無解與無限多解。
  - **畫面字幕**：一般式 Ax + By + C = 0 涵蓋垂直線 x = k，呈現相交（1解）、平行（0解）與重合（∞解）。
  - **語音講稿 (`ttsInput`)**：
    > 兩條直線擺埋一齊，只會有三種結局。斜率唔同，就會相交得一點。斜率相同但截距唔同，就永遠平行無解。完全重疊，就有無限多個解。用一般式，A x 加 B y 加 C 等於零，連垂直線 x 等於 k 都計到。
  - **高危檢核詞**：`斜率`, `截距`, `一般式`, `垂直線 x 等於 k`

- **小老師粵語 `tutor_zh`**（`tutor_zh_01_s1` → `audio/tutor_zh/01-s1.mp3`）
  - **標題**：小老師點撥：係數比率秒判平行與重合
  - **學術摘要**：利用一般式係數比 A₁/A₂ = B₁/B₂ ≠ C₁/C₂ 判平行無解，三者相等則重合。
  - **畫面字幕**：小老師提醒：斜截式處理唔到垂直線 x = k；先化一般式再用比率一眼分出平行定重合！
  - **語音講稿 (`ttsInput`)**：
    > 做選擇題最快嘅秘訣，係睇係數比率。如果 A 比值等於 B 比值，但唔等於常數比，兩條線平行，即係無解。如果三組比率相等，就代表兩條線重合，有無限多解。
  - **高危檢核詞**：`係數比率`, `平行`, `重合`

- **主導覽英語 `tour_en`**（`tour_en_01_s1` → `audio/tour_en/01-s1.mp3`）
  - **Title**: Three Simultaneous Outcomes and General Form
  - **Academic**: General form Ax + By + C = 0 handles all lines including x = k across unique, parallel, and coincident cases.
  - **Subtitle**: General form Ax + By + C = 0 covers vertical lines x = k across unique, parallel, and coincident outcomes.
  - **語音講稿 (`ttsInput`)**：
    > Two straight lines in a plane lead to three geometric outcomes. Different slopes intersect at one unique solution. Equal slopes with distinct intercepts stay parallel with zero solutions. Identical lines coincide with infinitely many solutions. Writing lines in general form, A x plus B y plus C equals zero, even handles vertical lines like x equals three cleanly.
  - **Risk Terms**: `general form`, `parallel`, `coincident`, `x equals three`

---

### S2｜Station 1：直線斜率、兩點式與垂直條件

- **主導覽粵語 `tour_zh`**（`tour_zh_02_s2` → `audio/tour_zh/02-s2.mp3`）
  - **標題**：直線斜率、兩點式與垂直條件
  - **學術摘要**：兩非垂直線垂直當且僅當 m₁m₂ = −1；一般式法向量正交 A₁A₂ + B₁B₂ = 0 可統一處理過 P₁ 垂線。
  - **畫面字幕**：拖動 P₁, P₂ 觀察 Rise/Run 分數斜率、m₁ × m₂ = −1 垂直條件及過 P₁ 之一般式垂線。
  - **語音講稿 (`ttsInput`)**：
    > 想睇清直線斜度，可以切換兩點式。直接拖動點 P 一，同埋點 P 二。圖上即時顯示，垂直差同水平差三角形，用分數讀出斜率 m。要兩條線成九十度，斜率 m 一乘以 m 二，必須等於負一。
  - **高危檢核詞**：`點 P 一`, `點 P 二`, `斜率 m`, `負一`

- **小老師粵語 `tutor_zh`**（`tutor_zh_02_s2` → `audio/tutor_zh/02-s2.mp3`）
  - **標題**：小老師點撥：垂直唔係只加負號！
  - **學術摘要**：學生常把 m₁ = 1/2 誤寫成 m₂ = −1/2；垂直須取負倒數 m₂ = −1/m₁ = −2。
  - **畫面字幕**：DSE 陷阱：m₁ = 0.5 時垂直斜率唔係 −0.5，必須取負倒數 m₂ = −2（直角標記亮起）！
  - **語音講稿 (`ttsInput`)**：
    > 呢度係高危失分位。好多人見到斜率二分一，隨手加個負號變負零點五。你睇圖，佢哋只係對稱，根本未夠九十度。真正垂直要取負倒數。將二分一倒轉再變負號，得出斜率負二，乘積先至係負一。
  - **高危檢核詞**：`失分`, `負倒數`, `負零點五`, `負二`

- **主導覽英語 `tour_en`**（`tour_en_02_s2` → `audio/tour_en/02-s2.mp3`）
  - **Title**: Slope Rise Over Run and Perpendicular Condition
  - **Academic**: Two non-vertical lines are perpendicular iff m1 * m2 = -1; general form A1*A2 + B1*B2 = 0 covers horizontal-vertical pairs.
  - **Subtitle**: Drag P₁ and P₂ for exact fraction slope, general form, and perpendicularity m₁ × m₂ = −1.
  - **語音講稿 (`ttsInput`)**：
    > Switch to two-point mode and drag P one and P two directly on the blackboard to watch the rise over run triangle update live as an exact fraction slope. For two oblique lines to meet at ninety degrees, the product of slopes m one times m two must equal minus one, while general form handles horizontal and vertical perpendiculars effortlessly.
  - **Risk Terms**: `P one`, `P two`, `m one times m two`, `minus one`

---

### S3｜Station 2：二次函數：花園畫中畫、頂點與判別式

- **主導覽粵語 `tour_zh`**（`tour_zh_03_s3` → `audio/tour_zh/03-s3.mp3`）
  - **標題**：二次函數：花園畫中畫、頂點與判別式
  - **學術摘要**：圍欄問題 A(x) = −2(x−6)² + 72 於 x = 6 取極大值，實際定義域須滿足 0 < x < 12，並須 a ≠ 0。
  - **畫面字幕**：實物花園畫中畫同步面積拋物線 A = −2(x−6)² + 72，涵蓋定義域 0 < x < 12、a ≠ 0 與 Δ = 0 相切。
  - **語音講稿 (`ttsInput`)**：
    > 我哋靠牆圍長方形花園，總圍欄長二十四米。左邊畫中畫，同右邊拋物線同步。拖動闊度 x，配方法話你知，頂點坐標六同七十二，就係最大面積。再試調整水平線 y 等於 L，睇判別式 Delta 等於零，剛好相切。
  - **高危檢核詞**：`畫中畫`, `闊度 x`, `六同七十二`, `判別式 Delta`

- **小老師粵語 `tutor_zh`**（`tutor_zh_03_s3` → `audio/tutor_zh/03-s3.mp3`）
  - **標題**：小老師點撥：實際定義域 0 < x < 12 與 a = 0
  - **學術摘要**：超出 0 < x < 12 之拋物線虛線只屬代數延伸；二次項係數 a = 0 時圖像退化為直線而無頂點。
  - **畫面字幕**：小老師提醒：闊度 x ≥ 12 現實砌唔出花園！另留意參數 a = 0 會退化為水平直線，冇頂點！
  - **語音講稿 (`ttsInput`)**：
    > 記得檢查定義域，同二次條件。當闊度 x，大過或等於十二，花園長度變成負數，虛線只係代數延伸，現實圍唔出。另外，二次項參數 a，如果等於零，圖像會退化成直線，唔再有頂點。
  - **高危檢核詞**：`闊度 x`, `參數 a`, `定義域`

- **主導覽英語 `tour_en`**（`tour_en_03_s3` → `audio/tour_en/03-s3.mp3`）
  - **Title**: Quadratics: Garden Picture-in-Picture and Vertex
  - **Academic**: Completing the square A(x) = -2(x-6)^2 + 72 gives max area 72 at x = 6 inside domain 0 < x < 12.
  - **Subtitle**: Garden PiP syncs with A(x) = −2(x−6)² + 72, practical domain 0 < x < 12, a = 0 guard, and Δ = 0 tangency.
  - **語音講稿 (`ttsInput`)**：
    > Fence a rectangular garden against a wall using twenty-four metres in total. As you drag width x, the garden preview on the left stays locked with the area parabola on the right. Completing the square reveals the vertex at six, seventy-two inside practical domain zero less than x less than twelve, while horizontal line tangency occurs when discriminant delta equals zero.
  - **Risk Terms**: `width x`, `six, seventy-two`, `discriminant delta`

---

### S4｜Station 3：函數變換：非對稱曲線與點映射 P → P′

- **主導覽粵語 `tour_zh`**（`tour_zh_04_s4` → `audio/tour_zh/04-s4.mp3`）
  - **標題**：函數變換：非對稱曲線與點映射 P → P′
  - **學術摘要**：對函數 y = a·f(b(x−h)) + k，原曲線點 P(x₀, y₀) 對應映射到 P′(h + x₀/b, a·y₀ + k)。
  - **畫面字幕**：拖動點 P 與參數 a, b, h, k，追蹤點映射 P → P′ = (h + x₀/b, a·y₀ + k) 及變換次序。
  - **語音講稿 (`ttsInput`)**：
    > 單睇對稱拋物線，好易撈亂水平或垂直縮放。切換去非對稱曲線，跟住綠色點 P 撇移動。原點 P 經變換後，垂直坐標乘參數 a，再加平移 k。水平坐標就係除以參數 b，再加平移 h。
  - **高危檢核詞**：`點 P 撇`, `參數 a`, `參數 b`, `平移 h`

- **小老師粵語 `tutor_zh`**（`tutor_zh_04_s4` → `audio/tutor_zh/04-s4.mp3`）
  - **標題**：小老師點撥：先抽公因數 b、後加平移 k
  - **學術摘要**：垂直伸縮 a 與上下平移 k 不可任意對調次序；遇 f(2x−6) 必須先改寫為 f(2(x−3))。
  - **畫面字幕**：DSE 陷阱：垂直拉 2 倍與上移 3 不可調換；遇 f(2x − 6) 必須先抽公因數 b = 2！
  - **語音講稿 (`ttsInput`)**：
    > 公開試有兩個經典陷阱。第一，垂直拉大兩倍，同向上移三單位，對調次序常數會變六，而唔係三。第二，見到二 x 減六，要抽公因數二，先睇到真正向右移三。同埋參數 b，唔可以等於零。
  - **高危檢核詞**：`抽公因數`, `參數 b`, `對調次序`

- **主導覽英語 `tour_en`**（`tour_en_04_s4` → `audio/tour_en/04-s4.mp3`）
  - **Title**: Function Transformations and Point Mapping
  - **Academic**: Transformation y = a f(b(x - h)) + k maps each point (x0, y0) to (h + x0/b, a*y0 + k), with non-commutative order.
  - **Subtitle**: Track asymmetric curves and exact mapping P(x₀, y₀) → P′(h + x₀/b, a·y₀ + k) plus transform order.
  - **語音講稿 (`ttsInput`)**：
    > Symmetric parabolas often hide whether a stretch is vertical or horizontal. By picking an asymmetric curve and dragging point P, you can trace P prime directly: vertical values scale by a then shift by k, while horizontal values scale by one over b and shift by h. Always factor b out first, and remember scaling and shifting do not commute.
  - **Risk Terms**: `P prime`, `one over b`, `factor b out`

---

### S5｜Station 4：對數直線化：雙對數 vs 半對數與底數

- **主導覽粵語 `tour_zh`**（`tour_zh_05_s5` → `audio/tour_zh/05-s5.mp3`）
  - **標題**：對數直線化：雙對數 vs 半對數與底數
  - **學術摘要**：冪關係 y = kxⁿ 採雙對數直線化；指數 y = kaˣ 採半對數（log y 對線性 x），真數嚴格正數。
  - **畫面字幕**：Power y = 2x² 用雙對數；Exp y = 3·2ˣ 用半對數（log y 對 x），換底數斜率不變而截距 = log_b(k)。
  - **語音講稿 (`ttsInput`)**：
    > 點解要將坐標軸轉對數。面對冪函數二 x 平方，左右取對數，雙對數圖立刻拉直，斜率就係指數二。切換指數函數，三乘二嘅 x 次方，只需將 y 軸轉對數。換底數十定二，斜率都唔變。
  - **高危檢核詞**：`雙對數`, `底數二`, `x 平方`, `次方`

- **小老師粵語 `tutor_zh`**（`tutor_zh_05_s5` → `audio/tutor_zh/05-s5.mp3`）
  - **標題**：小老師點撥：真數大於零與求常數 k
  - **學術摘要**：對數真數須嚴格 > 0，故指數表 x=0 在 log x 軸須剔除；截距 c 對應 k = b^c 而非 k = c。
  - **畫面字幕**：小老師提醒：對數真數必須 > 0（x=0 喺 log x 會剔除）；截距 c 係 log k，須反解 k = base^c！
  - **語音講稿 (`ttsInput`)**：
    > 呢課要小心兩個錯誤。第一，對數嘅真數，要嚴格大於零，所以 x 等於零嗰點，取對數時會自動剔除。第二，直線嘅 y 截距 c，唔係常數 k 本身，而係對數 k。記得用底數嘅 c 次方，計返常數 k。
  - **高危檢核詞**：`真數`, `x 等於零`, `常數 k`, `底數`

- **主導覽英語 `tour_en`**（`tour_en_05_s5` → `audio/tour_en/05-s5.mp3`）
  - **Title**: Logarithmic Linearization and Domain Guard
  - **Academic**: Power laws linearize on log-log axes while exponentials linearize on semi-log axes; log arguments must stay positive.
  - **Subtitle**: Power y = 2x² uses log-log; exponential y = 3·2ˣ uses semi-log (x = 0 excluded under log x); slope stays invariant across bases.
  - **語音講稿 (`ttsInput`)**：
    > Taking logarithms straightens curved data into lines for easy reading. Power relationships like y equals two x squared become straight on log-log axes with slope two, unchanged whether you pick base ten or base two. Exponential data such as three times two to the power of x needs semi-log, logging y against linear x, because zero cannot enter a logarithm.
  - **Risk Terms**: `log-log`, `semi-log`, `base two`, `cannot enter a logarithm`

---

### S6｜Station 5：軌跡探索：等距點、垂直平分線與成對軌跡

- **主導覽粵語 `tour_zh`**（`tour_zh_06_s6` → `audio/tour_zh/06-s6.mp3`）
  - **標題**：軌跡探索：等距點、垂直平分線與成對軌跡
  - **學術摘要**：動點軌跡依幾何距離條件唯一確定，可自由遍歷平面並區分單一圓、垂直平分線及雙直線軌跡。
  - **畫面字幕**：自由拖動點 P 體會 PA = PB 垂直平分線、圓軌跡，及相交兩線／距定線兩側之成對軌跡。
  - **語音講稿 (`ttsInput`)**：
    > 而家點 P，可以喺平面自由拖動。留意右邊距離讀數。只要點 P，到定點 A 同 B 等距，行過嘅軌跡，就會連成垂直平分線。試齊四個模式，睇清條件一變，成條軌跡點樣跟住變。
  - **高危檢核詞**：`點 P`, `定點 A`, `垂直平分線`

- **小老師粵語 `tutor_zh`**（`tutor_zh_06_s6` → `audio/tutor_zh/06-s6.mp3`）
  - **標題**：小老師點撥：一對兩條線，唔好漏咗第二條！
  - **學術摘要**：距兩相交線等距得兩條互垂角平分線 (y=±x)；距定線等距 d 得兩側一對平行線 (y=k±d)。
  - **畫面字幕**：DSE MC 必記：「距兩相交線等距」有 2 條垂直角平分線，「距定線固定距離」亦必有上下 2 條平行線！
  - **語音講稿 (`ttsInput`)**：
    > 選擇題最易漏一半軌跡。記實一對兩個字。到兩相交直線等距，角平分線必有兩條，互相垂直即正負 x。同樣，距定線保持距離 d，上下兩邊各有一條平行線，唔好漏咗第二條。
  - **高危檢核詞**：`一對`, `角平分線`, `距離 d`

- **主導覽英語 `tour_en`**（`tour_en_06_s6` → `audio/tour_en/06-s6.mp3`）
  - **Title**: Locus Discovery and Paired Line Traps
  - **Academic**: Equidistance from two points yields a perpendicular bisector, whereas fixed distance to a line or pair of lines yields two lines.
  - **Subtitle**: Drag P freely for PA = PB bisector and circles; remember TWO angle bisectors and TWO parallel lines.
  - **語音講稿 (`ttsInput`)**：
    > Drag point P freely anywhere across the plane to feel what a geometric locus really means. Keeping equal distance from points A and B traces the perpendicular bisector. Watch out for classic exam pairs: equal distance to two crossing lines produces two perpendicular angle bisectors, and a fixed distance from a line gives two parallel lines on both sides.
  - **Risk Terms**: `point P`, `perpendicular bisector`, `two parallel lines`

---

### S7｜Station 6：圓方程三態判定與切線垂直雙驗

- **主導覽粵語 `tour_zh`**（`tour_zh_07_s7` → `audio/tour_zh/07-s7.mp3`）
  - **標題**：圓方程三態判定與切線垂直雙驗
  - **學術摘要**：圓配方前須確保首項係數化為 1，依半徑平方判定實圓、點圓或無實數軌跡；相切時圓心距 d = r 且 Δ = 0。
  - **畫面字幕**：圓三態（r² > 0 實圓 / = 0 點圓 / < 0 無實數點）、2x²+2y² 處理及相切直角雙重驗證。
  - **語音講稿 (`ttsInput`)**：
    > 圓一般式配方，唔一定出到圓。半徑 r 平方大於零，先係實圓。等於零縮成一點。細過零就無實數點。切換直線與圓模式，拖出垂直切線 x 等於五，切點直角符號亮起，滿足判別式為零，同埋距離等於半徑。
  - **高危檢核詞**：`半徑 r 平方`, `垂直切線`, `判別式`

- **小老師粵語 `tutor_zh`**（`tutor_zh_07_s7` → `audio/tutor_zh/07-s7.mp3`）
  - **標題**：小老師點撥：見到 2x² + 2y² 要先全式除 2！
  - **學術摘要**：當方程首項為 k(x²+y²) (k≠0,1) 時，必須全式除以 k 化標準一般式方可套用 (−d/2, −e/2) 公式。
  - **畫面字幕**：DSE 頭號陷阱：見到 2x² + 2y² + Dx + Ey + F = 0，切勿直接代 −D/2，必須先全式除 2！
  - **語音講稿 (`ttsInput`)**：
    > 每年最多人中招呢度。方程開頭係二 x 平方，加二 y 平方，千祈唔好即刻用 D 同 E，除以負二計圓心。第一步，必須全式除以首項係數二。如果首項係數為零，直頭係直線而唔係圓。先標準化，再求圓心半徑。
  - **高危檢核詞**：`二 x 平方`, `係數 D`, `首項係數`

- **主導覽英語 `tour_en`**（`tour_en_07_s7` → `audio/tour_en/07-s7.mp3`）
  - **Title**: Circle Three States, Leading Coefficient, and Tangency
  - **Academic**: Divide out any non-unit leading coefficient k before completing the square; tangency satisfies both d = r and delta = 0.
  - **Subtitle**: Distinguish r² > 0, = 0, and < 0, divide 2x² + 2y² by 2 first, and verify radius perpendicular to tangent.
  - **語音講稿 (`ttsInput`)**：
    > Completing the square does not always draw a circle: positive r squared gives a real circle, zero collapses to a single point, and negative gives an empty locus. Always watch the leading coefficient first—divide equations starting with two x squared plus two y squared by two before finding the centre. In tangency, distance equals radius precisely when delta equals zero, locking a right angle at the touch point.
  - **Risk Terms**: `r squared`, `leading coefficient`, `two x squared`, `right angle`

---

### S8｜Station 7：三角形四心：作圖、鈍角出界與等邊重合

- **主導覽粵語 `tour_zh`**（`tour_zh_08_s8` → `audio/tour_zh/08-s8.mp3`）
  - **標題**：三角形四心：作圖、鈍角出界與等邊重合
  - **學術摘要**：鈍角三角形中 O 與 H 均在形外而 I, G 必在形內；直角時 O 在斜邊中點、H 在直角頂點；等邊時四心重合。
  - **畫面字幕**：逐步重溫 O/I/G/H 作圖步驟：鈍角 △ 時外心 O 與垂心 H 雙雙出界，等邊 △ 則四心重合。
  - **語音講稿 (`ttsInput`)**：
    > 來到核心幾何匯合站，一次睇清三角形四心。外心 O，內心 I，重心 G，同埋垂心 H。切換作圖步驟模式，分清垂直平分線，角平分線，中線同高線。拉動頂點變做鈍角，親眼見外心 O 同垂心 H，雙雙走出形外。
  - **高危檢核詞**：`外心 O`, `內心 I`, `重心 G`, `垂心 H`

- **小老師粵語 `tutor_zh`**（`tutor_zh_08_s8` → `audio/tutor_zh/08-s8.mp3`）
  - **標題**：小老師點撥：外垂出界、內重永留、等邊無歐拉線
  - **學術摘要**：區分四心形內外必考性質及歐拉線（O, G, H 共線且 OG:GH=1:2，等邊三角形除外）定義條件。
  - **畫面字幕**：小老師口訣：鈍角「外垂出界、內重永留」；直角 O 喺斜邊中點 H 喺直角；等邊 O=I=G=H 歐拉線未定義！
  - **語音講稿 (`ttsInput`)**：
    > 背熟兩句應試口訣。鈍角三角形，外垂出界，內重永留形內。直角三角形，外心喺斜邊中點，垂心就喺直角頂點。一旦去到等邊三角形，四粒心完全重合，歐拉線就唔再唯一定義。
  - **高危檢核詞**：`外垂出界`, `斜邊中點`, `歐拉線`

- **主導覽英語 `tour_en`**（`tour_en_08_s8` → `audio/tour_en/08-s8.mp3`）
  - **Title**: Triangle Four Centres: Constructions and Obtuse Exit
  - **Academic**: Obtuse triangles push both circumcentre O and orthocentre H outside, while incentre I and centroid G always stay inside.
  - **Subtitle**: Step-by-step O/I/G/H constructions: obtuse △ pushes BOTH O & H outside; equilateral △ collapses O=I=G=H.
  - **語音講稿 (`ttsInput`)**：
    > Explore the four triangle centres step by step: circumcentre O from perpendicular bisectors, incentre I from angle bisectors, centroid G from medians, and orthocentre H from altitudes. Pull any vertex obtuse and notice both O and H fly outside the triangle, while I and G remain safely inside. In an equilateral triangle, all four collapse onto one point.
  - **Risk Terms**: `circumcentre O`, `incentre I`, `centroid G`, `orthocentre H`

---

### S9｜Station 8（終幕）：知識星圖與跨課題溫習路線

- **主導覽粵語 `tour_zh`**（`tour_zh_09_s9` → `audio/tour_zh/09-s9.mp3`）
  - **標題**：終幕知識星圖與跨課題溫習路線
  - **學術摘要**：透過 R1–R4 溫習路線串連幾何條件與代數方程思想，並以 15 題同步 HKDSE 測驗檢視基礎與非基礎掌握度。
  - **畫面字幕**：選擇 R1–R4 跨課題路線、點擊星圖節點重溫各站，或開啟 15 題同步 DSE 小測與診斷報告！
  - **語音講稿 (`ttsInput`)**：
    > 由一粒點出發，我哋連起八個核心課題，砌成知識星圖。下面四條溫習路線，正正對應公開試，最常見嘅跨課題長題。撳任何星圖節點，可以即時返轉頭重溫。亦可以打開右上角小測，實戰十五條題目。
  - **高危檢核詞**：`知識星圖`, `溫習路線`, `跨課題`

- **小老師粵語 `tutor_zh`**（`tutor_zh_09_s9` → `audio/tutor_zh/09-s9.mp3`）
  - **標題**：小老師點撥：拆解 D S E 跨課題題目鑰匙
  - **學術摘要**：跨課題長題常以幾何條件（如垂直、等距、相切）起手，再聯立代數求解並核對定義域與 1M/1A 步驟分。
  - **畫面字幕**：小老師結語：做完 15 題 DSE 小測記得睇「學習報告」同「重做錯題」，逐條核對 1M/1A 評分點！
  - **語音講稿 (`ttsInput`)**：
    > 見到跨課題新題型唔使驚。記住同一把解題鑰匙。先睇清幾何條件，再翻譯做代數方程，最後覆核定義域。小測共十五題，分開基礎同非基礎。做完開學習報告睇評分點，仲可以按重做錯題逐一攻破。
  - **高危檢核詞**：`幾何條件`, `學習報告`, `重做錯題`

- **主導覽英語 `tour_en`**（`tour_en_09_s9` → `audio/tour_en/09-s9.mp3`）
  - **Title**: Finale Knowledge Map and Study Routes
  - **Academic**: Study routes R1-R4 unify algebra and geometry into coherent cross-topic exam workflows backed by the 15-item DSE Quiz.
  - **Subtitle**: Explore study routes R1–R4, click constellation nodes to revisit stations, or test yourself in the 15-question DSE Quiz.
  - **語音講稿 (`ttsInput`)**：
    > Starting from one moving point, simultaneous equations, quadratics, transformations, logarithms, locus, circles, and triangle centres connect into a single map. Pick study routes R one to R four below to trace frequent cross-topic exam pairings, click any star node to jump back, or open the fifteen-question D S E quiz with full marking points.
  - **Risk Terms**: `R one to R four`, `star node`, `D S E quiz`

---

## 四、製作狀態與重跑管線（已整合 30 軌 MP3）

1. **講稿與音訊整合狀態（已完成）**：
   - 以上 10 站 × 3 軌（共 **30 段 MP3**）已完成 MiniMax `speech-2.8-hd` 合成、響度歸一化（`−20.5 LUFS` 目標，`48 kHz / 128 kbps / Mono`）並輸出至 `audio/tour_zh/*.mp3`、`audio/tutor_zh/*.mp3`、`audio/tour_en/*.mp3` 及 `audio/manifest.json`，現已串接前端 [`TourAudioEngine`](../src/tourAudioEngine.js) 與 V3.2 Audio-Master 字幕節拍同步及自動播放恢復提示。
   - 若未來新增課題（如從 V2.5 的 15 題／R1–R4 講稿擴充至最新 24+5 題／R1–R5 版本重錄終幕旁白），可使用下列指令重跑驗證與批產：
2. **離線乾跑自我驗證（無 API 呼叫）**：
   ```bash
   python3 scripts/build_mathsmap_voice.py --dry-run
   ```
   檢查 30 軌 `ttsInput` 符號／粵語斷句長度，並執行 2 秒 `1 kHz` `−12 dBFS` → `−20.5 LUFS` 原生母帶與 MP3 往復實測。
3. **三聲線 S0 試聽樣本（Voice Smoke Check）**：
   ```bash
   python3 scripts/build_mathsmap_voice.py --test-voices
   ```
   先生成 `s0` 三軌試聽樣本（`Cantonese_ProfessionalHost（F)`、`Cantonese_ProfessionalHost（M)`、`English_WiseScholar`），並輸出深色模式人工聽審頁 `index.html`。
4. **全量 30 軌批產與響度覆核**：
   ```bash
   python3 scripts/build_mathsmap_voice.py --all
   ```
   自動輸出 `audio/tour_zh/*.mp3`、`audio/tutor_zh/*.mp3`、`audio/tour_en/*.mp3` 與 `audio/manifest.json`，全部經 `libmpg123` 解碼核驗至 `[−21.2, −19.8] LUFS` 及 `48 kHz / 128 kbps / Mono`。

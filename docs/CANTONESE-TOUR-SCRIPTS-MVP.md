# 《一個點嘅旅程》V2 — 粵語導覽 5 軌文稿與讀音詞庫（Stop Point 3 待審批）

> **流程守則（`uniplus-cantonese-voice-tour`）**：
> - 本文件覆蓋 **MVP 三大核心階段**（MVP 1：`s0` 開場＋`s1` 序幕＋`s2` 站 1；MVP 2：`s3` 站 2 二次花園；MVP 3：`s6` 站 5 軌跡＋`s7` 站 6 圓＋`s8` 站 7 四心）。
> - **STOP POINT 3**：待教師／內容團隊審閱下方「講解口語稿」與「TTS 專用文本」並簽收後，方進行 MiniMax `speech-2.8-hd`（`Cantonese_ProfessionalHost (F)`）生成、FFmpeg `-20.5 LUFS` 響度統一及人耳聆聽簽收。
> - 目前網頁以單調計時器（Silent Monotonic Mode）完美運行並預留 `tourAudioMeta` 與 `fetch → blob:` 音軌掛點。

---

## 一、高風險數學多音字與讀音詞庫（Cantonese Pronunciation Glossary）

| 原文詞／符號 | 潛在風險 | TTS 專用安全寫法 (`ttsInputZh`) |
|---|---|---|
| `y = 100x` | 字母單讀或連讀失真 | `y 等於 一百乘 x` |
| `m₁ × m₂ = −1` | 下標讀成「下標」或英文失焦 | `斜率 m1 乘 m2 等於 負一` |
| `Δ` / `Δ = 0` | 念錯字或吞音 | `判別式 Delta 等於 零` |
| `x ≥ 0` / `0 < x < 12` | 數學不等號跳讀 | `x 大過或等於 零`、`x 介乎 零 同 十二 之間` |
| `\|x\| = \|y\|` | 豎線符號誤讀 | `x 嘅絕對值 等於 y 嘅絕對值` |
| `r² = 0` / `r² < 0` | 平方符號變調 | `r 平方 等於 零`、`r 平方 細過 零` |
| `Ax + By + C = 0` | 句首單字母 `A` 讀偏 | `一般式 A x 加 B y 加 C 等於 零` |
| 斜率 / 截距 / 聯立 | 連續聲調容易偏扁 | 拆短句（≤15字），句號分隔停頓 0.3–0.5 秒 |
| 外心 O / 垂心 H / 內心 I / 重心 G | 單字母在句中吞掉 | 用語境詞包覆：`外心 O`、`垂心 H`、`內心 I`、`重心 G` |
| `OG : GH = 1 : 2` | 冒號當時間或省略 | `O G 比 G H 等於 一 比 二` |

---

## 二、MVP 站點 5 軌導覽文稿

### MVP 1｜`s0` 兩個收費計劃之戰 & `s1` 聯立三結局 & `s2` 直線垂直

1. **Chapter `s0-plan-battle`（收費交點與實際定義域）**
   - **Academic Text (zh-HK / en)**: 聯立兩條一次方程可得兩方案費用相等之唯一交點，惟實際數據用量須滿足 $x \ge 0$。 / Solving two linear equations yields the break-even intersection, subject to practical domain $x \ge 0$.
   - **Display Text (zh-HK / en)**: `100x = 400 + 60x ⇒ x = 10 GB，月費 $1000（x ≥ 0）` / `100x = 400 + 60x ⇒ x = 10 GB, $1000 (x ≥ 0)`
   - **Narration Script (`narrationZh`, ≤15字/句)**:
     > 兩個手機 Plan，幾時一樣價？。你試下拖動用量。十 GB 嗰個交叉點，就係聯立方程嘅解。不過要留意，用量唔可以係負數。
   - **TTS Input (`ttsInputZh`)**:
     > 兩個手機 Plan，幾時一樣價？。你試下拖動用量。喺十 GB 嗰個交叉點，就係聯立方程嘅解。不過要留意，實際用量 x 一定要大過或等於零。
   - **Subtitle (`zh-HK` / `en`)**:
     > 交叉點 (10 GB, $1000) 即聯立方程解（實際用量須滿足 x ≥ 0）。 / Intersection (10 GB, $1000) is the simultaneous solution (domain x ≥ 0).

2. **Chapter `s1-simultaneous-3cases`（兩直線三種結果 + 一般式垂直線）**
   - **Academic Text**: 兩直線在平面上呈相交（唯一解）、平行（無解）或重合（無限多解）；一般式 $Ax+By+C=0$ 可統一涵蓋垂直線 $x=k$。
   - **Display Text**: `一般式 Ax + By + C = 0：相交 (1解) ｜ 平行 (0解) ｜ 重合 (∞解)`
   - **Narration Script (`narrationZh`)**:
     > 兩條直線放埋一齊，只會有三種結局。斜率唔同就撞埋一點。斜率一樣但唔同高，就永遠平行冇解。重疊晒一齊，就無限多個解。
   - **TTS Input (`ttsInputZh`)**:
     > 兩條直線放埋一齊，只會有三種結局。斜率唔同，就會相交得一點。斜率一樣但位置唔同，就永遠平行無解。完全重疊晒，就有無限多個解。
   - **Subtitle (`zh-HK` / `en`)**:
     > 兩直線三結局：相交一點、平行無解、重合無限多解（支援垂直線 x = k）。 / Three outcomes: 1 intersection, parallel (no solution), or coincident (infinite solutions).

3. **Chapter `s2-straight-line-perp`（斜率、垂直條件、兩點式 `s2-twopoint` 與過 $P_1$ 垂線）**
   - **Academic Text**: 兩條非垂直及非水平線互相垂直的充要條件為斜率乘積 $m_1 m_2 = -1$；一般式判斷為 $A_1 A_2 + B_1 B_2 = 0$。於兩點式模式（`s2-twopoint`）中，拖動 $P_1$ 與 $P_2$ 可即時由一般式 $Ax+By+C=0$ 求出分數斜率及過 $P_1$ 的垂線。
   - **Display Text**: `垂直條件：m₁ × m₂ = −1（或水平⊥垂直）｜ 兩點式可拖 P₁, P₂ 及切換過 P₁ 垂線`
   - **Narration Script (`narrationZh`)**:
     > 好多人以為垂直只係加個負號。試下拖一拖條線，仲可以切換到兩點式直接拖動 P1 同 P2。一定要兩條斜率乘埋等於負一，或者用一般式先至處理到所有垂線。
   - **TTS Input (`ttsInputZh`)**:
     > 好多人以為垂直只係加個負號。你試下拖一拖條線。一定要兩條斜率 m1 同 m2 乘埋等於負一，先至係真正九十度垂直。切換兩點式仲可以直接拖動 P 一同 P 二，即時睇到過 P 一嘅垂線。
   - **Subtitle (`zh-HK` / `en`)**:
     > 垂直條件係 m₁m₂ = −1，支援拖動兩點式 P₁/P₂ 即時求斜率及過 P₁ 垂線 (`s2-twopoint`)。 / Perpendicularity requires m₁m₂ = −1; drag P₁ & P₂ in `s2-twopoint` for fraction slope & ⊥ line via P₁.

---

### MVP 2｜`s3` 站 2：二次函數與花園 PiP

4. **Chapter `s3-garden-domain`（花園 PiP ＋ 定義域 `0 < x < 12` ＋ 配方法）**
   - **Academic Text**: 在固定周長條件下，$A(x) = x(24-2x) = -2(x-6)^2 + 72$，具正邊長之實際定義域為 $0 < x < 12$，最大面積於頂點 $(6, 72)$ 取得。
   - **Display Text**: `A = −2(x − 6)² + 72，頂點 (6, 72)（實際有效定義域：0 < x < 12）`
   - **Narration Script (`narrationZh`)**:
     > 畫面畫中畫係實物花園，仲有面積曲線同步變化。拖闊度 x，你會睇到最大面積出現喺頂點。記住 x 一定要介乎零同十二之間，先圍到真花園。
   - **TTS Input (`ttsInputZh`)**:
     > 畫面嘅花園同面積曲線係同步嘅。試下拖闊度 x，最高點就係配方法得出嘅頂點。記住闊度 x 要介乎零同十二之間，先圍到真正嘅花園。
   - **Subtitle (`zh-HK` / `en`)**:
     > 配方法得頂點 (6, 72) 最大面積；實際花園定義域 0 < x < 12。 / Completing the square gives vertex (6, 72); practical garden domain is 0 < x < 12.

---

### MVP 3｜`s6` 站 5 軌跡 · `s7` 站 6 圓 · `s8` 站 7 四心

5. **Chapter `s6-locus-free`（自由拖點體會 `PA = PB` ＋ 雙角平分線 ＋ `s6-parallel` 兩平行線）**
   - **Academic Text**: 滿足 $PA = PB$ 之動點軌跡為線段 $AB$ 的垂直平分線；與兩條相交直線等距之軌跡為一對互相垂直的角平分線；與定直線距離等於定值 $d$ 之軌跡為定直線兩側之一對平行線（`s6-parallel`：$y=4$ 及 $y=0$ 距 $y=2$ 為 $2$）。
   - **Display Text**: `PA = PB ⇒ 垂直平分線 ｜ 兩相交線等距 ⇒ 兩角平分線 (y = ±x) ｜ 距定線 d=2 ⇒ 兩平行線`
   - **Narration Script (`narrationZh`)**:
     > 而家你可以自由拖動點 P。睇住左右兩段距離。每當 PA 等於 PB，個點就會留低光跡。仲要記住，兩條相交線等距會有兩條角平分線，而距離固定直線等於二，亦會有上下兩條平行線。
   - **TTS Input (`ttsInputZh`)**:
     > 而家你可以喺畫面上自由拖動點 P。留意 P A 同 P B 嘅距離。每當 P A 等於 P B，就會留低光跡。兩條相交線等距，係有一對互相垂直嘅角平分線；而距離固定直線等於二，亦會有上下兩條平行線。
   - **Subtitle (`zh-HK` / `en`)**:
     > 自由拖動 P 觀察 PA = PB 軌跡；相交兩線等距為 y = ±x，距定線 d=2 為兩平行線 (`s6-parallel`)。 / Drag P freely to trace PA = PB; two intersecting lines yield TWO angle bisectors y = ±x, and fixed distance d=2 yields TWO parallel lines (`s6-parallel`).

6. **Chapter `s7-circle-3states`（圓三態判定 ＋ 先除首項係數 ＋ 相切雙驗）**
   - **Academic Text**: 圓一般式須先除首項係數再配方，依 $q = \frac{d^2+e^2}{4}-f$ 判別實圓 ($q>0$)、點圓 ($q=0$) 或無實數軌跡 ($q<0$)。
   - **Display Text**: `r² > 0 實圓 ｜ r² = 0 點圓 ｜ r² < 0 無實數點（2x²+2y² 須先除 2）`
   - **Narration Script (`narrationZh`)**:
     > 配方唔一定次次出到圓。如果 r 平方等於零，只會縮成一點。如果細過零，就根本冇實數點。遇到二 x 平方，一定要先成條式除二。
   - **TTS Input (`ttsInputZh`)**:
     > 配方唔一定次次都畫到個圓。當 r 平方等於零，就係一粒點圓。細過零，就無實數點。遇到前面係二乘 x 平方，一定要先成條式除二。
   - **Subtitle (`zh-HK` / `en`)**:
     > 區分 r² > 0（實圓）、r² = 0（點圓）及 r² < 0（無實數點）；2x²+2y² 須先除 2。 / Distinguish real circle (r² > 0), point circle (r² = 0), and no real locus (r² < 0).

7. **Chapter `s8-four-centres`（作圖 vs 條件、鈍角 O/H 出界、等邊重合）**
   - **Academic Text**: 鈍角三角形中外心 $O$ 與垂心 $H$ 均在形外，內心 $I$ 與重心 $G$ 恆在形內；等邊三角形四心重合，歐拉線不唯一。
   - **Display Text**: `鈍角△：外心 O 及垂心 H 必在形外（I, G 恆在形內）｜ 等邊△：四心重合`
   - **Narration Script (`narrationZh`)**:
     > 將三角形拉成鈍角，睇清楚。唔單止垂心 H 走出外面，外心 O 一樣會飛出去。只有內心 I 同重心 G 永遠留喺入面。
   - **TTS Input (`ttsInputZh`)**:
     > 試下將三角形拉成鈍角，睇清楚四粒心嘅位置。唔單止垂心 H 會走出三角形外，外心 O 一樣會飛去外面。只有內心 I 同重心 G 永遠留喺三角形入面。
   - **Subtitle (`zh-HK` / `en`)**:
     > 鈍角三角形：外心 O 與垂心 H 同在形外；內心 I 與重心 G 恆在形內。 / Obtuse △: BOTH Circumcentre O & Orthocentre H move outside; I & G stay inside!

---

## 三、延伸站點 5 軌文稿初稿（`s4`, `s5`, `s9` · Stop Point 3 一併審閱）

8. **Chapter `s4-transform-mapping`（圖像變換與點映射 $P \to P'$）**
   - **Academic Text**: 函數變換 $y = a\,f(b(x-h)) + k$ 將原點 $P(x_0, y_0)$ 映射為 $P'(h + x_0/b,\; a y_0 + k)$；非對稱曲線可區分水平縮放與垂直縮放。
   - **Display Text**: `P(x₀, y₀) → P′(h + x₀/b, a·y₀ + k)`
   - **Narration Script (`narrationZh`)**:
     > 睇住點 P 點樣變做 P 撇。b 會將 x 縮放做 b 分之一，h 仲要反方向留意正負號。
   - **TTS Input (`ttsInputZh`)**:
     > 睇住原本嘅點 P 點樣映射到新嘅點 P 撇。參數 b 會將水平坐標縮放做 b 分之一，而平移 h 亦要小心括號入面嘅正負號。
   - **Subtitle (`zh-HK` / `en`)**:
     > 點映射 P → P′ = (h + x₀/b, a·y₀ + k) 清楚區分水平與垂直變換。 / Point mapping P → P′ separates horizontal vs vertical scaling cleanly.

9. **Chapter `s5-log-linear`（對數直線化、底數檢查 ＋ `s5-exp-semilog` 半對數）**
   - **Academic Text**: 冪函數 $y = k x^n$ 經雙對數轉換得 $\log_b y = n \log_b x + \log_b k$；指數函數 $y = 3\cdot 2^x$（`s5-exp-semilog`）須用半對數（$x$ 線性、$\log y$）拉直，對 $\log x$ 則自動剔除 $x=0$ 以守真數大於零。
   - **Display Text**: `log_b(y) = n·log_b(x) + log_b(k) ｜ 指數半對數 log y = (log a)x + log k（真數 > 0）`
   - **Narration Script (`narrationZh`)**:
     > 將 x 軸同 y 軸轉做對數，冪曲線即刻拉直。換唔同底數，斜率一樣唔變。如果轉做指數函數預設，只將 y 軸轉做對數就夠，x 等於零亦會因為真數必須大於零而被自動剔除。
   - **TTS Input (`ttsInputZh`)**:
     > 將 x 軸同 y 軸同時轉做對數座標，冪曲線就會拉成直線。切換底數二或者底數十，斜率一樣唔變。如果轉試指數函數預設，只需要將 y 軸轉做對數，而 x 等於零喺取對數時亦會被定義域保護自動剔除。
   - **Subtitle (`zh-HK` / `en`)**:
     > 冪函數用雙對數（斜率不隨底數變）；指數 y=3·2ˣ 用半對數 `s5-exp-semilog`（log x 剔除 x≤0）。 / Power laws use log-log; exponential y=3·2ˣ uses semilog `s5-exp-semilog` (excluding x≤0 under log x).

10. **Chapter `s9-constellation-routes`（知識地圖與四條溫習路線）**
    - **Academic Text**: 透過四條跨課題路線（直線聯立、二次函數、圓方程切線、軌跡與四心），串聯核心必修幾何與代數工具，並支援點擊星圖節點直達各站及 15 題同步 DSE 小測。
    - **Display Text**: `R1 線與聯立 ｜ R2 二次與對數 ｜ R3 圓與交點 ｜ R4 軌跡與四心`
    - **Narration Script (`narrationZh`)**:
      > 由一點出發，七個課題其實用同一套條件思想連成一線。去試下十五題 DSE 小測實戰，或者直接撳星圖節點重訪各站啦！
    - **TTS Input (`ttsInputZh`)**:
      > 由一粒點出發，全部課題其實都用同一套幾何同代數條件連成一線。跟住可以打開十五題 D S E 小測，或者直接點擊星圖節點跳去對應課題！
    - **Subtitle (`zh-HK` / `en`)**:
      > 選擇 R1–R4 溫習路線、點擊星圖節點直達各站，或開啟 15 題同步「DSE 小測」。 / Pick R1–R4 study routes, click any constellation node to jump stations, or open the synced 15-question DSE Quiz.


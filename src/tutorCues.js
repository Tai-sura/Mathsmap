/**
 * Uni+ `一個點嘅旅程` V2.4 — Zero-DOM SSOT Interactive Tutor Cues (S0–S9)
 * All focal coordinates, DSE trap detections, and hints derive strictly from `mathEngine.js`.
 */
import * as M from './mathEngine.js';
import { ROUTES, S8_CONSTRUCT_STEPS } from './mathmapBridge.js';

function mapTarget(plot, wt) {
  if (!plot || !wt || !Number.isFinite(wt.x) || !Number.isFinite(wt.y)) return null;
  const sx = plot.X(wt.x);
  const sy = plot.Y(wt.y);
  if (!Number.isFinite(sx) || !Number.isFinite(sy)) return null;
  const a = plot.a;
  return {
    x: Math.max(a.x + 12, Math.min(a.x + a.w - 12, sx)),
    y: Math.max(a.y + 12, Math.min(a.y + a.h - 12, sy)),
  };
}

function resolveS6CueCfg(st = {}) {
  const mode = st.mode || 'bisector';
  if (mode === 'bisector') {
    return {
      A: { x: st.locusAx ?? 0, y: st.locusAy ?? 0 },
      B: { x: st.locusBx ?? 6, y: st.locusBy ?? 0 },
      tol: 0.02,
    };
  }
  if (mode === 'circle') {
    return {
      A: { x: st.locusAx ?? 0, y: st.locusAy ?? 0 },
      r: st.locusR ?? 3,
      tol: 0.02,
    };
  }
  if (mode === 'diameter') {
    return {
      A: { x: st.locusAx ?? 0, y: st.locusAy ?? 2 },
      B: { x: st.locusBx ?? 6, y: st.locusBy ?? 2 },
      tol: 0.02,
    };
  }
  if (mode === 'parallel') {
    return {
      L: M.lineGeneralFromSlopeIntercept(st.locusM ?? 0, st.locusRefK ?? 2),
      d: st.locusD ?? 2,
      tol: 0.02,
    };
  }
  if (mode === 'midline') {
    const m = st.locusM ?? 0.5;
    return {
      L1: M.lineGeneralFromSlopeIntercept(m, st.locusC1 ?? 5),
      L2: M.lineGeneralFromSlopeIntercept(m, st.locusC2 ?? -1),
      tol: 0.02,
    };
  }
  if (mode === 'angle') {
    const Ox = st.locusOx ?? 0;
    const Oy = st.locusOy ?? 0;
    const a1Deg = st.locusA1Deg ?? 0;
    const angDeg = st.locusAngleDeg ?? 90;
    if (Math.abs(a1Deg) < 1e-6 && Math.abs(angDeg - 90) < 1e-6 && Math.abs(Ox) < 1e-6 && Math.abs(Oy) < 1e-6) {
      return { tol: 0.02 };
    }
    const r1 = (a1Deg * Math.PI) / 180;
    const r2 = ((a1Deg + angDeg) * Math.PI) / 180;
    const a1 = Math.sin(r1), b1 = -Math.cos(r1);
    const a2 = Math.sin(r2), b2 = -Math.cos(r2);
    return {
      L1: { A: a1, B: b1, C: -(a1 * Ox + b1 * Oy) },
      L2: { A: a2, B: b2, C: -(a2 * Ox + b2 * Oy) },
      tol: 0.02,
    };
  }
  if (mode === 'apollonius') {
    return {
      A: { x: st.locusAx ?? 2, y: st.locusAy ?? 0 },
      B: { x: st.locusBx ?? 1, y: st.locusBy ?? 5 },
      k: st.locusRatio ?? 2,
      tol: 0.02,
    };
  }
  return {
    focus: { x: st.locusFocusX ?? 3, y: st.locusFocusY ?? 4 },
    dirK: st.locusDirK ?? 0,
    tol: 0.02,
  };
}

export function resolveTutorCue(sceneId, st = {}, lang = 'zh', plot = null, opts = {}) {
  let out = {
    cueId: `${sceneId}-default`,
    mood: st.mood || 'idle',
    trap: false,
    worldTarget: null,
    screenTarget: null,
    title: { zh: '小老師點撥', en: 'Tutor Hint' },
    hints: [
      { zh: '試下拖動畫布上嘅點或者下面滑桿，觀察方程式同圖像同步改變。', en: 'Drag points on the canvas or adjust sliders below to see equation and graph sync.' },
      { zh: '記住：每組幾何條件背後都有對應嘅代數方程，雙重驗證最快防錯！', en: 'Every geometric condition maps to an algebraic equation — verify both together!' },
    ],
    teacherQuestion: { zh: '請全班預測：如果更改目前參數，圖像與解會出現邊種變化？', en: 'Ask the class: if we change this parameter, how will the graph and solution respond?' },
  };

  if (sceneId === 's0') {
    const res = M.solvePlans(st.rateA ?? 100, st.baseB ?? 400, st.rateB ?? 60, st.x ?? 0);
    const inter = res.intersection;
    if (inter.classification === 'negative_algebraic_only') {
      out = {
        cueId: 's0-neg-trap',
        mood: 'warn',
        trap: true,
        worldTarget: { x: inter.x, y: inter.y },
        title: { zh: 'DSE 定義域陷阱', en: 'DSE Domain Trap' },
        hints: [
          { zh: '小心！代數計算出負數交點，但現實數據用量可以小過 0 GB 嗎？', en: 'Careful! The lines cross at x < 0, but can mobile data usage be negative?' },
          { zh: '實際適用範圍必須限制 x ≥ 0，呢區間內兩個計劃唔會打和！', en: 'Practical domain requires x ≥ 0 — the plans never tie in reality!' },
        ],
        teacherQuestion: { zh: '課堂提問：兩條直線喺代數上明明相交，點解實際情景話「永遠唔會打和」？', en: 'Class prompt: Why do the algebra lines intersect, yet the two plans never tie in reality?' },
      };
    } else if (inter.classification === 'valid_practical' && !st.hideIntersection && Math.abs((st.x ?? 0) - inter.x) < 0.35) {
      out = {
        cueId: 's0-tie',
        mood: 'eureka',
        trap: false,
        worldTarget: { x: inter.x, y: inter.y },
        title: { zh: '搵到收費打和點！', en: 'Break-Even Point Found!' },
        hints: [
          { zh: '兩張帳單喺呢一點交疊——正正就係聯立方程唯一實數解！', en: 'Both plans cost the same here — the geometric intersection IS the algebraic solution!' },
          { zh: '左邊 Plan A 平啲、過咗交點 Plan B 抵啲，聯立方程直接幫你做決策。', en: 'Compare costs left vs right of the intersection to pick the cheaper plan cleanly.' },
        ],
        teacherQuestion: { zh: '課堂提問：過咗打和點之後，邊一個計劃比較平？點樣喺斜率看出原因？', en: 'Class prompt: Beyond the intersection, which plan stays cheaper and how does slope tell us?' },
      };
    } else {
      const wt = st.hideIntersection
        ? { x: st.x ?? 4, y: res.yA }
        : (inter.x != null ? { x: inter.x, y: inter.y } : { x: st.x ?? 4, y: res.yB });
      out = {
        cueId: st.hideIntersection ? 's0-predict' : 's0-explore',
        mood: st.hideIntersection ? 'think' : 'point',
        trap: false,
        worldTarget: wt,
        title: { zh: '收費表變直線', en: 'Plans as Straight Lines' },
        hints: [
          { zh: '試將每月用量 x 拖去打和位置，觀察兩點成本差距點樣收窄到 0。', en: 'Drag usage x until cost difference |Plan A − Plan B| drops to 0.' },
          { zh: '設 yA = yB 列出 rateA·x = baseB + rateB·x，交點坐標一眼看清。', en: 'Set yA = yB to solve rateA·x = baseB + rateB·x simultaneously.' },
        ],
        teacherQuestion: { zh: '課堂提問：喺圖上面未標示交點之前，學生可點樣從 0 GB 差距同斜率估算打和點？', en: 'Class prompt: Before revealing the intersection, how can students estimate break-even from initial fee and slope?' },
      };
    }
  } else if (sceneId === 's1') {
    const c1 = st.c1 ?? 2;
    const L1 = M.lineGeneralFromSlopeIntercept(1, c1);
    const L2 = st.lineKind === 'vertical' ? M.verticalLine(st.x0 ?? 3) : M.lineGeneralFromSlopeIntercept(st.m2 ?? -1, st.c2 ?? 4);
    const res = M.classifyGeneralLines(L1, L2);
    if (res.classification === 'parallel') {
      out = {
        cueId: 's1-parallel',
        mood: 'warn',
        trap: true,
        worldTarget: { x: 0, y: st.c2 ?? 0 },
        title: { zh: '平行無解狀態', en: 'Parallel Lines (No Solution)' },
        hints: [
          { zh: '兩條線斜率完全相同，但 y-截距唔同，佢哋會喺任何位置相撞嗎？', en: 'Same slope, different y-intercepts — will these two lines ever meet?' },
          { zh: '係數關係：A₁/A₂ = B₁/B₂ ≠ C₁/C₂ ⇒ 聯立方程 0 個解！', en: 'Coefficient check: A₁/A₂ = B₁/B₂ ≠ C₁/C₂ ⇒ 0 simultaneous solutions!' },
        ],
        teacherQuestion: { zh: '課堂提問：只睇 Ax+By+C=0 係數，點樣一秒分辨「無解」同「無限多解」？', en: 'Class prompt: From Ax+By+C=0 ratios alone, how do we tell no solution apart from infinite solutions?' },
      };
    } else if (res.classification === 'coincident') {
      out = {
        cueId: 's1-coincident',
        mood: 'eureka',
        trap: false,
        worldTarget: { x: 0, y: c1 },
        title: { zh: '兩線重合（無限多解）', en: 'Coincident Lines (Infinite Solutions)' },
        hints: [
          { zh: 'L₁ 同 L₂ 完全疊埋同一條線——線上每一個點都係共同解！', en: 'L₁ and L₂ collapse into one identical line — infinitely many intersections!' },
          { zh: '一般式比率三連等：A₁/A₂ = B₁/B₂ = C₁/C₂ 缺一不可。', en: 'All three ratios A₁/A₂ = B₁/B₂ = C₁/C₂ must match!' },
        ],
        teacherQuestion: { zh: '課堂提問：若果將其中一條方程全式乘以 2，圖片上會多咗條線定重疊？', en: 'Class prompt: If we multiply one line equation by 2, why do all solutions stay identical?' },
      };
    } else {
      out = {
        cueId: st.lineKind === 'vertical' ? 's1-vertical' : 's1-unique',
        mood: 'point',
        trap: false,
        worldTarget: res.intersection || { x: 1, y: 1 + c1 },
        title: { zh: st.lineKind === 'vertical' ? '垂直線亦可用一般式' : '唯一交點解', en: st.lineKind === 'vertical' ? 'Vertical Line Ax+By+C=0' : 'Unique Intersection' },
        hints: [
          { zh: st.lineKind === 'vertical' ? '垂直線 x = k 斜率未定義，用一般式 A=1, B=0 一樣精準解出交點！' : '當斜率唔同（A₁B₂ ≠ A₂B₁），兩條線必然鎖定唯一一個交點。', en: st.lineKind === 'vertical' ? 'Vertical x = k has undefined slope, yet general form 1·x + 0·y − k = 0 solves it seamlessly!' : 'Different slopes (A₁B₂ ≠ A₂B₁) guarantee exactly one intersection point.' },
          { zh: '試將 m₂ 校到 1 再改變 c₂ 或 c₁，親眼睇住唯一解點樣變成「無解／無限解」。', en: 'Match slope m₂ = 1 and vary c₁ / c₂ to witness parallel vs coincident transitions.' },
        ],
        teacherQuestion: { zh: '課堂提問：為何 y = mx + c 畫唔到直線 x = 3，但一般式 Ax + By + C = 0 卻完全冇問題？', en: 'Class prompt: Why fails y = mx + c on x = 3 while Ax + By + C = 0 represents every line?' },
      };
    }
  } else if (sceneId === 's2') {
    if (st.phase === 'twopoint') {
      const P1 = { x: st.x1 ?? 0, y: st.y1 ?? 1 };
      const P2 = { x: st.x2 ?? 4, y: st.y2 ?? 3 };
      const L = M.lineGeneralFromPoints(P1, P2);
      if (!L.valid) {
        out = {
          cueId: 's2-coincident-pts',
          mood: 'warn',
          trap: true,
          worldTarget: P1,
          title: { zh: '兩點重合警報', en: 'Coincident Points Warning' },
          hints: [
            { zh: 'P₁ 同 P₂ 疊埋同一點！一點定唔到唯一一條直線。', en: 'P₁ and P₂ coincide! One point cannot determine a unique straight line.' },
            { zh: '拉開 P₁ 或 P₂，再用 m = (y₂ − y₁)/(x₂ − x₁) 計算斜率。', en: 'Drag P₁ and P₂ apart so slope m = (y₂ − y₁)/(x₂ − x₁) is well-defined.' },
          ],
          teacherQuestion: { zh: '課堂提問：當 P₁ 同 P₂ x 坐標一樣（垂直線）或者兩點重合，公式會出現咩問題？', en: 'Class prompt: What happens to Δy/Δx when x₁ = x₂ vs when both points coincide?' },
        };
      } else {
        out = {
          cueId: st.showPerp ? 's2-2pt-perp' : 's2-2pt',
          mood: st.showPerp ? 'eureka' : 'point',
          trap: false,
          worldTarget: P1,
          title: { zh: st.showPerp ? '過 P₁ 垂線已鎖定' : '兩點定線與 Rise/Run', en: st.showPerp ? 'Perpendicular Through P₁' : '2-Point Slope & General Form' },
          hints: [
            { zh: '拖動 P₁ 或 P₂ 睇清楚直角三角形 Rise (Δy) / Run (Δx) 點樣直接出分數斜率！', en: 'Drag P₁ or P₂ to see the Rise/Run triangle give exact fraction slope!' },
            { zh: '由一般式 Ax + By + C = 0 取法向量對調係數 (Bx − Ay + C′ = 0)，即得過 P₁ 垂線！', en: 'Swap general-form coeffs A, B to (−B, A) to construct the exact ⊥ line through P₁.' },
          ],
          teacherQuestion: { zh: '課堂提問：如果將 P₁ 同 P₂ 拉成垂直線（Δx = 0），過 P₁ 嘅垂線斜率應該係幾多？', en: 'Class prompt: If P₁P₂ is dragged vertical (Δx = 0), what is the slope of its perpendicular line?' },
        };
      }
    } else if (st.phase === 'mc') {
      out = {
        cueId: 's2-mc',
        mood: 'point',
        trap: false,
        worldTarget: { x: 8, y: (st.m ?? 40) * 8 + (st.c ?? 500) },
        title: { zh: '斜率 m 與截距 c', en: 'Slope m & y-Intercept c' },
        hints: [
          { zh: 'c 控制成條線高低起點（x = 0 處），m 控制斜度（每多 1 GB 加幾多）。', en: 'c shifts the whole line vertically (at x = 0), while m controls steepness.' },
          { zh: '試將 m 推上或拉落，同時留意右側公式 y = mx + c 即時同步變化。', en: 'Vary m and watch how quickly y grows compared to shifting c.' },
        ],
        teacherQuestion: { zh: '課堂提問：固定 y-截距 c 只改斜率 m，圖像會繞邊一點旋轉？', en: 'Class prompt: Holding c constant while changing m, about which fixed point does the line pivot?' },
      };
    } else if (st.phase === 'q' && !st.qChoice) {
      out = {
        cueId: 's2-q-wait',
        mood: 'think',
        trap: false,
        worldTarget: { x: 0, y: 1 },
        title: { zh: '揀一條與 L₁ 垂直嘅線', en: 'Pick the Perpendicular Line' },
        hints: [
          { zh: 'L₁ 嘅斜率 m₁ = 0.5 (即 1/2)。睇下 A、B、C 三個選項邊個斜率乘 0.5 等於 −1！', en: 'L₁ has slope m₁ = 0.5 (1/2). Check which choice A, B, or C gives 0.5 × m₂ = −1!' },
          { zh: '負倒數法：+1/2 倒轉再變負號 ⇒ m₂ = −2，對應邊條方程？', en: 'Negative reciprocal of +1/2 flips & negates ⇒ m₂ = −2. Pick matching L₂!' },
        ],
        teacherQuestion: { zh: '課堂提問：A 同 C 分別代表學生邊兩種典型錯覺（「同斜率」vs「倒數唔變負號」）？', en: 'Class prompt: Which two classic student errors do distractors A and C represent?' },
      };
    } else {
      const m1 = st.phase === 'q' ? 0.5 : (st.m1 ?? 0.5);
      const m2 = st.phase === 'q' ? (st.qChoice === 1 ? 0.5 : st.qChoice === 2 ? -2 : 2) : (st.m2 ?? -0.5);
      const c2 = st.phase === 'q' ? (st.qChoice === 1 ? -3 : st.qChoice === 2 ? 4 : 1) : 1;
      const L1 = M.lineGeneralFromSlopeIntercept(m1, 1);
      const L2 = M.lineGeneralFromSlopeIntercept(m2, c2);
      const cls = M.classifyGeneralLines(L1, L2);
      const isPerp = Boolean(st.hvPair || cls.perpendicular);
      const isTrap = !st.hvPair && !isPerp && ((Math.abs(m2 + m1) < 1e-6 && Math.abs(Math.abs(m1) - 1) > 1e-6) || (st.phase === 'q' && st.qChoice !== 2));
      const qWrongParallel = st.phase === 'q' && st.qChoice === 1;
      const qWrongPosRecip = st.phase === 'q' && st.qChoice === 3;
      out = {
        cueId: qWrongParallel ? 's2-q-parallel' : qWrongPosRecip ? 's2-q-pos-recip' : isTrap ? 's2-sign-trap' : isPerp ? 's2-perp-ok' : 's2-perp-explore',
        mood: isTrap ? 'warn' : isPerp ? 'eureka' : 'point',
        trap: isTrap,
        worldTarget: st.hvPair ? { x: 1, y: 2 } : (cls.intersection || { x: 0, y: 1 }),
        title: {
          zh: qWrongParallel ? '斜率相同係平行，唔係垂直！' : qWrongPosRecip ? '倒轉咗但未變負號！' : isTrap ? 'DSE 高頻陷阱：只加負號！' : isPerp ? '90° 垂直確認！' : '垂直斜率條件',
          en: qWrongParallel ? 'Same Slope Means Parallel!' : qWrongPosRecip ? 'Forgot the Negative Sign!' : isTrap ? 'Classic Trap: Sign-Flip Only!' : isPerp ? 'Confirmed 90° Perpendicular!' : 'Perpendicular Slopes',
        },
        hints: qWrongParallel
          ? [
              { zh: '選項 A 係 y = 0.5x − 3：m₂ = 0.5 同 L₁ 一樣，代表兩條線「平行」永遠唔相交！', en: 'Choice A (y = 0.5x − 3) has m₂ = 0.5 — same slope means PARALLEL, never 90°!' },
              { zh: '垂直需要負倒數：0.5 × (−2) = −1，即選項 B！', en: 'Perpendicularity requires the negative reciprocal: 0.5 × (−2) = −1 (Choice B)!' },
            ]
          : qWrongPosRecip
          ? [
              { zh: '選項 C 係 y = 2x + 1：雖然將 1/2 倒轉做 2，但漏咗負號，乘積係 +1 而非 −1！', en: 'Choice C (y = 2x + 1) flipped 1/2 into 2 but forgot the minus sign (product +1, not −1)!' },
              { zh: '垂直條件係 m₁ × m₂ = −1，必須同時「倒數＋變號」揀 −2！', en: 'm₁ × m₂ must equal −1: take both reciprocal AND negate ⇒ −2!' },
            ]
          : isTrap
          ? [
              { zh: `好多人見 m₁ = ${M.fmtNum(m1)} 就錯手填 −m₁（${M.fmtNum(-m1)}）！圖上明顯未夠 90°！`, en: `Common DSE mistake: negating m₁ = ${M.fmtNum(m1)} to ${M.fmtNum(-m1)} without inverting! Not 90°!` },
              { zh: '垂直條件要求「負倒數」：m₁ × m₂ = −1（當 |m₁|≠1 時唔係只加負號）！', en: 'Perpendicularity needs the negative reciprocal m₁·m₂ = −1!' },
            ]
          : [
              { zh: '斜率乘積 m₁ × m₂ = −1 代表兩線方向向量正交（90° 直角標記亮起）。', en: 'Product m₁·m₂ = −1 guarantees orthogonal lines (green 90° marker).' },
              { zh: '特例：水平線（m = 0）永遠垂直於垂直線（m 未定義），用一般式 A₁A₂ + B₁B₂ = 0 一統！', en: 'Special case: horizontal ⊥ vertical obeys A₁A₂ + B₁B₂ = 0 even when m is undefined.' },
            ],
        teacherQuestion: { zh: '課堂提問：點解「只加負號」只會變成對稱八字斜，而非互相垂直 90°？', en: 'Class prompt: Geometrically, what does negating slope m without taking its reciprocal create?' },
      };
    }
  } else if (sceneId === 's3') {
    if (st.phase === 'garden') {
      const P = st.fenceLen ?? 24;
      const maxWidth = P / 2;
      const optX = P / 4;
      const maxA = (P * P) / 8;
      const g = M.analyzeGarden(P, st.x ?? 3);
      if (g.domainStatus === 'out_of_domain') {
        out = {
          cueId: 's3-garden-oob',
          mood: 'warn',
          trap: true,
          worldTarget: { x: st.x ?? (maxWidth + 0.5), y: g.area },
          title: { zh: '定義域越界陷阱！', en: 'Domain Out-of-Bounds Trap!' },
          hints: [
            { zh: `留意左側實物花園畫格！當 x ≥ ${M.fmtNum(maxWidth)} 時長度 L = ${M.fmtNum(P)} − 2x ≤ 0，現實砌唔出！`, en: `Look at the Garden PiP on the left! For x ≥ ${M.fmtNum(maxWidth)}, length ${M.fmtNum(P)} − 2x ≤ 0 is impossible!` },
            { zh: `必須標明實際定義域 0 < x < ${M.fmtNum(maxWidth)}；虛線部分只屬於代數延伸，非有效解答。`, en: `Constrain valid geometry to 0 < x < ${M.fmtNum(maxWidth)}; dashed wings are strictly algebraic extensions.` },
          ],
          teacherQuestion: { zh: '課堂提問：DSE 應用題若計算出兩個解分別喺實線區同虛線區，最後點處理？', en: 'Class prompt: In DSE word problems, how must we filter algebraic roots against domain constraints?' },
        };
      } else {
        const isMax = Math.abs((st.x ?? 3) - optX) < 0.25;
        out = {
          cueId: isMax ? 's3-garden-max' : 's3-garden',
          mood: isMax ? 'eureka' : 'point',
          trap: false,
          worldTarget: { x: st.x ?? 3, y: g.area },
          title: { zh: isMax ? `最大面積 ${M.fmtNum(maxA)} m² 達成！` : '花園面積與拋物線連動', en: isMax ? `Max Area ${M.fmtNum(maxA)} m² Reached!` : 'Garden PiP ↔ Parabola Sync' },
          hints: [
            { zh: '拖動 x 或總圍欄長度，同時睇實物長方形比例同右側拋物線點樣完美同步！', en: 'Watch the physical garden width & area curve move lockstep as x or fence length changes!' },
            { zh: `配方法 A = −2(x − ${M.fmtNum(optX)})² + ${M.fmtNum(maxA)} 直接讀出頂點 (${M.fmtNum(optX)}, ${M.fmtNum(maxA)})！`, en: `Completing the square gives exact maximum (${M.fmtNum(optX)}, ${M.fmtNum(maxA)}) at midpoint of (0, ${M.fmtNum(maxWidth)}).` },
          ],
          teacherQuestion: { zh: '課堂提問：幾時會出現「最大面積點正好落喺兩個 x-截距正中間」？對稱軸起到咩作用？', en: 'Class prompt: How does symmetry between roots predict the optimal width before completing the square?' },
        };
      }
    } else if (st.phase === 'vertex') {
      const pInfo = M.analyzeParabola(st.a ?? 1, st.h ?? -1, st.k ?? 0);
      if (!pInfo.isQuadratic) {
        out = {
          cueId: 's3-vertex-a0',
          mood: 'warn',
          trap: true,
          worldTarget: { x: st.h ?? 2, y: st.k ?? 3 },
          title: { zh: 'a = 0 退化警報！', en: 'Degenerate a = 0 Trap!' },
          hints: [
            { zh: '一旦二次項係數 a = 0，y = k 變成水平直線——已經冇頂點亦冇極值！', en: 'When a = 0, the quadratic collapses into flat horizontal line y = k with NO vertex!' },
            { zh: '謹記：二次函數定義必然包含條件 a ≠ 0！', en: 'Always verify the leading coefficient condition a ≠ 0 first!' },
          ],
          teacherQuestion: { zh: '課堂提問：題目講「二次圖像有極大值」，隱含咗係數 a 要滿足邊兩個條件？', en: 'Class prompt: What two conditions on coefficient a are implied by "the quadratic graph has a maximum"?' },
        };
      } else {
        out = {
          cueId: 's3-vertex-ok',
          mood: Math.abs((st.a ?? 1) + 1) < 0.05 && Math.abs((st.h ?? -1) - 2) < 0.05 && Math.abs((st.k ?? 0) - 3) < 0.05 ? 'eureka' : 'point',
          trap: false,
          worldTarget: { x: st.h ?? -1, y: st.k ?? 0 },
          title: { zh: '頂點式 y = a(x − h)² + k', en: 'Vertex Form y = a(x − h)² + k' },
          hints: [
            { zh: '小心括號內正負號！y = a(x − h)² + k 中 (x − 2) 先係 h = +2，(x + 2) 係 h = −2。', en: 'Mind the sign inside (x − h)²! Minus moves vertex right (+h); plus moves left (−h).' },
            { zh: 'a < 0 開口向下（有極大值 k）；a > 0 開口向上（有極小值 k）。', en: 'a < 0 opens downwards (maximum k); a > 0 opens upwards (minimum k).' },
          ],
          teacherQuestion: { zh: '課堂提問：唔畫圖，單憑 y = −(x − 2)² + 3 可以講出對稱軸、極值同有冇 x-截距嗎？', en: 'Class prompt: Without plotting, how do we tell if y = a(x−h)²+k cuts the x-axis from a and k?' },
        };
      }
    } else {
      const dA = st.deltaA ?? 1;
      const dK = st.deltaK ?? -1;
      if (Math.abs(dA) < 1e-9) {
        out = {
          cueId: 's3-delta-a0',
          mood: 'warn',
          trap: true,
          worldTarget: { x: 2, y: dK },
          title: { zh: 'a = 0 非二次判別！', en: 'a = 0 Non-Quadratic!' },
          hints: [
            { zh: '首項係數 a = 0 時方程變成水平直線 y = k，唔存在判別式 Δ = b²−4ac！', en: 'When a = 0, the curve degenerates into a flat line — Δ applies only to quadratics (a ≠ 0)!' },
            { zh: '將 a 調回非零值（例如 1），再按一鍵相切鎖定 Δ = 0。', en: 'Move a away from 0, then snap y = L to the vertex to lock Δ = 0.' },
          ],
          teacherQuestion: { zh: '課堂提問：點解用判別式 Δ 之前一定要先檢查二次項係數唔等於 0？', en: 'Class prompt: Why must a ≠ 0 be checked before applying the discriminant Δ?' },
        };
      } else {
        const qRes = M.solveQuadraticHorizontal(dA, -4 * dA, 4 * dA + dK, st.L ?? 2);
        const isTan = qRes.classification === 'tangent';
        const isNone = qRes.classification === 'none';
        out = {
          cueId: isTan ? 's3-delta-tan' : isNone ? 's3-delta-none' : 's3-delta-two',
          mood: isTan ? 'eureka' : isNone ? 'warn' : 'point',
          trap: isNone,
          worldTarget: isTan ? qRes.points[0] : (qRes.points[0] || { x: 2, y: st.L ?? dK }),
          title: { zh: isTan ? 'Δ = 0 相切成功！' : isNone ? 'Δ < 0 冇實數交點' : '判別式 Δ 實時連動', en: isTan ? 'Δ = 0 Tangent Locked!' : isNone ? 'Δ < 0 No Real Intersections' : 'Discriminant Δ Live Sync' },
          hints: [
            { zh: '聯立拋物線與 y = L 之後計算 Δ = b² − 4ac，正負號直接話你知有幾多個交點！', en: 'Solve parabola = L: Δ > 0 gives 2 crossings, Δ = 0 gives tangent, Δ < 0 gives 0!' },
            { zh: `留意拋物線頂點 (2, ${M.fmtNum(dK)})：只要將水平線移至 L = ${M.fmtNum(dK)} 必精準相切！`, en: `Vertex sits at (2, ${M.fmtNum(dK)}): tangent occurs cleanly at L = ${M.fmtNum(dK)}!` },
          ],
          teacherQuestion: { zh: '課堂提問：為何聯立求解 Δ = 0，永遠會搵到同配方法完全一致嘅頂點 y 坐標？', en: 'Class prompt: Why do Δ = 0 for a horizontal line and completing the square always agree on vertex y?' },
        };
      }
    }
  } else if (sceneId === 's4') {
    if (st.phase === 'order') {
      const r = M.seqOrderTransforms(st.order || []);
      const done3 = (st.order || []).length === 3;
      const isTrap = done3 && !r.matchesTarget223;
      out = {
        cueId: r.matchesTarget223 ? 's4-order-ok' : isTrap ? 's4-order-trap' : 's4-order-step',
        mood: r.matchesTarget223 ? 'eureka' : isTrap ? 'warn' : 'think',
        trap: isTrap,
        worldTarget: { x: r.H, y: r.K },
        title: { zh: isTrap ? '變換次序唔對！' : r.matchesTarget223 ? '次序正確：2(x−2)²+3！' : '變換次序非交換性', en: isTrap ? 'Wrong Transform Order!' : r.matchesTarget223 ? 'Correct: 2(x−2)²+3!' : 'Order Matters!' },
        hints: isTrap
          ? [
              { zh: '睇結果：如果先上移 3 再垂直拉 2 倍，常數會變 2 × 3 = 6，唔係 3！', en: 'Check your output: shifting UP 3 before scaling ×2 doubles 3 into 6, not 3!' },
              { zh: '正確順序應先縮放定先最後做垂直平移 (+3)？再試排過 3 張卡！', en: 'Vertical translation (+3) belongs AFTER vertical stretch (×2)!' },
            ]
          : [
              { zh: '逐張卡撳觀察每一步頂點點樣移動，重點比較「先拉后升」vs「先升后拉」。', en: 'Click cards one by one and watch the vertex move — compare stretch-first vs shift-first.' },
              { zh: '目標係 y = 2(x − 2)² + 3：先處理括號內右移或倍數，最後再全式 +3。', en: 'Aim for y = 2(x−2)² + 3: handle x-shift & y-stretch before the final +3.' },
            ],
        teacherQuestion: { zh: '課堂提問：點解「垂直放大 2 倍」同「向上平移 3 單位」對調次序會出唔同方程？', en: 'Class prompt: Why are vertical scaling (×2) and vertical shifting (+3) non-commutative?' },
      };
    } else {
      const x0 = st.refX ?? 4;
      const y0 = M.evalFunctionFamily(st.family || 'asym', x0);
      const mapped = M.transformPoint(x0, y0, st);
      if (!mapped.valid) {
        out = {
          cueId: 's4-b0-trap',
          mood: 'warn',
          trap: true,
          worldTarget: { x: x0, y: y0 },
          title: { zh: 'b = 0 水平縮放崩潰！', en: 'b = 0 Collapse Guard!' },
          hints: [
            { zh: '點映射 P′ 的 x 坐標為 h + x₀/b：當 b = 0 時分母為 0，無法定義！', en: 'P′ has x-coordinate h + x₀/b — b = 0 collapses the horizontal axis!' },
            { zh: '將 b 移開 0（b = −1 沿 y 軸反射；|b| > 1 反而令圖像水平收窄！）。', en: 'Move b away from 0: b = −1 reflects across y-axis; |b| > 1 horizontally shrinks by 1/|b|!' },
          ],
          teacherQuestion: { zh: '課堂提問：喺 y = f(bx) 入面，點解 b = 2 反而係水平收窄為一半（x₀ ÷ 2）？', en: 'Class prompt: Why does f(2x) compress the graph horizontally to half width instead of stretching 2×?' },
        };
      } else {
        const bothFactor = Math.abs(Math.abs(st.b ?? 1) - 1) > 0.1 && Math.abs(st.h ?? 0) > 0.1;
        out = {
          cueId: bothFactor ? 's4-factor-reminder' : 's4-pt-map',
          mood: bothFactor ? 'warn' : 'point',
          trap: bothFactor,
          worldTarget: { x: mapped.x, y: mapped.y },
          title: { zh: bothFactor ? '注意先抽公因數 b！' : '點映射 P → P′ 追蹤', en: bothFactor ? 'Factor b Out First!' : 'Trace Point Mapping P → P′' },
          hints: [
            { zh: '跟住綠色點 P′ = (h + x₀/b, a·y₀ + k)：對照原點 P 嘅位置，垂直跟 a/k、水平跟 b/h！', en: 'Track P′ = (h + x₀/b, a·y₀ + k): a, k act on y; b, h act inversely/directly on x!' },
            { zh: '遇上 y = f(2x − 6) 必先改寫為 f(2(x − 3))，先知真正水平平移係右移 3！', en: 'Always factor f(2x − 6) = f(2(x − 3)) first — the true horizontal shift is +3, not +6!' },
          ],
          teacherQuestion: { zh: '課堂提問：從 P(4, y₀) 到 P′ 的公式點樣證明 y = a·f(b(x−h))+k 無論邊個函數形狀都適用？', en: 'Class prompt: Using P → P′, how do we verify horizontal scaling precedes/follows translation cleanly?' },
        };
      }
    }
  } else if (sceneId === 's5') {
    const ds = st.dataset || 'power';
    const b = st.base || 10;
    const lp = ds === 'exp' ? { k: st.expK ?? 3, aBase: st.expA ?? 2 } : { k: st.powerK ?? 2, n: st.powerN ?? 2 };
    const info = M.analyzeLogDataset(ds, b, st.sx || 'lin', st.sy || 'lin', lp);
    if (info.invalidPoints && info.invalidPoints.length > 0) {
      const bad = info.invalidPoints[0];
      out = {
        cueId: 's5-domain-excluded',
        mood: 'warn',
        trap: true,
        worldTarget: { x: 0, y: 0.5 },
        title: { zh: '對數定義域警告！', en: 'Log Domain Warning!' },
        hints: [
          { zh: `點 (${bad.x}, ${bad.y}) 被自動剔除！因為對數函數嘅真數必須嚴格大於 0（log 0 無意義）。`, en: `Point (${bad.x}, ${bad.y}) excluded! Logarithms require strictly positive arguments (> 0).` },
          { zh: '指數型數據 y = k·aˣ 應該只喺 y 軸取 log（半對數），保留 x 軸線性刻度！', en: 'For exponential data y = k·aˣ, keep x linear and take log on y only (semi-log)!' },
        ],
        teacherQuestion: { zh: '課堂提問：如果見題目出現 x = 0 或負數數據，點解用兩軸 log−log 一定會出事？', en: 'Class prompt: If x = 0 appears in a table (like t = 0 initial value), why must y vs log vs log-y vs x be chosen carefully?' },
      };
    } else if (info.isLinearized) {
      const mid = info.validPoints[Math.floor(info.validPoints.length / 2)];
      out = {
        cueId: 's5-linearized',
        mood: 'eureka',
        trap: false,
        worldTarget: mid ? { x: mid.u, y: mid.v } : { x: 1, y: 1 },
        title: { zh: '成功拉直為直線！', en: 'Linearized Into Straight Line!' },
        hints: [
          { zh: ds === 'exp' ? `y 軸取對數後變 log y = (log ${M.fmtNum(lp.aBase)})x + log ${M.fmtNum(lp.k)}，可直接讀斜率同 y-截距！` : `雙對數圖斜率正係冪次 n = ${M.fmtNum(lp.n)}，截距對應 log ${M.fmtNum(lp.k)}！`, en: ds === 'exp' ? `Semi-log turns y = ${M.fmtNum(lp.k)}·${M.fmtNum(lp.aBase)}ˣ into straight line log y = (log a)x + log k!` : `Log-log slope gives exponent n = ${M.fmtNum(lp.n)} and y-intercept gives log(${M.fmtNum(lp.k)})!` },
          { zh: `換去底數 log₂ 亦係同一條直線概念，注意反解時要用 ${b}^{截距} 求 k！`, en: `Remember to invert y-intercept using base b = ${b} (k = b^{intercept})!` },
        ],
        teacherQuestion: { zh: '課堂提問：同學最常將 y-截距「當成係 k 本身」，實際 k 應該點由截距同底數計返出嚟？', en: 'Class prompt: Students often treat the y-intercept as k directly — how do we recover k from intercept c and base b?' },
      };
    } else {
      const pt = info.validPoints[1] || info.validPoints[0];
      out = {
        cueId: 's5-curve',
        mood: 'think',
        trap: false,
        worldTarget: pt ? { x: pt.u, y: pt.v } : { x: 2, y: 10 },
        title: { zh: '選擇對應對數坐標軸', en: 'Choose Linearizing Axes' },
        hints: [
          { zh: ds === 'exp' ? `指數模型 y = ${M.fmtNum(lp.k)}·${M.fmtNum(lp.aBase)}^{x}：應固定 x 線性、只對 y 軸開 log（半對數）！` : `冪次模型 y = ${M.formatPowerTerm(lp.k, lp.n)}：左右兩邊同時取對數 ⇒ 需要 x 與 y 雙對數軸！`, en: ds === 'exp' ? `For y = ${M.fmtNum(lp.k)}·${M.fmtNum(lp.aBase)}^{x}, switch y-axis to log while keeping x linear!` : `For y = ${M.formatPowerTerm(lp.k, lp.n)}, take log on BOTH axes (log-log)!` },
          { zh: '先寫低目標變換式 log y = m·X + c，再睇圖邊條變直線。', en: 'Write log y in terms of X or log x to match y = mX + c directly.' },
        ],
        teacherQuestion: { zh: '課堂提問：比較 y = k·xⁿ 與 y = k·aˣ，喺邊個變量做指數先決定用「雙對數」定「半對數」？', en: 'Class prompt: How do we look at where the variable x sits (base vs exponent) to pick log-log vs semi-log?' },
      };
    }
  } else if (sceneId === 's6') {
    const mode = st.mode || 'bisector';
    const P = { x: st.px ?? 1.2, y: st.py ?? 3.2 };
    const cfg = resolveS6CueCfg(st);
    const ev = M.evaluateLocus(mode, P, cfg);
    const needPair = mode === 'angle' || mode === 'parallel';

    if (mode === 'diameter') {
      out = {
        cueId: `s6-diameter-${ev.isExcludedEndpoint ? 'excl' : (ev.onLocus ? 'on' : 'off')}`,
        mood: ev.isExcludedEndpoint ? 'warn' : (ev.onLocus ? 'eureka' : 'point'),
        trap: Boolean(ev.isExcludedEndpoint),
        worldTarget: P,
        title: {
          zh: ev.isExcludedEndpoint ? '端點 A, B 必須剔除！' : (ev.onLocus ? '∠APB = 90°：直徑圓軌跡！' : '直徑圓 ∠APB = 90° (除 A, B)'),
          en: ev.isExcludedEndpoint ? 'Endpoints A & B Excluded!' : (ev.onLocus ? '∠APB = 90° On Circle!' : 'Diameter Circle (excl. A, B)'),
        },
        hints: [
          { zh: '以定線段 AB 為直徑畫圓，圓周角 ∠APB 永遠等於 90°（用斜率積 m_{PA} · m_{PB} = −1 或畢氏定理推導）！', en: 'Angle in a semicircle is 90° (PA² + PB² = AB²) ⇒ circle on diameter AB!' },
          { zh: '終極陷阱：當 P 疊落 A 或 B 上，無法構成 △APB 或 ∠APB！答題必須講明「不包括 A 及 B」。', en: 'Classic trap: when P = A or B, ∠APB does not exist — ALWAYS state "excluding A and B"!' },
        ],
        teacherQuestion: { zh: '課堂提問：點解 ∠APB = 90° 嘅軌跡雖然係以 AB 為直徑嘅圓，但選擇題寫「全個圓」會錯？', en: 'Class prompt: Why is "the whole circle" without excluding endpoints A and B marked wrong for ∠APB = 90°?' },
      };
    } else if (mode === 'midline') {
      out = {
        cueId: `s6-midline-${ev.onLocus ? 'on' : 'off'}`,
        mood: ev.onLocus ? 'eureka' : 'warn',
        trap: true,
        worldTarget: P,
        title: {
          zh: ev.onLocus ? '準確落於正中平行線！' : '高頻陷阱 (2018 P2 Q25)：先對齊係數！',
          en: ev.onLocus ? 'Right on the Midline!' : 'High-Trap (2018): Align Coeffs First!',
        },
        hints: [
          { zh: '兩平行線等距嘅軌跡只有「夾在正中間嗰 1 條」平行線，唔同於「距一直線 d」嘅兩側一對！', en: 'Equidistant from TWO parallel lines gives ONE midline midway between them (unlike 1 line distance d)!' },
          { zh: '如果一條係 6x−2y+5=0、另一條係 12x−4y+7=0，一定要先乘 ×2 對齊 x, y 係數再取常數平均！', en: 'If x & y coeffs differ (like 6x−2y vs 12x−4y), align coefficients BEFORE averaging constants!' },
        ],
        teacherQuestion: { zh: '課堂提問：做兩平行線中線題時，「6x − 2y + 5 = 0 同 12x − 4y + 7 = 0」直接把 5 同 7 平均點解會錯？', en: 'Class prompt: Why is directly averaging constants of 6x−2y+5=0 and 12x−4y+7=0 wrong?' },
      };
    } else if (mode === 'parabola') {
      out = {
        cueId: `s6-parabola-${ev.onLocus ? 'on' : 'off'}`,
        mood: ev.onLocus ? 'eureka' : 'point',
        trap: false,
        worldTarget: P,
        title: {
          zh: ev.onLocus ? '焦距＝準線距：形成拋物線！' : '拋物線：焦點距 PA = 準線距 d(P, L)',
          en: ev.onLocus ? 'PA = d(P, L) On Parabola!' : 'Parabola: Focus-Directrix Locus',
        },
        hints: [
          { zh: `口訣「點對點用距離式、點對水平線用大減細」：√((x−${M.fmtNum(cfg.focus.x)})²+(y−${M.fmtNum(cfg.focus.y)})²) = |y−${M.fmtNum(cfg.dirK)}|！`, en: `Focus distance formula = vertical distance |y − ${M.fmtNum(cfg.dirK)}| ⇒ quadratic y = Ax² + Bx + C!` },
          { zh: ev.valid ? `兩邊平方消去 y² 項後整理即得頂點式 ${ev.vertexEq}，開口方向取決於焦點在準線上方抑或下方。` : '焦點不可落在準線上。', en: ev.valid ? `Squaring both sides cancels y² and yields ${ev.vertexEq}.` : 'Focus cannot lie on directrix.' },
        ],
        teacherQuestion: { zh: '課堂提問：點解 PA = P 到水平線距離，兩邊平方之後只剩 x² 而冇 y² 項？', en: 'Class prompt: When squaring PA = |y − k|, why does y² cancel out and leave a parabola in x²?' },
      };
    } else if (mode === 'apollonius') {
      const kVal = cfg.k ?? 2;
      const isLine = Boolean(ev.isPerpBisector);
      out = {
        cueId: `s6-apollonius-${isLine ? 'bis' : (ev.onLocus ? 'on' : 'off')}`,
        mood: isLine ? 'eureka' : (ev.onLocus ? 'eureka' : 'point'),
        trap: false,
        worldTarget: isLine ? P : (ev.center || P),
        title: {
          zh: isLine ? 'k = 1：圓瞬間退化為垂直平分線！' : `Apollonius 圓：PA = ${M.fmtNum(kVal)}·PB`,
          en: isLine ? 'k = 1: Collapses to Perp. Bisector!' : `Apollonius Circle: PA = ${M.fmtNum(kVal)}·PB`,
        },
        hints: isLine
          ? [
              { zh: '比值 k = 1 即係 PA = PB！二次項 x²、y² 剛好互相對消，軌跡拉直成 AB 嘅垂直平分線！', en: 'At k = 1, PA = PB! Both x² and y² cancel cleanly, turning the circle into the perpendicular bisector of AB!' },
              { zh: '將 k 拖離 1（例如 k = 2 或 0.5），即刻見到二次項保留，軌跡彎曲成 Apollonius 圓！', en: 'Move k away from 1 (e.g. k = 2 or 0.5) to watch the x² + y² terms survive and curve into a circle!' },
            ]
          : [
              { zh: `動點保持比例 PA = ${M.fmtNum(kVal)}·PB：平方後 x²、y² 係數同為 (1 − k²) ≠ 0，唔會對消 ⇒ 形成 Apollonius 圓 ${ev.stdFracEq || ''}！`, en: `With PA = ${M.fmtNum(kVal)}·PB, x² & y² no longer cancel ⇒ Apollonius circle ${ev.stdFracEq || ''}!` },
              { zh: '試拖 k 滑桿去 1：親眼見證點樣由一個圓瞬間拉直成 2015 P2 Q24 嘅垂直平分線！', en: 'Drag slider k to 1 to watch the Apollonius circle flatten smoothly into the perp. bisector!' },
            ],
        teacherQuestion: {
          zh: '課堂提問：點解 PA = 1·PB 係直線，但 PA = 2·PB 突然變成圓？代數展開後 x² 同 y² 係數有咩變化？',
          en: 'Class prompt: Why is PA = 1·PB a straight line while PA = 2·PB becomes a circle? Compare the x² & y² coefficients!',
        },
      };
    } else if (st.activePreset === 's6-dse2015') {
      const mLabel = ev.line?.label || 'x − 5y + 11 = 0';
      out = {
        cueId: `s6-dse2015-${ev.onLocus ? 'on' : 'off'}`,
        mood: ev.onLocus ? 'eureka' : 'think',
        trap: false,
        worldTarget: ev.midpoint || P,
        title: {
          zh: '2015 P2 Q24：PA = PB 對消證明',
          en: '2015 P2 Q24: PA = PB Proof',
        },
        hints: [
          { zh: `將 PA = PB 兩邊平方後，左右兩邊嘅 x² 同 y² 剛好劃掉對消 ⇒ 必為直線 ${mLabel}！`, en: `Squaring PA = PB cancels x² and y² on both sides ⇒ perpendicular bisector ${mLabel}!` },
          { zh: '切勿同「∠APB = 90°（直徑圓）」混淆——可按「代數對消步驟：開」對照板書！', en: 'Do not confuse with ∠APB = 90° (diameter circle) — toggle Algebra Cancel ON to inspect!' },
        ],
        teacherQuestion: {
          zh: '課堂提問：未揭示直線之前先叫學生投 A/B/C/D，問點解 PA = PB 唔可能係以 AB 為直徑嘅圓？',
          en: 'Class prompt: Poll A/B/C/D first and ask why PA = PB cannot be the circle on diameter AB!',
        },
      };
    } else {
      const mLabel = ev.line?.slopeLabel || ev.line?.label || `x = ${M.fmtNum((cfg.A?.x ?? 0 + (cfg.B?.x ?? 6)) / 2)}`;
      out = {
        cueId: `s6-${mode}-${ev.onLocus ? 'on' : 'off'}`,
        mood: ev.onLocus ? 'eureka' : (needPair ? 'point' : 'think'),
        trap: false,
        worldTarget: P,
        title: {
          zh: ev.onLocus ? '符合軌跡條件！' : needPair ? '切記：一對軌跡（兩條線）！' : '自由拖點搵等距軌跡',
          en: ev.onLocus ? 'Point P Satisfies Locus!' : needPair ? 'Remember: ALWAYS a Pair!' : 'Free-Drag Locus Discovery',
        },
        hints: needPair
          ? [
              { zh: mode === 'angle' ? '兩相交直線有兩對補角 ⇒ 到兩線等距嘅角平分線必有 2 條（互相垂直）！' : `與定線保持距離 d = ${M.fmtNum(cfg.d ?? 2)}，上下／兩側各有一條平行線！`, en: mode === 'angle' ? 'Two intersecting lines form 2 pairs of angles ⇒ 2 perpendicular angle bisectors!' : `Distance d = ${M.fmtNum(cfg.d ?? 2)} from line L exists on BOTH sides!` },
              { zh: 'DSE MC 最常設「只有一條線」做干擾項，見到「距兩相交線等距」或「距定線固定距離」即揀一對！', en: 'DSE MC distractor alerts: never drop the second bisector or the opposite parallel line!' },
            ]
          : [
              { zh: ev.onLocus ? '點 P 正確留低軌跡綠點！再拖去其他符合條件位置睇成條軌跡形狀。' : '將 P 周圍拖動，同時留意距離數據——當偏差趨向 0，就搵到軌跡！', en: ev.onLocus ? 'Great! P stays on the locus — trace more positions to see the full shape.' : 'Drag P freely and watch the live distances converge to exact equality.' },
              { zh: mode === 'circle' ? `到定點距離等於定長 r = ${M.fmtNum(cfg.r)} ⇒ 圓方程 ${ev.stdEq}！` : `到 A、B 兩定點等距 ⇒ 垂直平分線 ${mLabel}！`, en: mode === 'circle' ? `Fixed distance r = ${M.fmtNum(cfg.r)} ⇒ circle ${ev.stdEq}!` : `Equidistant to fixed points A & B ⇒ perpendicular bisector ${mLabel}!` },
            ],
        teacherQuestion: { zh: '課堂提問：點解「到一直線距離為 d」會有 2 條平行線，但「到兩平行線等距」只得 1 條正中線？', en: 'Class prompt: Why does fixed distance d to 1 line give 2 parallel lines, while equidistant to 2 parallel lines gives only 1 midline?' },
      };
    }
  } else if (sceneId === 's7') {
    if (st.phase === 'cross') {
      if (st.crossKind === 'tangent2024') {
        const G = { h: 3, k: -5, r: Math.sqrt(65) };
        const U = { x: st.extUx ?? 10, y: st.extUy ?? 4 };
        const tan = M.solveExternalTangents(G, U);
        out = {
          cueId: `s7-cross-tangent2024-${tan.valid ? 'out' : 'in'}`,
          mood: tan.valid ? (tan.circumArea > 100 ? 'eureka' : 'point') : 'warn',
          trap: !tan.valid,
          worldTarget: tan.valid ? tan.circumCenter : U,
          title: {
            zh: tan.valid ? '外切線共圓：GU 即為直徑！' : 'U 跌入圓內：無法畫外切線！',
            en: tan.valid ? 'External Tangents: GU Is Diameter!' : 'U Inside Circle: No Tangents!',
          },
          hints: tan.valid
            ? [
                { zh: '2024 P1 Q17(b)(ii) 跨圓關鍵：半徑 ⊥ 切線令 ∠GVU = ∠GWU = 90° ⇒ 對角互補，U, V, W, G 四點共圓，且斜邊 GU 正正係外接圓直徑！', en: '2024 P1 Q17 key link: Radius ⊥ tangent gives ∠GVU = ∠GWU = 90°, so U, V, W, G are concyclic with diameter GU!' },
                { zh: `共圓半徑 = GU/2 = ${M.fmtNum(tan.circumRadius, { dp: 2 })} ⇒ 面積 πR² = ${M.fmtNum(tan.circumArea, { dp: 2 })} ${tan.circumArea > 100 ? '> 100 ✓' : '≤ 100'}！`, en: `Circumradius = GU/2 = ${M.fmtNum(tan.circumRadius, { dp: 2 })} ⇒ area πR² = ${M.fmtNum(tan.circumArea, { dp: 2 })} ${tan.circumArea > 100 ? '> 100 ✓' : '≤ 100'}!` },
              ]
            : [
                { zh: '切線必須由圓外一點畫出，而家 U 距離圓心 ≤ 半徑 √65，請向外拉開 U。', en: 'External tangents require U outside the circle (GU > √65). Drag U outward!' },
                { zh: '可按下方「U(10, 4)」快速回復 2024 公開試原題數據。', en: 'Click U(10, 4) below to restore the 2024 DSE configuration.' },
              ],
          teacherQuestion: { zh: '課堂提問：點解題目一提到「由外點 U 作圓 G 嘅兩條切線 UV, UW」，就唔使求 V, W 坐標都可以直接計出 UVWG 共圓面積？', en: 'Class prompt: Why can we find the circumcircle area of UVWG immediately from GU alone without solving for V and W?' },
        };
      } else {
        out = {
          cueId: 's7-cross-chord2017',
          mood: 'eureka',
          trap: false,
          worldTarget: { x: 3, y: 2 },
          title: { zh: '弦垂平線必穿過圓心 G！', en: 'Chord ⊥ Bisector Always Meets G!' },
          hints: [
            { zh: '2017 P2 Q27 [39%]：題目給任意弦中點或「與弦 A, B 等距（垂平線）」⇒ 該直線必過圓心 G(3, 2)！', en: '2017 P2 Q27 [39%]: Any point equidistant from chord endpoints A & B lies on the chord perpendicular bisector through G(3, 2)!' },
            { zh: '試拖動圓周上點 A 或 B：無論弦點樣轉，粉色垂直平分線永遠鎖實穿過綠點 G(3, 2)！', en: 'Drag A or B around the circle — the pink perpendicular bisector NEVER leaves centre G(3, 2)!' },
          ],
          teacherQuestion: { zh: '課堂提問：點解當題目話「與圓兩交點 A, B 等距之軌跡過圓外一點」，只要代入圓心坐標就可以反求未知數？', en: 'Class prompt: Why can we substitute circle centre G directly into the perpendicular bisector of chord AB?' },
        };
      }
    } else if (st.phase === 'general') {
      const ci = M.analyzeGeneralCircle(st.D ?? -4, st.E ?? -6, st.F ?? -4, st.leadCoeff ?? 1);
      if (ci.status === 'invalid') {
        out = {
          cueId: 's7-k0-trap',
          mood: 'warn',
          trap: true,
          worldTarget: { x: 2, y: 2 },
          title: { zh: 'k = 0 退化方程！', en: 'k = 0 Invalid Circle!' },
          hints: [
            { zh: '冇咗 x² + y² 項就只係一次直線方程，唔可以當圓做配方！', en: 'Without x² + y², the equation reduces to a straight line, not a circle!' },
            { zh: '用「x² + y² (k=1)」或「2x² + 2y² (k=2)」比較係數標準化步驟。', en: 'Switch k back to 1 or 2 to test real, point, and empty circles.' },
          ],
          teacherQuestion: { zh: '課堂提問：圓一般式嘅三個必要條件（k ≠ 0 且 x² 與 y² 同係數、無 xy 項、r² > 0）缺一不可嗎？', en: 'Class prompt: Why must all three conditions hold for a general quadratic to represent a real circle?' },
        };
      } else if ((st.leadCoeff ?? 1) !== 1) {
        out = {
          cueId: 's7-lead2-trap',
          mood: 'warn',
          trap: true,
          worldTarget: Number.isFinite(ci.h) ? { x: ci.h, y: ci.k } : { x: 2, y: 2 },
          title: { zh: `DSE 必中陷阱：k = ${M.fmtNum(st.leadCoeff)}！`, en: `DSE Trap: Leading Coeff k = ${M.fmtNum(st.leadCoeff)}!` },
          hints: [
            { zh: `千祈唔好直接用 D/2！因為 x² 同 y² 前面係 ${M.fmtNum(st.leadCoeff)}，未化標準式！`, en: `NEVER plug D/2 directly before dividing out leading coefficient k = ${M.fmtNum(st.leadCoeff)}!` },
            { zh: `第一步必須全式除以 ${M.fmtNum(st.leadCoeff)}，得出真正嘅 d, e, f 先計圓心 (−d/2, −e/2) 同 r²！`, en: `Divide the entire equation by k = ${M.fmtNum(st.leadCoeff)} first to get true d, e, f!` },
          ],
          teacherQuestion: { zh: '課堂提問：如果學生唔小心忘記全式除以 k 直接抄 D, E 除 −2，圓心錯咗幾多倍？', en: 'Class prompt: If a student forgets to divide kx² + ky² + ... by k, how far off is the inferred centre?' },
        };
      } else if (ci.status === 'no_real_locus') {
        out = {
          cueId: 's7-empty-circle',
          mood: 'warn',
          trap: true,
          worldTarget: { x: ci.h, y: ci.k },
          title: { zh: '虛圓：r² < 0 無實數圓！', en: 'Empty Locus: r² < 0!' },
          hints: [
            { zh: '配出平方和等於負數（r² < 0），喺實數坐標平面上沒有任何點滿足！', en: 'Sum of squares cannot equal a negative number (r² < 0) — empty locus!' },
            { zh: '試細心減小常數 F，觀察 r² 由負變 0（點圓）再變正（實圓）。', en: 'Decrease F to watch r² cross from < 0 (empty) to 0 (point) to > 0 (circle).' },
          ],
          teacherQuestion: { zh: '課堂提問：r² = 0（點圓）同 r² < 0（虛圓）分別代表有幾多個實數點？', en: 'Class prompt: How many real points satisfy r² = 0 vs r² < 0?' },
        };
      } else {
        out = {
          cueId: ci.status === 'point_circle' ? 's7-point' : 's7-real',
          mood: ci.status === 'point_circle' ? 'eureka' : 'point',
          trap: false,
          worldTarget: { x: ci.h, y: ci.k },
          title: { zh: ci.status === 'point_circle' ? '點圓：只得圓心一點！' : '圓心與半徑追蹤', en: ci.status === 'point_circle' ? 'Point Circle (r² = 0)!' : 'Centre & Radius Tracking' },
          hints: [
            { zh: '由 (x − h)² + (y − k)² = r² 或一般式讀出圓心坐標同半徑平方。', en: 'Read centre (h, k) = (−D/2, −E/2) and verify r² = h² + k² − F.' },
            { zh: '試撳「2x²+2y² 陷阱」預設，比較除以 2 前後 D, E 係數點樣影響結果！', en: 'Try the k = 2 preset to verify dividing by leading coeff before completing the square.' },
          ],
          teacherQuestion: { zh: '課堂提問：點解只要 F 增大，圓半徑就會縮細而圓心位置完全唔變？', en: 'Class prompt: Why does changing F affect only the radius while keeping the circle centre fixed?' },
        };
      }
    } else {
      const m = st.lineM ?? 1;
      const L = st.lineKind === 'vertical' ? M.verticalLine(st.xVert ?? 5) : M.lineGeneralFromSlopeIntercept(m, st.lineB ?? 3);
      const res = M.intersectCircleGeneralLine({ h: 0, k: 0, r: 5 }, L);
      const isTan = res.relation === 'tangent';
      out = {
        cueId: `s7-line-${res.relation}`,
        mood: isTan ? 'eureka' : (res.relation === 'secant' ? 'point' : 'think'),
        trap: false,
        worldTarget: res.foot || { x: 0, y: 0 },
        title: { zh: isTan ? '切線垂直標記亮起！' : '圓心距 d vs 半徑 r ＆ Δ', en: isTan ? 'Tangent Perpendicularity!' : 'Distance d vs r & Δ' },
        hints: [
          { zh: isTan ? '睇切點嗰個直角方塊！幾何法 d = r 同代數法 Δ = 0 永遠同時成立，半徑 ⊥ 切線！' : '比較圓心 O 到直線 L 嘅垂直距離 d 與 r = 5：d < r 有 2 交點；d = r 相切；d > r 外離。', en: isTan ? 'Notice the right-angle square at the tangency point! d = r coincides with Δ = 0 and radius ⊥ tangent!' : 'Compare distance d to radius r = 5: d < r cuts twice, d = r touches once, d > r misses!' },
          { zh: '按「✨ 一鍵解析相切 (Δ=0)」可根據當前斜率 m 即時解析計算準確切線 b = ±r√(1+m²)！', en: 'Click ✨ Analytic Tangent (Δ=0) to solve exact tangent b = ±r√(1+m²) for any slope m!' },
        ],
        teacherQuestion: { zh: '課堂提問：做圓與直線交點問題時，幾時用「距離 d vs r」快過「聯立方程計 Δ」？', en: 'Class prompt: When is point-to-line distance d vs r faster than substituting into quadratic Δ?' },
      };
    }
  } else if (sceneId === 's8') {
    const A = { x: st.ax ?? 0, y: st.ay ?? 0 };
    const B = { x: st.bx ?? 6, y: st.by ?? 0 };
    const C = { x: st.cx ?? 0, y: st.cy ?? 8 };
    const t = M.analyzeTriangleCentres(A, B, C);
    if (!t.valid) {
      out = {
        cueId: 's8-collinear',
        mood: 'warn',
        trap: true,
        worldTarget: A,
        title: { zh: '三點共線警報！', en: 'Collinear Vertices Warning!' },
        hints: [
          { zh: '三個頂點排成一條直線，面積為 0，四心全部未定義！', en: 'A, B, C lie on a straight line (area = 0) — triangle centres do not exist.' },
          { zh: '拉開其中一個頂點形成非退化三角形，即刻重新追蹤四心。', en: 'Drag any vertex off the line to restore △ABC and its four centres.' },
        ],
        teacherQuestion: { zh: '課堂提問：點樣用面積或斜率迅速判斷三個已知坐標點係咪共線？', en: 'Class prompt: How do we test quickly with slopes if 3 coordinates are collinear?' },
      };
    } else if (st.phase === 'construct') {
      const cAct = ['O', 'I', 'G', 'H'].includes(st.active) ? st.active : 'O';
      const s = Math.max(1, Math.min(7, st.constrStep || 1));
      let wt = t[cAct];
      if (cAct === 'O') {
        if (s <= 3) wt = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
        else if (s === 4) wt = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
      } else if (cAct === 'I') {
        if (s === 2 || s === 3) wt = A;
        else if (s === 4) wt = B;
        else if (s === 6) {
          const ft = M.footOfPerpendicular(t.I, B, C);
          wt = ft.valid ? { x: ft.x, y: ft.y } : t.I;
        }
      } else if (cAct === 'G') {
        if (s <= 3) wt = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
        else if (s === 4) wt = { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 };
      } else if (cAct === 'H') {
        const fD = M.footOfPerpendicular(A, B, C);
        const fE = M.footOfPerpendicular(B, A, C);
        const fF = M.footOfPerpendicular(C, A, B);
        if (s <= 3 && fD.valid) wt = { x: fD.x, y: fD.y };
        else if (s === 4 && fE.valid) wt = { x: fE.x, y: fE.y };
        else if (s === 6 && fF.valid) wt = { x: fF.x, y: fF.y };
      }
      const stepHintMap = {
        O: [
          { zh: '作圖要訣：外心 O 係「垂直平分線」交點——一定要先取中點再作垂直線！', en: 'Circumcentre O comes from perpendicular bisectors: midpoint FIRST, then 90°!' },
          { zh: '交點 O 到 A, B, C 三頂點距離相等 (= 外接圓半徑 R)，鈍角時 O 會走到形外。', en: 'O is equidistant to all 3 vertices (radius R) and exits obtuse triangles!' },
        ],
        I: [
          { zh: '作圖要訣：內心 I 係「角平分線」交點，唔係對邊中點！', en: 'Incentre I comes from angle bisectors — NOT side midpoints!' },
          { zh: '從 I 向三邊作垂足（Step 6 黃色直角標記）距離相等為 r，故 I 永遠在形內。', en: 'Perpendicular distances from I to all 3 sides equal r — I always stays inside △ABC!' },
        ],
        G: [
          { zh: '作圖要訣：重心 G 係「頂點連對邊中點」（中線）嘅交點，唔使直角！', en: 'Centroid G joins vertices to opposite midpoints (medians) — no 90° needed!' },
          { zh: '中線被 G 分為 2 : 1（AG : GM = 2 : 1），坐標直接係三頂點平均，必在形內！', en: 'Medians divide 2:1 at G = (A+B+C)/3 — area-balance point always inside △!' },
        ],
        H: [
          { zh: '作圖要訣：垂心 H 係「過頂點垂直於對邊」（高線）交點——鈍角三角形必須延長底邊找垂足 D/E/F！', en: 'Orthocentre H uses altitudes through vertices ⊥ opposite sides — obtuse △ needs side extensions!' },
          { zh: t.isEquilateral ? '等邊三角形四心重合 (O = I = G = H)，歐拉線不唯一定義！' : '注意 O, G, H 構成歐拉線（且 OG:GH = 1:2）；鈍角時 O 同 H 一齊走出形外！', en: t.isEquilateral ? 'Equilateral △ merges O = I = G = H so the Euler line is undefined!' : 'Check the Euler line O–G–H (1:2); in obtuse △, BOTH O and H move outside!' },
        ],
      };
      out = {
        cueId: `s8-constr-${cAct}-${s}-${t.triangleType}`,
        mood: s === 7 ? 'eureka' : (t.triangleType === 'obtuse' && (cAct === 'O' || cAct === 'H') ? 'warn' : 'point'),
        trap: t.triangleType === 'obtuse' && (cAct === 'O' || cAct === 'H'),
        worldTarget: wt,
        title: { zh: `作圖追踪 (${cAct} · 第 ${s}/7 步)`, en: `Constructing ${cAct} (Step ${s}/7)` },
        hints: stepHintMap[cAct],
        teacherQuestion: { zh: `課堂提問：對比作圖 ${cAct} 用嘅線（垂直平分/角平分/中線/高），點解四心之中邊兩顆最易搞亂？`, en: `Class prompt: Comparing perpendicular bisector vs median vs altitude, which pair is confused most often in exams?` },
      };
    } else if (t.isEquilateral) {
      out = {
        cueId: 's8-equil',
        mood: 'eureka',
        trap: false,
        worldTarget: t.G,
        title: { zh: '等邊 △：四心重合！', en: 'Equilateral △: O=I=G=H!' },
        hints: [
          { zh: '因為等邊三角形三條對稱軸完全疊合，O = I = G = H 全部疊在同一點！', en: 'By 3-fold symmetry, all 4 centres collapse onto the exact same point!' },
          { zh: '當 O 同 H 重合時，經過 O 同 H 嘅「歐拉線」不再唯一定義（需要排除等邊情形）。', en: 'Because O = H here, the Euler line through O and H is undefined in equilateral △!' },
        ],
        teacherQuestion: { zh: '課堂提問：如果題目講明「某三角形四心完全重合」，呢個三角形必然屬於咩類型？', en: 'Class prompt: If O = I = G = H in a triangle, what triangle type must it be?' },
      };
    } else if (t.triangleType === 'obtuse') {
      const targetKey = st.active === 'O' || st.active === 'H' ? st.active : 'H';
      out = {
        cueId: `s8-obtuse-${targetKey}`,
        mood: 'warn',
        trap: true,
        worldTarget: t[targetKey],
        title: { zh: '鈍角重點：O 同 H 雙雙出界！', en: 'Obtuse △: BOTH O & H Exit!' },
        hints: [
          { zh: 'DSE MC 高頻考點！鈍角三角形入面，外心 O 同垂心 H 一齊飛出三角形之外！', en: 'High-yield DSE MC! In an obtuse triangle, BOTH Circumcentre O and Orthocentre H lie OUTSIDE!' },
          { zh: '相反地，內心 I（內切圓）同重心 G（頂點平均）無論幾鈍角都永遠留喺形內。', en: 'Meanwhile Incentre I (incircle) and Centroid G (average) ALWAYS remain strictly inside!' },
        ],
        teacherQuestion: { zh: '課堂提問：如果變回直角三角形（90°），O 同 H 會分別停留喺三角形邊兩個特別位置？', en: 'Class prompt: At exactly 90° (right triangle), where do O and H land respectively?' },
      };
    } else if (st.show2019Bisector) {
      out = {
        cueId: 's8-2019-incentre',
        mood: 'eureka',
        trap: true,
        worldTarget: t.I,
        title: { zh: '2019 P1 Q17：內心 pr = 2a 公式！', en: '2019 P1 Q17: Incentre pr = 2a!' },
        hints: [
          { zh: `切記公式係 pr = 2a（唔係 pr = a！）⇒ 周界 ${M.fmtNum(t.perimeter)}×r = 2×${M.fmtNum(t.area)} 得 r = ${M.fmtNum(t.r)}，即刻定出 I(${M.fmtNum(t.I.x)}, ${M.fmtNum(t.I.y)})！`, en: `Use pr = 2a (NOT pr = a!): perimeter ${M.fmtNum(t.perimeter)}×r = 2×${M.fmtNum(t.area)} ⇒ r = ${M.fmtNum(t.r)} and I(${M.fmtNum(t.I.x)}, ${M.fmtNum(t.I.y)})!` },
          { zh: '當點 P 滿足 ∠OHP = ∠KHP 時，軌跡正係 △OHK 的內角平分線（穿過 H 與 I），即直線 8x − y − 60 = 0！', en: 'Locus of P with ∠OHP = ∠KHP is the interior angle bisector through H & I (8x − y − 60 = 0 at (0,0),(14,0),(9,12))!' },
        ],
        teacherQuestion: { zh: '課堂提問：喺 DSE 2019 P1 Q17 用內心計出 I 坐標之後，點解一條角平分線方程只需要 I 同一個頂點 H 就可以寫出？', en: 'Class prompt: Once incentre I is found via pr = 2a, why do vertex H and I immediately determine the angle bisector locus?' },
      };
    } else {
      const cAct = ['O', 'I', 'G', 'H'].includes(st.active) ? st.active : 'O';
      out = {
        cueId: `s8-free-${cAct}-${t.triangleType}`,
        mood: 'point',
        trap: false,
        worldTarget: t[cAct],
        title: { zh: `四心定位 (${cAct})`, en: `Locating Centre ${cAct}` },
        hints: [
          { zh: t.triangleType === 'right' ? '直角三角形亮點：外心 O 正好係斜邊中點，垂心 H 正好係直角頂點！' : '銳角三角形四心全喺形內；試拖動一個頂點變鈍角，睇 O 同 H 點樣飛出去！', en: t.triangleType === 'right' ? 'Right △ special: O sits on the hypotenuse midpoint, and H sits right at the 90° vertex!' : 'Acute △ keeps all 4 centres inside — drag a vertex obtuse to push O & H outside!' },
          { zh: '試切換到「作圖步步睇 (O/I/G/H)」，逐步驟確認邊一條線決定邊一顆心！', en: 'Switch to Construction (O/I/G/H) mode to inspect each geometric definition step by step!' },
        ],
        teacherQuestion: { zh: '課堂提問：已知直角三角形兩條直角邊係 (0,0)-(6,0) 同 (0,0)-(0,8)，唔寫方程點樣口算 O 同 H？', en: 'Class prompt: On right triangle (0,0)-(6,0)-(0,8), how do we read O and H mentally without solving lines?' },
      };
    }
  } else if (sceneId === 's9') {
    const r = ROUTES[(st.selected || 1) - 1] || ROUTES[0];
    const handles = Array.isArray(opts.handles) ? opts.handles : [];
    const targetHandle = (opts.hoverNode != null && handles[opts.hoverNode])
      ? handles[opts.hoverNode]
      : (handles[r.nodes[0]] || null);
    out = {
      cueId: `s9-${r.id}-${opts.hoverNode ?? 'route'}`,
      mood: 'point',
      trap: false,
      worldTarget: null,
      screenTarget: targetHandle ? { x: targetHandle.x, y: targetHandle.y } : null,
      title: { zh: `${r.id} 跨課題溫習路線`, en: `${r.id} Cross-Topic Route` },
      hints: [
        { zh: `呢條路線串連「${r.descZh}」，公開試長題最鍾意將前後兩站夾埋出題。`, en: `This route links "${r.descEn}" — a classic HKDSE multi-part exam pairing.` },
        { zh: '點擊星圖任何節點可以直接飛返去重溫；或按右上角「DSE 小測」實戰選擇題與長題目！', en: 'Click any star node to revisit its station, or open DSE Quiz to test MC and long questions!' },
      ],
      teacherQuestion: { zh: '課堂提問：由一條路線圖出發，邊一個條件（聯立、垂直、判別式、軌跡）係跨站拆題鑰匙？', en: 'Class prompt: Across this route, which core condition links Part (a) algebra to Part (b) geometry?' },
    };
  }

  if (out.worldTarget && !out.screenTarget && plot) {
    out.screenTarget = mapTarget(plot, out.worldTarget);
  }
  return out;
}

export const SLIDER_NARRATION_KEYS = {
  s0: ['x', 'rateA', 'baseB', 'rateB'],
  s1: ['c1', 'x0', 'm2', 'c2'],
  s2: ['m', 'c', 'm1', 'm2', 'x1', 'y1', 'x2', 'y2'],
  s3: ['x', 'fenceLen', 'a', 'h', 'k', 'L', 'deltaA', 'deltaK'],
  s4: ['a', 'b', 'h', 'k', 'refX'],
  s5: ['expK', 'expA', 'powerK', 'powerN'],
  s6: ['locusBx', 'locusRatio', 'locusR', 'locusD', 'locusRefK', 'locusM', 'locusC1', 'locusC2', 'locusAngleDeg', 'locusFocusY', 'locusDirK', 'px', 'py'],
  s7: ['D', 'E', 'F', 'xVert', 'lineB', 'lineM', 'chordAngA', 'chordAngB', 'extUx', 'extUy'],
  s8: ['cx', 'cy', 'bx', 'constrStep'],
};

function fmtRatioPair(A, B, C) {
  return `${M.fmtNum(A)}x ${B >= 0 ? '+' : '−'} ${M.fmtNum(Math.abs(B))}y ${C >= 0 ? '+' : '−'} ${M.fmtNum(Math.abs(C))} = 0`;
}

export function resolveSliderNarration(sceneId, sliderKey, st = {}, lang = 'zh') {
  const l = lang === 'en' ? 'en' : 'zh';
  const k = sliderKey || '';

  if (sceneId === 's0') {
    const rA = st.rateA ?? 100, bB = st.baseB ?? 400, rB = st.rateB ?? 60, x = st.x ?? 0;
    const res = M.solvePlans(rA, bB, rB, x);
    const inter = res.intersection;
    const interTxt = inter.classification === 'valid_practical'
      ? (l === 'en' ? `tie at (${M.fmtNum(inter.x)} GB, \$${M.fmtNum(inter.y)})` : `打和點 (${M.fmtNum(inter.x)} GB, \$${M.fmtNum(inter.y)})`)
      : inter.classification === 'negative_algebraic_only'
        ? (l === 'en' ? `algebraic x = ${M.fmtNum(inter.x)} < 0 (no tie for x ≥ 0)` : `代數交點 x = ${M.fmtNum(inter.x)} < 0（x ≥ 0 無打和）`)
        : inter.classification === 'coincident'
          ? (l === 'en' ? 'always identical (∞ ties)' : '完全重合（恆等價）')
          : (l === 'en' ? 'parallel (never ties)' : '平行無交點（永不打和）');
    if (k === 'x') {
      const winner = Math.abs(res.diff) < 1e-6 ? (l === 'en' ? 'exact tie!' : '剛剛好打和！') : (res.yA < res.yB ? (l === 'en' ? 'Plan A cheaper' : 'Plan A 較平') : (l === 'en' ? 'Plan B cheaper' : 'Plan B 較平'));
      return l === 'en'
        ? `Usage x = ${M.fmtNum(x)} GB: A = \$${M.fmtNum(res.yA)}, B = \$${M.fmtNum(res.yB)} (${winner}).`
        : `用量 x = ${M.fmtNum(x)} GB：Plan A = \$${M.fmtNum(res.yA)}，Plan B = \$${M.fmtNum(res.yB)}（${winner}）。`;
    }
    if (k === 'rateA') {
      return l === 'en'
        ? `Plan A rate = \$${M.fmtNum(rA)}/GB (slope m₁): ${interTxt}.`
        : `Plan A 每 GB 收費 \$${M.fmtNum(rA)}（斜率 m₁）：${interTxt}。`;
    }
    if (k === 'baseB') {
      return l === 'en'
        ? `Plan B base fee = \$${M.fmtNum(bB)} (y-intercept c₂): ${interTxt}.`
        : `Plan B 基本月費 \$${M.fmtNum(bB)}（y-截距 c₂）：${interTxt}。`;
    }
    return l === 'en'
      ? `Plan B rate = \$${M.fmtNum(rB)}/GB (slope m₂): ${interTxt}.`
      : `Plan B 每 GB 收費 \$${M.fmtNum(rB)}（斜率 m₂）：${interTxt}。`;
  }

  if (sceneId === 's1') {
    const c1 = st.c1 ?? 2, x0 = st.x0 ?? 3, m2 = st.m2 ?? -1, c2 = st.c2 ?? 4;
    const L1 = M.lineGeneralFromSlopeIntercept(1, c1);
    const L2 = st.lineKind === 'vertical' ? M.verticalLine(x0) : M.lineGeneralFromSlopeIntercept(m2, c2);
    const cls = M.classifyGeneralLines(L1, L2);
    const outcome = cls.classification === 'unique'
      ? (l === 'en' ? `unique intersection (${M.fmtNum(cls.intersection.x)}, ${M.fmtNum(cls.intersection.y)})` : `唯一交點 (${M.fmtNum(cls.intersection.x)}, ${M.fmtNum(cls.intersection.y)})`)
      : cls.classification === 'parallel'
        ? (l === 'en' ? 'parallel: 0 solutions' : '兩線平行：無解')
        : (l === 'en' ? 'coincident: ∞ solutions' : '兩線重合：無限多解');
    if (k === 'c1') return l === 'en' ? `Shift L₁ intercept c₁ = ${M.fmtNum(c1)} (x − y + ${M.fmtNum(c1)} = 0) → ${outcome}.` : `調整 L₁ 截距 c₁ = ${M.fmtNum(c1)} ⇒ ${outcome}。`;
    if (k === 'x0') return l === 'en' ? `Vertical line L₂: x = ${M.fmtNum(x0)} (general form A=1, B=0) → ${outcome}.` : `垂直線 L₂：x = ${M.fmtNum(x0)}（一般式 A=1, B=0）⇒ ${outcome}。`;
    if (k === 'm2') return l === 'en' ? `L₂ slope m₂ = ${M.fmtNum(m2)} vs L₁ slope 1 → ${outcome}.` : `調整 L₂ 斜率 m₂ = ${M.fmtNum(m2)}（對照 L₁ 斜率 1）⇒ ${outcome}。`;
    return l === 'en' ? `L₂ intercept c₂ = ${M.fmtNum(c2)} → ${outcome}.` : `調整 L₂ 截距 c₂ = ${M.fmtNum(c2)} ⇒ ${outcome}。`;
  }

  if (sceneId === 's2') {
    if (k === 'm' || k === 'c') {
      const m = st.m ?? 40, c = st.c ?? 500;
      return k === 'm'
        ? (l === 'en' ? `Slope m = ${M.fmtNum(m)}: each +1 GB adds \$${M.fmtNum(m)} (y = ${M.fmtNum(m)}x + ${M.fmtNum(c)}).` : `斜率 m = ${M.fmtNum(m)}：每多 1 GB 加 \$${M.fmtNum(m)}（y = ${M.fmtNum(m)}x + ${M.fmtNum(c)}）。`)
        : (l === 'en' ? `y-intercept c = ${M.fmtNum(c)}: baseline cost at x = 0 shifts vertically (y = ${M.fmtNum(m)}x + ${M.fmtNum(c)}).` : `y-截距 c = ${M.fmtNum(c)}：x = 0 起點垂直平移（y = ${M.fmtNum(m)}x + ${M.fmtNum(c)}）。`);
    }
    if (k === 'm1' || k === 'm2') {
      const m1 = st.m1 ?? 0.5, m2 = st.m2 ?? -0.5;
      const prod = m1 * m2;
      const perp = Math.abs(prod + 1) < 1e-4;
      const targetM2 = Math.abs(m1) < 1e-6 ? 'undefined' : M.fmtNum(-1 / m1);
      return l === 'en'
        ? `m₁ = ${M.fmtNum(m1)}, m₂ = ${M.fmtNum(m2)} → m₁·m₂ = ${M.fmtNum(prod, { dp: 2 })}${perp ? ' = −1 ✓ (90°)' : ` (need m₂ = ${targetM2} for ⊥)`}.`
        : `m₁ = ${M.fmtNum(m1)}、m₂ = ${M.fmtNum(m2)} ⇒ m₁·m₂ = ${M.fmtNum(prod, { dp: 2 })}${perp ? ' = −1 ✓ 垂直 90°' : `（垂直需 m₂ = ${targetM2}）`}。`;
    }
    const P1 = { x: st.x1 ?? 0, y: st.y1 ?? 1 };
    const P2 = { x: st.x2 ?? 4, y: st.y2 ?? 3 };
    const L = M.lineGeneralFromPoints(P1, P2);
    if (!L.valid) return l === 'en' ? 'P₁ and P₂ coincide — drag them apart to define a unique line!' : 'P₁ 與 P₂ 重合，無法定出唯一斜率或直線，請拉開兩點！';
    const slopeTxt = L.isVertical ? (l === 'en' ? 'undefined (vertical)' : '未定義（垂直線）') : (M.formatFractionSlope(P2.y - P1.y, P2.x - P1.x) || M.fmtNum(L.slope));
    return l === 'en'
      ? `Move ${k.toUpperCase()}: P₁(${M.fmtNum(P1.x)},${M.fmtNum(P1.y)}), P₂(${M.fmtNum(P2.x)},${M.fmtNum(P2.y)}) → m = ${slopeTxt}, ${fmtRatioPair(L.A, L.B, L.C)}.`
      : `移動 ${k.toUpperCase()}：P₁(${M.fmtNum(P1.x)},${M.fmtNum(P1.y)})、P₂(${M.fmtNum(P2.x)},${M.fmtNum(P2.y)}) ⇒ m = ${slopeTxt}，${fmtRatioPair(L.A, L.B, L.C)}。`;
  }

  if (sceneId === 's3') {
    if (k === 'x' || k === 'fenceLen') {
      const P = st.fenceLen ?? 24, x = st.x ?? 3;
      const g = M.analyzeGarden(P, x);
      const optX = P / 4, maxA = (P * P) / 8;
      return g.domainStatus === 'out_of_domain'
        ? (l === 'en' ? `x = ${M.fmtNum(x)} m exceeds domain 0 < x < ${M.fmtNum(P / 2)} m (length ${M.fmtNum(P - 2 * x)} ≤ 0)!` : `闊度 x = ${M.fmtNum(x)} m 超出定義域 0 < x < ${M.fmtNum(P / 2)} m（長度 ≤ 0，現實唔成立）！`)
        : (l === 'en' ? `P = ${M.fmtNum(P)} m, x = ${M.fmtNum(x)} m → length = ${M.fmtNum(g.length)} m, Area = ${M.fmtNum(g.area)} m² (max ${M.fmtNum(maxA)} at x = ${M.fmtNum(optX)}).` : `圍欄 P = ${M.fmtNum(P)} m、闊 x = ${M.fmtNum(x)} m ⇒ 長 ${M.fmtNum(g.length)} m、面積 ${M.fmtNum(g.area)} m²（極大 ${M.fmtNum(maxA)} 於 x = ${M.fmtNum(optX)}）。`);
    }
    if (k === 'a' || k === 'h' || k === 'k') {
      const a = st.a ?? 1, h = st.h ?? -1, kv = st.k ?? 0;
      const pInfo = M.analyzeParabola(a, h, kv);
      if (!pInfo.isQuadratic) return l === 'en' ? `a = 0: collapses into horizontal line y = ${M.fmtNum(kv)} (no vertex or extremum)!` : `a = 0：退化為水平線 y = ${M.fmtNum(kv)}，沒有頂點亦無極值！`;
      const ext = a > 0 ? (l === 'en' ? `min ${M.fmtNum(kv)}` : `極小值 ${M.fmtNum(kv)}`) : (l === 'en' ? `max ${M.fmtNum(kv)}` : `極大值 ${M.fmtNum(kv)}`);
      return l === 'en'
        ? `Vertex form: a = ${M.fmtNum(a)} (${a > 0 ? 'opens up' : 'opens down'}), vertex (${M.fmtNum(h)}, ${M.fmtNum(kv)}) → ${ext}.`
        : `頂點式：a = ${M.fmtNum(a)}（${a > 0 ? '開口向上' : '開口向下'}），頂點 (${M.fmtNum(h)}, ${M.fmtNum(kv)}) ⇒ ${ext}。`;
    }
    const dA = st.deltaA ?? 1, dK = st.deltaK ?? -1, Lv = st.L ?? 2;
    if (Math.abs(dA) < 1e-9) return l === 'en' ? 'a = 0: not a quadratic — discriminant Δ does not apply!' : '開口 a = 0：已非二次方程，不能使用判別式 Δ！';
    const qRes = M.solveQuadraticHorizontal(dA, -4 * dA, 4 * dA + dK, Lv);
    const dLabel = qRes.classification === 'tangent' ? (l === 'en' ? 'Δ = 0 (tangent!)' : 'Δ = 0（相切！）') : qRes.classification === 'two' ? (l === 'en' ? 'Δ > 0 (2 roots)' : 'Δ > 0（2 實根）') : (l === 'en' ? 'Δ < 0 (no real root)' : 'Δ < 0（無實根）');
    return l === 'en'
      ? `a = ${M.fmtNum(dA)}, vertex y = ${M.fmtNum(dK)}, line L = ${M.fmtNum(Lv)} → Δ = ${M.fmtNum(qRes.discriminant, { dp: 2 })}, ${dLabel}.`
      : `a = ${M.fmtNum(dA)}、頂點 y = ${M.fmtNum(dK)}、水平線 L = ${M.fmtNum(Lv)} ⇒ Δ = ${M.fmtNum(qRes.discriminant, { dp: 2 })}，${dLabel}。`;
  }

  if (sceneId === 's4') {
    const a = st.a ?? 1, b = st.b ?? 1, h = st.h ?? 0, kv = st.k ?? 0, x0 = st.refX ?? 4;
    const y0 = M.evalFunctionFamily(st.family || 'asym', x0);
    const mapped = M.transformPoint(x0, y0, st);
    if (!mapped.valid) return l === 'en' ? 'b = 0 collapses horizontal scale (x₀/b undefined) — move b away from 0!' : 'b = 0 時 x₀ ÷ b 無定義，水平變換崩潰！請移開 b。';
    if (k === 'a') return l === 'en' ? `Vertical scale a = ${M.fmtNum(a)}${a < 0 ? ' (reflects across x-axis)' : ''}: P′ = (${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)}).` : `垂直縮放 a = ${M.fmtNum(a)}${a < 0 ? '（沿 x 軸反射）' : ''}：映射點 P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)})。`;
    if (k === 'b') return l === 'en' ? `Horizontal factor b = ${M.fmtNum(b)} (width × 1/${M.fmtNum(Math.abs(b))}${b < 0 ? ', flip y-axis' : ''}): P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)}).` : `水平係數 b = ${M.fmtNum(b)}（闊度變 1/${M.fmtNum(Math.abs(b))}${b < 0 ? '，沿 y 軸反射' : ''}）：P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)})。`;
    if (k === 'h') return l === 'en' ? `Horizontal shift h = ${M.fmtNum(h)} (after factoring b): P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)}).` : `水平平移 h = ${M.fmtNum(h)}（須先抽公因數 b）：P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)})。`;
    if (k === 'k') return l === 'en' ? `Vertical shift k = ${M.fmtNum(kv)}: shifts whole curve ${kv >= 0 ? 'up' : 'down'} → P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)}).` : `垂直平移 k = ${M.fmtNum(kv)}：全圖${kv >= 0 ? '上移' : '下移'} ⇒ P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)})。`;
    return l === 'en' ? `Sample point P(${M.fmtNum(x0)}, ${M.fmtNum(y0)}) maps to P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)}).` : `取樣點 P(${M.fmtNum(x0)}, ${M.fmtNum(y0)}) 映射至 P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)})。`;
  }

  if (sceneId === 's5') {
    const ds = st.dataset || 'power';
    const b = st.base || 10;
    const logB = M.formatLogBase(b);
    const lp = ds === 'exp' ? { k: st.expK ?? 3, aBase: st.expA ?? 2 } : { k: st.powerK ?? 2, n: st.powerN ?? 2 };
    const info = M.analyzeLogDataset(ds, b, st.sx || 'lin', st.sy || 'lin', lp);
    if (ds === 'exp') {
      const mVal = Math.log(lp.aBase) / Math.log(b);
      const cVal = Math.log(lp.k) / Math.log(b);
      return l === 'en'
        ? `Exponential model y = ${M.fmtNum(lp.k)}·${M.fmtNum(lp.aBase)}^{x}: ${logB}(y) = ${M.fmtNum(mVal, { dp: 2 })}x + ${M.fmtNum(cVal, { dp: 2 })}${info.isLinearized ? ' (linearized ✓)' : ' (use semi-log)'}.`
        : `指數模型 y = ${M.fmtNum(lp.k)}·${M.fmtNum(lp.aBase)}^{x}：${logB}(y) = ${M.fmtNum(mVal, { dp: 2 })}x + ${M.fmtNum(cVal, { dp: 2 })}${info.isLinearized ? '（半對數已拉直 ✓）' : '（設半對數拉直）'}。`;
    }
    const cVal = Math.log(lp.k) / Math.log(b);
    return l === 'en'
      ? `Power model y = ${M.formatPowerTerm(lp.k, lp.n)}: ${logB}(y) = ${M.fmtNum(lp.n)}${logB}(x) + ${M.fmtNum(cVal, { dp: 2 })}${info.isLinearized ? ' (linearized ✓)' : ' (use log-log)'}.`
      : `冪次模型 y = ${M.formatPowerTerm(lp.k, lp.n)}：${logB}(y) = ${M.fmtNum(lp.n)}${logB}(x) + ${M.fmtNum(cVal, { dp: 2 })}${info.isLinearized ? '（雙對數已拉直 ✓）' : '（設雙對數拉直）'}。`;
  }

  if (sceneId === 's6') {
    const mode = st.mode || 'bisector';
    const P = { x: st.px ?? 1.2, y: st.py ?? 3.2 };
    const cfg = resolveS6CueCfg(st);
    const ev = M.evaluateLocus(mode, P, cfg);
    if (k === 'px' || k === 'py') {
      const okTxt = ev.isExcludedEndpoint
        ? (l === 'en' ? 'excluded endpoint!' : '必須剔除端點！')
        : (ev.onLocus ? (l === 'en' ? 'ON locus ✓' : '正中軌跡 ✓') : (l === 'en' ? 'off locus' : '未到軌跡'));
      const dA = Number.isFinite(ev.PA) ? M.fmtNum(ev.PA, { dp: 2 }) : '—';
      const dB = Number.isFinite(ev.PB) ? M.fmtNum(ev.PB, { dp: 2 }) : '—';
      const dLine = Number.isFinite(ev.dL) ? M.fmtNum(ev.dL, { dp: 2 }) : '—';
      if (mode === 'bisector') return l === 'en' ? `Drag P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)}): PA = ${dA}, PB = ${dB} — ${okTxt} ([[PA = PB]]).` : `移動 P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)})：PA = ${dA}、PB = ${dB} — ${okTxt}（[[PA = PB]]）。`;
      if (mode === 'circle') return l === 'en' ? `P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)}): PA = ${dA} vs r = ${M.fmtNum(cfg.r ?? st.locusR ?? 3)} — ${okTxt} (${ev.stdEq || '—'}).` : `移動 P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)})：PA = ${dA}（目標 r = ${M.fmtNum(cfg.r ?? st.locusR ?? 3)}）— ${okTxt}，${ev.stdEq || '—'}。`;
      if (mode === 'diameter') return l === 'en' ? `P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)}): ${okTxt} — ∠APB = 90°, excluding A & B (${ev.stdEq || '—'}).` : `移動 P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)})：${okTxt}（∠APB = 90°，剔除 A, B），${ev.stdEq || '—'}。`;
      if (mode === 'apollonius') return l === 'en' ? `P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)}): PA/PB = ${ev.ratio != null ? M.fmtNum(ev.ratio, { dp: 2 }) : '—'} vs k = ${M.fmtNum(cfg.k ?? st.locusRatio ?? 2)} — ${okTxt}.` : `移動 P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)})：PA/PB = ${ev.ratio != null ? M.fmtNum(ev.ratio, { dp: 2 }) : '—'}（目標 k = ${M.fmtNum(cfg.k ?? st.locusRatio ?? 2)}）— ${okTxt}。`;
      if (mode === 'parabola') return l === 'en' ? `P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)}): focus = ${dA}, directrix = ${dLine} — ${okTxt}.` : `移動 P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)})：焦距 = ${dA}、準線距 = ${dLine} — ${okTxt}。`;
      return l === 'en' ? `P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)}): ${okTxt}.` : `移動 P(${M.fmtNum(P.x)}, ${M.fmtNum(P.y)})：${okTxt}。`;
    }
    const bxVal = (cfg.B && Number.isFinite(cfg.B.x)) ? cfg.B.x : (st.locusBx ?? 6);
    const byVal = (cfg.B && Number.isFinite(cfg.B.y)) ? cfg.B.y : (st.locusBy ?? 0);
    const kVal = cfg.k ?? st.locusRatio ?? 2;
    const rVal = cfg.r ?? st.locusR ?? 3;
    const dVal = cfg.d ?? st.locusD ?? 2;
    const fyVal = (cfg.focus && Number.isFinite(cfg.focus.y)) ? cfg.focus.y : (st.locusFocusY ?? 4);
    const dirVal = cfg.dirK ?? st.locusDirK ?? 0;
    if (k === 'locusBx') return l === 'en' ? `Point B(${M.fmtNum(bxVal)}, ${M.fmtNum(byVal)}): ${mode === 'diameter' ? `diameter circle ${ev.stdEq || '—'} (excluding A & B, ∠APB = 90°)` : `locus ${ev.line ? ev.line.label : ev.stdFracEq || '—'}`}.` : `調整 B(${M.fmtNum(bxVal)}, ${M.fmtNum(byVal)})：${mode === 'diameter' ? `直徑圓 ${ev.stdEq || '—'}（∠APB = 90°，剔除 A, B）` : `更新軌跡 ${ev.line ? ev.line.label : ev.stdFracEq || '—'}`}。`;
    if (k === 'locusRatio') return ev.isPerpBisector
      ? (l === 'en' ? `k = 1: [[PA = PB]] — x² & y² cancel into perpendicular bisector [[${ev.line ? ev.line.label : '—'}]]!` : `k = 1：[[PA = PB]]，二次項對消成垂直平分線 [[${ev.line ? ev.line.label : '—'}]]！`)
      : (l === 'en' ? `Apollonius ratio k = ${M.fmtNum(kVal)}: [[PA = ${M.fmtNum(kVal)}·PB]] ⇒ [[${ev.stdFracEq || '—'}]].` : `Apollonius 比值 k = ${M.fmtNum(kVal)}：[[PA = ${M.fmtNum(kVal)}·PB]] ⇒ [[${ev.stdFracEq || '—'}]]。`);
    if (k === 'locusR') return l === 'en' ? `Radius r = ${M.fmtNum(rVal)} → circle locus ${ev.stdEq || '—'}.` : `半徑 r = ${M.fmtNum(rVal)} ⇒ 圓方程 ${ev.stdEq || '—'}。`;
    if (k === 'locusD' || k === 'locusRefK' || k === 'locusM') {
      if (mode === 'midline') return l === 'en' ? `Parallel midline (2018): slope m = ${M.fmtNum(st.locusM ?? 0.5)}, align coeffs ⇒ ${ev.line ? ev.line.label : '—'}.` : `平行線中線（2018 題型）：斜率 m = ${M.fmtNum(st.locusM ?? 0.5)}，對齊係數後 ⇒ ${ev.line ? ev.line.label : '—'}。`;
      const labels = ev.lines ? ev.lines.map((ln) => ln.label).join(' & ') : '—';
      return l === 'en' ? `Distance d = ${M.fmtNum(dVal)}, m = ${M.fmtNum(st.locusM ?? 0)}, c = ${M.fmtNum(st.locusRefK ?? 2)} → ${labels}.` : `定距 d = ${M.fmtNum(dVal)}、m = ${M.fmtNum(st.locusM ?? 0)}、c = ${M.fmtNum(st.locusRefK ?? 2)} ⇒ ${labels}。`;
    }
    if (k === 'locusC1' || k === 'locusC2') return l === 'en' ? `Parallel intercepts c₁ = ${M.fmtNum(st.locusC1 ?? 5)}, c₂ = ${M.fmtNum(st.locusC2 ?? -1)} → midline (2018, align coeffs): ${ev.line ? ev.line.label : '—'}.` : `兩平行線截距 c₁ = ${M.fmtNum(st.locusC1 ?? 5)}、c₂ = ${M.fmtNum(st.locusC2 ?? -1)} ⇒ 正中線（2018 題型，先對齊係數）：${ev.line ? ev.line.label : '—'}。`;
    if (k === 'locusAngleDeg') return l === 'en' ? `Angle between lines = ${M.fmtNum(st.locusAngleDeg ?? 90)}° → ALWAYS a pair of perpendicular angle bisectors!` : `兩相交線夾角 = ${M.fmtNum(st.locusAngleDeg ?? 90)}° ⇒ 永遠形成一對互相垂直的角平分線！`;
    return l === 'en' ? `Parabola focus y = ${M.fmtNum(fyVal)}, directrix y = ${M.fmtNum(dirVal)} → ${ev.valid && ev.vertexEq ? ev.vertexEq : 'adjust focus/directrix in Parabola mode'}.` : `拋物線焦點 y = ${M.fmtNum(fyVal)}、準線 y = ${M.fmtNum(dirVal)} ⇒ ${ev.valid && ev.vertexEq ? ev.vertexEq : '焦點不可落在準線上'}。`;
  }

  if (sceneId === 's7') {
    if (k === 'D' || k === 'E' || k === 'F') {
      const ci = M.analyzeGeneralCircle(st.D ?? -4, st.E ?? -6, st.F ?? -4, st.leadCoeff ?? 1);
      if (ci.status === 'invalid') return l === 'en' ? 'k = 0: no x² + y² term — not a circle!' : 'k = 0：不含 x² + y² 項，並非圓方程！';
      if (ci.status === 'no_real_locus') return l === 'en' ? `Adjust ${k}: no real locus (虛圓, r² = ${M.fmtNum(ci.q)} < 0).` : `調整 ${k}：虛圓（r² = ${M.fmtNum(ci.q)} < 0），沒有實數點！`;
      if (ci.status === 'point_circle') return l === 'en' ? `Adjust ${k}: point circle (點圓, r² = 0) at (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)}).` : `調整 ${k}：點圓（r² = 0），只剩 (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)})。`;
      return l === 'en' ? `Adjust ${k} = ${M.fmtNum(st[k])}: centre (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)}), r = ${M.fmtNum(ci.r, { dp: 2 })} (r² = ${M.fmtNum(ci.q)}).` : `調整 ${k} = ${M.fmtNum(st[k])}：圓心 (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)})、半徑 r = ${M.fmtNum(ci.r, { dp: 2 })}（r² = ${M.fmtNum(ci.q)}）。`;
    }
    if (k === 'xVert' || k === 'lineB' || k === 'lineM') {
      const L = st.lineKind === 'vertical' ? M.verticalLine(st.xVert ?? 5) : M.lineGeneralFromSlopeIntercept(st.lineM ?? 1, st.lineB ?? 3);
      const res = M.intersectCircleGeneralLine({ h: 0, k: 0, r: 5 }, L);
      const relZh = res.relation === 'tangent' ? '相切（Δ = 0，d = r = 5）' : res.relation === 'secant' ? '割線（Δ > 0，2 交點）' : '外離（Δ < 0，無交點）';
      const relEn = res.relation === 'tangent' ? 'tangent (Δ = 0, d = r = 5)' : res.relation === 'secant' ? 'secant (Δ > 0, 2 crossings)' : 'external (Δ < 0, no crossing)';
      return l === 'en' ? `Line d = ${M.fmtNum(res.d, { dp: 2 })} vs r = 5 → ${relEn}.` : `圓心距 d = ${M.fmtNum(res.d, { dp: 2 })}（對照 r = 5）⇒ ${relZh}。`;
    }
    if (k === 'chordAngA' || k === 'chordAngB') {
      return l === 'en' ? '2017 P2 Q27: moving chord AB on the circle — its ⊥ bisector STILL passes through centre G(3, 2)!' : '2017 P2 Q27：轉動弦端點 A、B，弦嘅垂直平分線永遠鎖定穿過圓心 G(3, 2)！';
    }
    const G = { h: 3, k: -5, r: Math.sqrt(65) };
    const U = { x: st.extUx ?? 10, y: st.extUy ?? 4 };
    const tan = M.solveExternalTangents(G, U);
    if (!tan.valid) return l === 'en' ? `2024 P1 Q17: U(${M.fmtNum(U.x)}, ${M.fmtNum(U.y)}) is inside/on the circle — drag outward!` : `2024 P1 Q17：U(${M.fmtNum(U.x)}, ${M.fmtNum(U.y)}) 位於圓內或圓上，請拉到圓外作切線！`;
    return l === 'en'
      ? `2024 P1 Q17: U(${M.fmtNum(U.x)}, ${M.fmtNum(U.y)}) → concyclic area π(GU/2)² = ${M.fmtNum(tan.circumArea, { dp: 2 })} ${tan.circumArea > 100 ? '(> 100 ✓)' : '(≤ 100)'}.`
      : `2024 P1 Q17：外點 U(${M.fmtNum(U.x)}, ${M.fmtNum(U.y)}) ⇒ 共圓面積 π(GU/2)² ≈ ${M.fmtNum(tan.circumArea, { dp: 2 })} ${tan.circumArea > 100 ? '(> 100 ✓)' : '(≤ 100)'}。`;
  }

  if (sceneId === 's8') {
    const A = { x: st.ax ?? 0, y: st.ay ?? 0 };
    const B = { x: st.bx ?? 6, y: st.by ?? 0 };
    const C = { x: st.cx ?? 0, y: st.cy ?? 8 };
    const t = M.analyzeTriangleCentres(A, B, C);
    if (!t.valid) return l === 'en' ? 'Vertices A, B, C are collinear — drag off the line to restore triangle centres!' : '三點共線（面積為 0），四心未定義！請拉開頂點。';
    if (k === 'constrStep') {
      const cAct = ['O', 'I', 'G', 'H'].includes(st.active) ? st.active : 'O';
      const step = Math.max(1, Math.min(7, Math.round(st.constrStep || 1)));
      const stepText = (S8_CONSTRUCT_STEPS[cAct] && S8_CONSTRUCT_STEPS[cAct][l] && S8_CONSTRUCT_STEPS[cAct][l][step - 1]) || `${step}/7`;
      const pt = t[cAct];
      return `${stepText} — ${cAct}(${M.fmtNum(pt.x)}, ${M.fmtNum(pt.y)})`;
    }
    const typeTxt = t.isEquilateral
      ? (l === 'en' ? 'Equilateral (O=I=G=H)' : '等邊（四心重合）')
      : t.triangleType === 'obtuse'
        ? (l === 'en' ? 'Obtuse (O & H outside!)' : '鈍角（O、H 走出形外！）')
        : t.triangleType === 'right'
          ? (l === 'en' ? 'Right 90° (O on hypotenuse)' : '直角（O 在斜邊中點）')
          : (l === 'en' ? 'Acute (all 4 inside)' : '銳角（四心全在形內）');
    return l === 'en'
      ? `Move ${k}: ${typeTxt} — O(${M.fmtNum(t.O.x)},${M.fmtNum(t.O.y)}), H(${M.fmtNum(t.H.x)},${M.fmtNum(t.H.y)}).`
      : `調整 ${k}：${typeTxt} — O(${M.fmtNum(t.O.x)},${M.fmtNum(t.O.y)})、H(${M.fmtNum(t.H.x)},${M.fmtNum(t.H.y)})。`;
  }

  return '';
}

export function resolveTimelineNarration(sceneId, st = {}, lang = 'zh', { loopFrac = 0, kineticPose = null, isScrubbing = false } = {}) {
  const l = lang === 'en' ? 'en' : 'zh';
  const f = Math.max(0, Math.min(1, Number(loopFrac) || 0));

  if (sceneId === 's0') {
    const rA = st.rateA ?? 100, bB = st.baseB ?? 400, rB = st.rateB ?? 60;
    const baseRes = M.solvePlans(rA, bB, rB, st.x ?? 0);
    const inter = baseRes.intersection;
    if (inter.classification === 'negative_algebraic_only') {
      return l === 'en'
        ? `Domain trap: lines cross at x = ${M.fmtNum(inter.x)} < 0; for practical x ≥ 0, Plan A & B never tie.`
        : `定義域陷阱：代數交點 x = ${M.fmtNum(inter.x)} < 0；現實用量 x ≥ 0 內永不打和！`;
    }
    if (isScrubbing) {
      const qx = Math.round(f * 40) / 2;
      const qRes = M.solvePlans(rA, bB, rB, qx);
      const qxStr = Number.isInteger(qx) ? String(qx) : qx.toFixed(1);
      const winner = Math.abs(qRes.diff) < 1e-6
        ? (l === 'en' ? 'exact tie!' : '剛剛好打和！')
        : (qRes.yA < qRes.yB ? (l === 'en' ? 'Plan A cheaper' : 'Plan A 較平') : (l === 'en' ? 'Plan B cheaper' : 'Plan B 較平'));
      return l === 'en'
        ? `Scrub x = ${qxStr} GB: Plan A = \$${M.fmtNum(qRes.yA, { dp: 2 })}, Plan B = \$${M.fmtNum(qRes.yB, { dp: 2 })} (${winner}).`
        : `時間軸 x = ${qxStr} GB：Plan A = \$${M.fmtNum(qRes.yA, { dp: 2 })}、Plan B = \$${M.fmtNum(qRes.yB, { dp: 2 })}（${winner}）。`;
    }
    if (inter.classification === 'valid_practical') {
      if (f < 0.34) {
        return l === 'en'
          ? `Before x = ${M.fmtNum(inter.x)} GB: Plan A has no base fee, so it starts cheaper!`
          : `打和點前（x < ${M.fmtNum(inter.x)} GB）：Plan A 冇基本月費、起點較低，暫時較便宜！`;
      }
      if (f < 0.67) {
        return l === 'en'
          ? `Break-even found! (${M.fmtNum(inter.x)} GB, \$${M.fmtNum(inter.y)}) satisfies both equations simultaneously.`
          : `搵到打和點！(${M.fmtNum(inter.x)} GB, \$${M.fmtNum(inter.y)}) 正好同時滿足兩條收費方程！`;
      }
      return l === 'en'
        ? `Past ${M.fmtNum(inter.x)} GB: Plan B's flatter slope keeps it cheaper as usage grows!`
        : `過咗 ${M.fmtNum(inter.x)} GB 後：Plan B 每 GB 斜率較緩，越用越抵！`;
    }
    return l === 'en'
      ? `Check slopes ${M.fmtNum(rA)} vs ${M.fmtNum(rB)}: ${inter.classification === 'parallel' ? 'parallel (no tie).' : 'identical plans.'}`
      : `比較斜率 ${M.fmtNum(rA)} vs ${M.fmtNum(rB)}：${inter.classification === 'parallel' ? '平行永不打和。' : '完全重合恆等價。'}`;
  }

  if (sceneId === 's1') {
    const c1 = st.c1 ?? 2, x0 = st.x0 ?? 3, m2 = st.m2 ?? -1, c2 = st.c2 ?? 4;
    const L1 = M.lineGeneralFromSlopeIntercept(1, c1);
    const L2 = st.lineKind === 'vertical' ? M.verticalLine(x0) : M.lineGeneralFromSlopeIntercept(m2, c2);
    const cls = M.classifyGeneralLines(L1, L2);
    if (f < 0.34) return l === 'en' ? `General form: L₁ ${fmtRatioPair(L1.A, L1.B, L1.C)} vs L₂ ${fmtRatioPair(L2.A, L2.B, L2.C)}.` : `一般式對照：L₁ ${fmtRatioPair(L1.A, L1.B, L1.C)}、L₂ ${fmtRatioPair(L2.A, L2.B, L2.C)}。`;
    if (f < 0.67) return l === 'en' ? 'Compare coefficient ratios A₁/A₂, B₁/B₂, and C₁/C₂ to classify solution count.' : '比較係數比率 A₁/A₂、B₁/B₂、C₁/C₂，一秒判斷解嘅數目！';
    return cls.classification === 'unique'
      ? (l === 'en' ? `Unique intersection locked at (${M.fmtNum(cls.intersection.x)}, ${M.fmtNum(cls.intersection.y)})!` : `鎖定唯一交點解 (${M.fmtNum(cls.intersection.x)}, ${M.fmtNum(cls.intersection.y)})！`)
      : cls.classification === 'parallel'
        ? (l === 'en' ? 'Parallel lines: A₁/A₂ = B₁/B₂ ≠ C₁/C₂ ⇒ 0 solutions!' : '兩線平行：A₁/A₂ = B₁/B₂ ≠ C₁/C₂ ⇒ 無解！')
        : (l === 'en' ? 'Coincident lines: A₁/A₂ = B₁/B₂ = C₁/C₂ ⇒ ∞ solutions!' : '兩線重合：A₁/A₂ = B₁/B₂ = C₁/C₂ ⇒ 無限多解！');
  }

  if (sceneId === 's2') {
    if (st.phase === 'q') return resolveLabSubtitleBaseline(sceneId, st, l);
    if (st.phase === 'mc') {
      const m = st.m ?? 40, c = st.c ?? 500;
      if (f < 0.35) return l === 'en' ? `Step 1: measure horizontal Run = 6 GB along y = ${M.fmtNum(m)}x + ${M.fmtNum(c)}.` : `步驟 1：先讀取橫距 Run = 6（y = ${M.fmtNum(m)}x + ${M.fmtNum(c)}）。`;
      if (f < 0.70) return l === 'en' ? `Step 2: vertical Rise = ${M.fmtNum(6 * m)} gives slope m = Rise / Run = ${M.fmtNum(m)}.` : `步驟 2：縱距 Rise = ${M.fmtNum(6 * m)} ⇒ 斜率 m = 縱距 ÷ 橫距 = ${M.fmtNum(m)}。`;
      return l === 'en' ? `Step 3: y-intercept c = ${M.fmtNum(c)} fixes height at x = 0.` : `步驟 3：y-截距 c = ${M.fmtNum(c)} 定出 x = 0 時嘅起點高度。`;
    }
    if (st.phase === 'twopoint') {
      const P1 = { x: st.x1 ?? 0, y: st.y1 ?? 1 }, P2 = { x: st.x2 ?? 4, y: st.y2 ?? 3 };
      const L = M.lineGeneralFromPoints(P1, P2);
      if (!L.valid) return l === 'en' ? 'P₁ and P₂ coincide — drag points apart to draw a unique line.' : 'P₁ 與 P₂ 重合，請拉開兩點以定出直線！';
      const mTxt = L.isVertical ? (l === 'en' ? 'undefined' : '未定義') : (M.formatFractionSlope(P2.y - P1.y, P2.x - P1.x) || M.fmtNum(L.slope));
      if (f < 0.35) return l === 'en' ? `Step 1: anchor P₁(${M.fmtNum(P1.x)},${M.fmtNum(P1.y)}) and P₂(${M.fmtNum(P2.x)},${M.fmtNum(P2.y)}).` : `步驟 1：標定兩點 P₁(${M.fmtNum(P1.x)},${M.fmtNum(P1.y)}) 與 P₂(${M.fmtNum(P2.x)},${M.fmtNum(P2.y)})。`;
      if (f < 0.70) return l === 'en' ? `Step 2: Rise/Run gives exact slope m = ${mTxt}.` : `步驟 2：計算 Δy / Δx 得精確斜率 m = ${mTxt}。`;
      return l === 'en' ? `Step 3: general form ${fmtRatioPair(L.A, L.B, L.C)}${st.showPerp ? ' + ⊥ line through P₁ ✓' : ''}.` : `步驟 3：化為一般式 ${fmtRatioPair(L.A, L.B, L.C)}${st.showPerp ? '（已顯示過 P₁ 垂線 ✓）' : ''}。`;
    }
    if (kineticPose && kineticPose.valid && kineticPose.phase) {
      const m1Base = st.m1 ?? 0.5;
      const targetPerp = Math.abs(m1Base) < 1e-6 ? 'undefined' : M.fmtNum(-1 / m1Base, { dp: 2 });
      if (kineticPose.phase === 'trap') {
        const trapM2 = isScrubbing ? M.fmtNum(kineticPose.m2, { dp: 2 }) : M.fmtNum(-m1Base, { dp: 2 });
        const trapProd = isScrubbing ? M.fmtNum(kineticPose.prod, { dp: 2 }) : M.fmtNum(-m1Base * m1Base, { dp: 2 });
        return l === 'en' ? `Trap alert: m₂ = −m₁ = ${trapM2} gives m₁·m₂ = ${trapProd} ≠ −1 (not 90°)!` : `陷阱重演：只變負號 m₂ = ${trapM2} ⇒ 乘積 ${trapProd} ≠ −1（唔係 90°）！`;
      }
      if (kineticPose.phase === 'lock' || kineticPose.isPerp) {
        const lockM2 = isScrubbing ? M.fmtNum(kineticPose.m2, { dp: 2 }) : targetPerp;
        return l === 'en' ? `90° perpendicular lock! m₁·m₂ = −1 (m₂ = ${lockM2}) ✓` : `90° 垂直鎖定！負倒數 m₁·m₂ = −1（m₂ = ${lockM2}）✓`;
      }
      if (isScrubbing) {
        return l === 'en' ? `Rotating L₂: m₁ = ${M.fmtNum(kineticPose.m1, { dp: 2 })}, m₂ = ${M.fmtNum(kineticPose.m2, { dp: 2 })} → watch m₁·m₂ hit −1!` : `旋轉 L₂：m₁ = ${M.fmtNum(kineticPose.m1, { dp: 2 })}、m₂ = ${M.fmtNum(kineticPose.m2, { dp: 2 })}，留意乘積逼近 −1！`;
      }
      return l === 'en'
        ? `Rotating L₂: compare m₁·m₂ — only negative reciprocal m₂ = ${targetPerp} hits 90°!`
        : `旋轉 L₂ 比較斜率乘積 m₁·m₂，留意負倒數 m₂ = ${targetPerp} 先至 90°！`;
    }
    return resolveLabSubtitleBaseline(sceneId, st, l);
  }

  if (sceneId === 's3') {
    if (st.phase === 'garden') {
      const P = st.fenceLen ?? 24, maxW = P / 2, optX = P / 4, maxA = (P * P) / 8;
      const g = M.analyzeGarden(P, st.x ?? 3);
      if (g.domainStatus === 'out_of_domain') return l === 'en' ? `Out of domain! x = ${M.fmtNum(st.x)} m ≥ ${M.fmtNum(maxW)} m makes garden length ≤ 0.` : `定義域越界！x = ${M.fmtNum(st.x)} m ≥ ${M.fmtNum(maxW)} m 時長度 ≤ 0！`;
      if (f < 0.34) return l === 'en' ? `Garden PiP: width x = ${M.fmtNum(st.x ?? 3)} m, length = ${M.fmtNum(g.length)} m, Area = ${M.fmtNum(g.area)} m².` : `實物花園連動：闊 x = ${M.fmtNum(st.x ?? 3)} m、長 ${M.fmtNum(g.length)} m，面積 ${M.fmtNum(g.area)} m²。`;
      if (f < 0.67) return l === 'en' ? `Completing the square: A = −2(x − ${M.fmtNum(optX)})² + ${M.fmtNum(maxA)} → max at (${M.fmtNum(optX)}, ${M.fmtNum(maxA)})!` : `配方法：A = −2(x − ${M.fmtNum(optX)})² + ${M.fmtNum(maxA)} ⇒ 頂點 (${M.fmtNum(optX)}, ${M.fmtNum(maxA)})！`;
      return l === 'en' ? `Practical domain: 0 < x < ${M.fmtNum(maxW)} m — dashed wings are algebraic only.` : `實際定義域 0 < x < ${M.fmtNum(maxW)} m；虛線區只屬代數延伸！`;
    }
    if (st.phase === 'vertex') {
      const a = st.a ?? 1, h = st.h ?? -1, kv = st.k ?? 0;
      if (Math.abs(a) < 1e-9) return l === 'en' ? 'a = 0 degenerate: flat line y = k, no parabola vertex!' : 'a = 0 退化警報：變成水平直線，沒有頂點！';
      if (f < 0.5) return l === 'en' ? `y = a(x − h)² + k: a = ${M.fmtNum(a)} sets opening ${a > 0 ? 'up (min)' : 'down (max)'}.` : `頂點式 y = a(x − h)² + k：a = ${M.fmtNum(a)} 決定開口${a > 0 ? '向上（極小）' : '向下（極大）'}。`;
      return l === 'en' ? `Vertex locked at (${M.fmtNum(h)}, ${M.fmtNum(kv)}) — mind the sign inside (x − h)²!` : `頂點位於 (${M.fmtNum(h)}, ${M.fmtNum(kv)})——小心括號內 (x − h)² 正負號！`;
    }
    const dA = st.deltaA ?? 1, dK = st.deltaK ?? -1, Lv = st.L ?? 2;
    if (Math.abs(dA) < 1e-9) return l === 'en' ? 'a = 0: linear equation — discriminant Δ is undefined!' : '開口 a = 0：非二次函數，沒有判別式 Δ！';
    const qRes = M.solveQuadraticHorizontal(dA, -4 * dA, 4 * dA + dK, Lv);
    if (f < 0.5) return l === 'en' ? `Solve parabola vs y = ${M.fmtNum(Lv)} → discriminant Δ = ${M.fmtNum(qRes.discriminant, { dp: 2 })}.` : `聯立拋物線與 y = ${M.fmtNum(Lv)} ⇒ 判別式 Δ = ${M.fmtNum(qRes.discriminant, { dp: 2 })}。`;
    return l === 'en'
      ? (qRes.classification === 'tangent' ? `Δ = 0: tangent right at vertex y = ${M.fmtNum(dK)}!` : qRes.classification === 'two' ? 'Δ > 0: 2 distinct real intersections.' : 'Δ < 0: no real intersections.')
      : (qRes.classification === 'tangent' ? `Δ = 0：精準相切於頂點 y = ${M.fmtNum(dK)}！` : qRes.classification === 'two' ? 'Δ > 0：共有 2 個實數交點。' : 'Δ < 0：沒有實數交點。');
  }

  if (sceneId === 's4') {
    if (st.phase === 'order') {
      const r = M.seqOrderTransforms(st.order || []);
      return l === 'en'
        ? `Order check: vertex (${M.fmtNum(r.H)}, ${M.fmtNum(r.K)}) — ${r.matchesTarget223 ? 'matches 2(x−2)² + 3 ✓!' : 'compare stretch-first vs shift-first.'}`
        : `次序追蹤：頂點 (${M.fmtNum(r.H)}, ${M.fmtNum(r.K)}) — ${r.matchesTarget223 ? '成功砌出 2(x−2)² + 3 ✓！' : '比較「先拉後升」與「先升後拉」。'}`;
    }
    const x0 = st.refX ?? 4, y0 = M.evalFunctionFamily(st.family || 'asym', x0);
    const mapped = M.transformPoint(x0, y0, st);
    if (!mapped.valid) return l === 'en' ? 'b = 0 invalid: horizontal scaling divides by b!' : 'b = 0 水平縮放無定義，請將 b 移開 0！';
    if (f < 0.34) return l === 'en' ? `Start at reference point P(${M.fmtNum(x0)}, ${M.fmtNum(y0)}) on original curve.` : `起點：原曲線上取樣點 P(${M.fmtNum(x0)}, ${M.fmtNum(y0)})。`;
    if (f < 0.67) return l === 'en' ? `Apply P′ = (h + x₀/b, a·y₀ + k) along the dashed mapping path.` : `沿虛線追蹤點映射 P′ = (h + x₀/b, a·y₀ + k)。`;
    return l === 'en' ? `Lands at image P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)}) — remember to factor b out first!` : `抵達映像點 P′(${M.fmtNum(mapped.x)}, ${M.fmtNum(mapped.y)})（記住先抽公因數 b）！`;
  }

  if (sceneId === 's5') {
    const ds = st.dataset || 'power';
    const b = st.base || 10;
    const logB = M.formatLogBase(b);
    const lp = ds === 'exp' ? { k: st.expK ?? 3, aBase: st.expA ?? 2 } : { k: st.powerK ?? 2, n: st.powerN ?? 2 };
    const info = M.analyzeLogDataset(ds, b, st.sx || 'lin', st.sy || 'lin', lp);
    const eqTxt = ds === 'exp' ? `y = ${M.fmtNum(lp.k)}·${M.fmtNum(lp.aBase)}^{x}` : `y = ${M.formatPowerTerm(lp.k, lp.n)}`;
    if (info.invalidPoints && info.invalidPoints.length > 0) {
      const bad = info.invalidPoints[0];
      return l === 'en'
        ? `Domain guard (${eqTxt}): excluded (${bad.x}, ${bad.y}) — ${logB}(0) undefined!`
        : `定義域警告（${eqTxt}）：已剔除 (${bad.x}, ${bad.y})（${logB}(0) 無意義）！`;
    }
    if (info.isLinearized) {
      return f < 0.5
        ? (l === 'en' ? `Linearized ${eqTxt} into a straight line on ${logB} axes!` : `成功拉直 ${eqTxt}：在 ${logB} 坐標軸上呈直線！`)
        : (l === 'en' ? `${eqTxt}: read slope m and invert y-intercept via ${b}^{c} to recover k = ${M.fmtNum(lp.k)}!` : `${eqTxt}：讀斜率求指數，並用 ${b}^{截距} 反解 k = ${M.fmtNum(lp.k)}！`);
    }
    return f < 0.5
      ? (l === 'en' ? `Scanning curved ${eqTxt}: choose matching ${logB} axes to straighten it.` : `掃描曲線 ${eqTxt}：切換對應 ${logB} 坐標軸即可拉直！`)
      : (ds === 'exp'
          ? (l === 'en' ? `For ${eqTxt}: keep x linear & switch y to ${logB}(y) (semi-log)!` : `指數型 ${eqTxt}：保留 x 線性、只對 y 取 ${logB}（半對數）！`)
          : (l === 'en' ? `For ${eqTxt}: switch BOTH axes to ${logB} (log-log)!` : `冪次型 ${eqTxt}：左右兩邊同取 ${logB} ⇒ 轉用雙對數軸！`));
  }

  if (sceneId === 's6') {
    const mode = st.mode || 'bisector';
    const P = { x: st.px ?? 1.2, y: st.py ?? 3.2 };
    const cfg = resolveS6CueCfg(st);
    const ev = M.evaluateLocus(mode, P, cfg);
    if (mode === 'bisector' && st.activePreset !== 's6-dse2015') {
      const eqTxt = ev.line ? ev.line.slopeLabel : 'coincident';
      if (f < 0.34) return l === 'en' ? `Fixed points A(${M.fmtNum(cfg.A.x)},${M.fmtNum(cfg.A.y)}) & B(${M.fmtNum(cfg.B.x)},${M.fmtNum(cfg.B.y)}): keep [[PA = PB]]!` : `定點 A(${M.fmtNum(cfg.A.x)},${M.fmtNum(cfg.A.y)})、B(${M.fmtNum(cfg.B.x)},${M.fmtNum(cfg.B.y)})：保持等距 [[PA = PB]]！`;
      if (f < 0.67) return l === 'en' ? `Moving P sweeps the perpendicular bisector (${eqTxt}) — 90° at midpoint!` : `動點 P 掃出垂直平分線（${eqTxt}），中點成 90° 直角！`;
      return l === 'en' ? `Perpendicular bisector locus: [[PA = PB]] ⇒ ${eqTxt}.` : `垂直平分線軌跡：[[PA = PB]] ⇒ ${eqTxt}！`;
    }
    if (mode === 'circle') {
      const r = cfg.r;
      if (f < 0.5) return l === 'en' ? `Orbiting at fixed radius r = ${M.fmtNum(r)} from A(${M.fmtNum(cfg.A.x)},${M.fmtNum(cfg.A.y)}) ⇒ ${ev.stdEq}.` : `繞定點 A(${M.fmtNum(cfg.A.x)},${M.fmtNum(cfg.A.y)}) 保持定距 r = ${M.fmtNum(r)} ⇒ ${ev.stdEq}。`;
      return l === 'en' ? `Circle locus complete: every point obeys PA = ${M.fmtNum(r)} ⇒ ${ev.stdEq}.` : `圓軌跡完成：所有點均滿足 PA = ${M.fmtNum(r)} ⇒ ${ev.stdEq}！`;
    }
    if (mode === 'diameter') {
      return f < 0.5
        ? (l === 'en' ? `Semicircle sweep: ∠APB = 90° traces circle ${ev.stdEq} (excluding A & B)!` : `半圓角掃描：∠APB = 90° 形成直徑圓 ${ev.stdEq}（必須剔除端點 A, B）！`)
        : (l === 'en' ? `Trap check: endpoints A & B give no triangle, so exclude them from ${ev.stdEq}!` : `陷阱提示：P 疊落 A 或 B 無 ∠APB，答題必寫「剔除 A 及 B」（${ev.stdEq}）！`);
    }
    if (mode === 'midline') {
      return l === 'en'
        ? `Parallel midline (2018 P2 Q25): align x, y coeffs of L₁∥L₂ before averaging ⇒ ${ev.line ? ev.line.label : '—'}.`
        : `平行線中線（2018 題型）：先對齊 L₁, L₂ 係數再取常數平均 ⇒ 唯一中線 ${ev.line ? ev.line.label : '—'}！`;
    }
    if (mode === 'parabola') {
      return l === 'en'
        ? `Parabola locus: focus dist = directrix dist |y − ${M.fmtNum(cfg.dirK)}| ⇒ ${ev.valid ? ev.vertexEq : '—'}.`
        : `拋物線軌跡：焦點距 PA = 準線距 |y − ${M.fmtNum(cfg.dirK)}| ⇒ ${ev.valid ? ev.vertexEq : '—'}！`;
    }
    if (mode === 'parallel') {
      const labels = ev.lines ? ev.lines.map((ln) => ln.label).join(' & ') : '';
      return l === 'en'
        ? `Parallel pair: distance d = ${M.fmtNum(cfg.d)} on BOTH sides ⇒ ${labels}.`
        : `一對平行線軌跡：距定線定距 d = ${M.fmtNum(cfg.d)} ⇒ ${labels}！`;
    }
    if (mode === 'angle') {
      return l === 'en'
        ? 'Angle bisectors: equidistant from two intersecting lines ⇒ ALWAYS a perpendicular pair!'
        : '雙角平分線軌跡：與兩相交線等距，永遠形成一對互相垂直的角平分線！';
    }
    if (mode === 'apollonius') {
      if (ev.isPerpBisector) return l === 'en' ? `Apollonius (k = 1): [[PA = PB]] collapses into perp. bisector [[${ev.line ? ev.line.label : '—'}]]!` : `Apollonius（k = 1）：[[PA = PB]] 二次項對消成垂直平分線 [[${ev.line ? ev.line.label : '—'}]]！`;
      return l === 'en' ? `Apollonius circle (k = ${M.fmtNum(cfg.k)}): [[PA = ${M.fmtNum(cfg.k)}·PB]] ⇒ [[${ev.stdFracEq || '—'}]].` : `Apollonius 圓（k = ${M.fmtNum(cfg.k)}）：[[PA = ${M.fmtNum(cfg.k)}·PB]] ⇒ [[${ev.stdFracEq || '—'}]]！`;
    }
    return resolveLabSubtitleBaseline(sceneId, st, l);
  }

  if (sceneId === 's7') {
    if (st.phase === 'cross') {
      if (st.crossKind === 'tangent2024') {
        const U = (isScrubbing && kineticPose && kineticPose.valid && kineticPose.U) ? kineticPose.U : { x: st.extUx ?? 10, y: st.extUy ?? 4 };
        const G = { h: 3, k: -5, r: Math.sqrt(65) };
        const tan = (isScrubbing && kineticPose && kineticPose.valid && kineticPose.tan) ? kineticPose.tan : M.solveExternalTangents(G, U);
        if (!tan.valid) return resolveLabSubtitleBaseline(sceneId, st, l);
        return l === 'en'
          ? `2024 P1 Q17: ∠GVU = ∠GWU = 90° ⇒ concyclic on diameter GU, Area = π(GU/2)² = ${M.fmtNum(tan.circumArea, { dp: 2 })}.`
          : `2024 P1 Q17：∠GVU = ∠GWU = 90° ⇒ 四點共圓以 GU 為直徑，面積 π(GU/2)² ≈ ${M.fmtNum(tan.circumArea, { dp: 2 })}！`;
      }
      return l === 'en'
        ? '2017 P2 Q27 [39%]: rotating chord AB — its perpendicular bisector ALWAYS meets centre G(3, 2)!'
        : '2017 P2 Q27 [39%]：弦 AB 轉到任何位置，垂直平分線永遠穿過圓心 G(3, 2)！';
    }
    if ((st.phase || 'general') === 'general') {
      return resolveLabSubtitleBaseline(sceneId, st, l);
    }
    if (kineticPose && kineticPose.res) {
      const rObj = kineticPose.res;
      if (kineticPose.atTangent || rObj.relation === 'tangent') {
        return l === 'en' ? 'Tangent dwell! Δ = 0 and distance d = r = 5 (radius ⊥ tangent ✓)!' : '相切定格！Δ = 0 且圓心距 d = r = 5，半徑 ⊥ 切線 ✓！';
      }
      if (rObj.relation === 'secant') {
        return isScrubbing
          ? (l === 'en' ? `Secant sweep: d = ${M.fmtNum(rObj.d, { dp: 2 })} < 5 (Δ > 0, 2 real crossings).` : `割線階段：d = ${M.fmtNum(rObj.d, { dp: 2 })} < 5（Δ > 0，穿過圓 2 點）。`)
          : (l === 'en' ? 'Secant sweep: distance d < 5 (Δ > 0, line cuts circle at 2 real points).' : '割線階段：圓心距 d < 5（Δ > 0，直線穿過圓 2 點）。');
      }
      return isScrubbing
        ? (l === 'en' ? `External sweep: d = ${M.fmtNum(rObj.d, { dp: 2 })} > 5 (Δ < 0, no real crossing).` : `外離階段：d = ${M.fmtNum(rObj.d, { dp: 2 })} > 5（Δ < 0，無實數交點）。`)
        : (l === 'en' ? 'External sweep: distance d > 5 (Δ < 0, no real intersections).' : '外離階段：圓心距 d > 5（Δ < 0，直線與圓無實數交點）。');
    }
    return resolveLabSubtitleBaseline(sceneId, st, l);
  }

  if (sceneId === 's8') {
    if (st.show2019Bisector) return resolveLabSubtitleBaseline(sceneId, st, l);
    if (st.phase === 'construct') {
      const cAct = ['O', 'I', 'G', 'H'].includes(st.active) ? st.active : 'O';
      const step = Math.max(1, Math.min(7, Math.round(st.constrStep || 1)));
      const stepText = (S8_CONSTRUCT_STEPS[cAct] && S8_CONSTRUCT_STEPS[cAct][l] && S8_CONSTRUCT_STEPS[cAct][l][step - 1]) || `${step}/7`;
      return l === 'en' ? `Construction (${cAct} · ${step}/7): ${stepText}` : `作圖步驟（${cAct} · ${step}/7）：${stepText}`;
    }
    const tObj = (kineticPose && kineticPose.t) ? kineticPose.t : M.analyzeTriangleCentres({ x: st.ax ?? 0, y: st.ay ?? 0 }, { x: st.bx ?? 6, y: st.by ?? 0 }, { x: st.cx ?? 0, y: st.cy ?? 8 });
    if (tObj && tObj.valid) {
      if (tObj.isEquilateral) return l === 'en' ? 'Equilateral △: all 4 centres merge (O = I = G = H); Euler line undefined!' : '等邊 △：四心重合 (O = I = G = H)，歐拉線不唯一定義！';
      if (tObj.triangleType === 'obtuse') {
        return l === 'en'
          ? 'Obtuse △: BOTH Circumcentre O & Orthocentre H step OUTSIDE while I & G stay inside!'
          : '鈍角 △：外心 O 同垂心 H 一齊走出形外！內心 I 與重心 G 恆在形內。';
      }
      if (tObj.triangleType === 'right') return l === 'en' ? 'Right 90° △: O hits hypotenuse midpoint; H sits at the right-angle vertex!' : '直角 90° △：外心 O 在斜邊中點，垂心 H 喺直角頂點！';
      return l === 'en' ? `Acute △: O, I, G, H all stay inside — Euler line OG : GH = 1 : 2!` : `銳角 △：四心全在形內，歐拉線滿足 OG : GH = 1 : 2！`;
    }
    return resolveLabSubtitleBaseline(sceneId, st, l);
  }

  if (sceneId === 's9') {
    const r = ROUTES[(st.selected || 1) - 1] || ROUTES[0];
    const stepIdx = Math.min(r.nodes.length - 1, Math.floor(f * r.nodes.length));
    const namesZh = ['收費', '聯立', '直線', '二次', '變換', '對數', '軌跡', '圓', '四心'];
    const namesEn = ['Plans', 'Simult.', 'Lines', 'Quad', 'Transf.', 'Log', 'Locus', 'Circle', 'Centres'];
    const curNode = r.nodes[stepIdx];
    const curName = l === 'en' ? (namesEn[curNode] || '') : (namesZh[curNode] || '');
    return l === 'en'
      ? `Route ${r.id} (${stepIdx + 1}/${r.nodes.length}): ${curName} — ${r.descEn}`
      : `${r.id} 路線（第 ${stepIdx + 1}/${r.nodes.length} 站）：${curName} — ${r.descZh}`;
  }

  return resolveLabSubtitleBaseline(sceneId, st, l);
}

function resolveLabSubtitleBaseline(sceneId, st = {}, lang = 'zh') {
  const l = lang === 'en' ? 'en' : 'zh';
  const cue = resolveTutorCue(sceneId, st, l, null);
  if (sceneId === 's7') {
    if (st.phase === 'cross') {
      if (st.crossKind === 'tangent2024') {
        const G = { h: 3, k: -5, r: Math.sqrt(65) };
        const U = { x: st.extUx ?? 10, y: st.extUy ?? 4 };
        const tan = M.solveExternalTangents(G, U);
        if (!tan.valid) {
          return l === 'en'
            ? `2024 P1 Q17: point U(${M.fmtNum(U.x)}, ${M.fmtNum(U.y)}) lies inside/on the circle — drag U outside to form tangents!`
            : `2024 P1 Q17：外點 U(${M.fmtNum(U.x)}, ${M.fmtNum(U.y)}) 位於圓內或圓上，請拉到圓外作切線！`;
        }
        return l === 'en'
          ? `2024 P1 Q17: ∠GVU = ∠GWU = 90° ⇒ U, V, W, G concyclic on diameter GU ⇒ Area = π(GU/2)² = ${M.fmtNum(tan.circumArea, { dp: 2 })}.`
          : `2024 P1 Q17：∠GVU = ∠GWU = 90° ⇒ U, V, W, G 共圓且直徑為 GU ⇒ 外接圓面積 π(GU/2)² ≈ ${M.fmtNum(tan.circumArea, { dp: 2 })}！`;
      }
      return l === 'en'
        ? '2017 P2 Q27 [39%]: perpendicular bisector of ANY chord AB ALWAYS passes through circle centre G(3, 2)!'
        : '2017 P2 Q27 [39%]：圓上任意弦 AB 嘅垂直平分線（與 A, B 等距軌跡）永遠穿過圓心 G(3, 2)！';
    }
    if ((st.phase || 'general') === 'general') {
      const ci = M.analyzeGeneralCircle(st.D ?? -4, st.E ?? -6, st.F ?? -4, st.leadCoeff ?? 1);
      if (ci.status === 'invalid') {
        return l === 'en'
          ? 'k = 0: no x² + y² term — degenerates into a straight line, not a circle!'
          : 'k = 0：不含 x² + y² 項，方程退化為一次直線而非圓！';
      }
      if (ci.status === 'no_real_locus') {
        return l === 'en'
          ? `No real locus (r² = ${M.fmtNum(ci.q)} < 0): no real points satisfy this equation.`
          : `虛圓（r² = ${M.fmtNum(ci.q)} < 0）：實數坐標平面上沒有任何點滿足此方程。`;
      }
      if (ci.status === 'point_circle') {
        return l === 'en'
          ? `Point circle (r² = 0): collapses to a single real point (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)}).`
          : `點圓（r² = 0）：半徑縮為 0，只剩唯一實點 (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)})。`;
      }
      if ((st.leadCoeff ?? 1) !== 1) {
        return l === 'en'
          ? `Divide by leading coeff ${M.fmtNum(st.leadCoeff)} first ⇒ centre (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)}), radius r ≈ ${M.fmtNum(ci.r, { dp: 2 })}!`
          : `先全式除以首項係數 ${M.fmtNum(st.leadCoeff)} ⇒ 圓心 (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)})、半徑 r ≈ ${M.fmtNum(ci.r, { dp: 2 })}！`;
      }
      return l === 'en'
        ? `Real circle: centre (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)}), radius r = ${M.fmtNum(ci.r, { dp: 2 })} (r² = ${M.fmtNum(ci.q)} > 0).`
        : `實圓：圓心 (${M.fmtNum(ci.h)}, ${M.fmtNum(ci.k)})、半徑 r = ${M.fmtNum(ci.r, { dp: 2 })}（r² = ${M.fmtNum(ci.q)} > 0）。`;
    }
    const L = st.lineKind === 'vertical'
      ? M.verticalLine(st.xVert ?? 5)
      : M.lineGeneralFromSlopeIntercept(st.lineM ?? 1, st.lineB ?? 3);
    const res = M.intersectCircleGeneralLine({ h: 0, k: 0, r: 5 }, L);
    if (res.relation === 'tangent') {
      const pt = (res.points && res.points[0]) || res.foot || { x: 0, y: 0 };
      return l === 'en'
        ? `Tangent (Δ = 0, d = r = 5) at (${M.fmtNum(pt.x, { dp: 2 })}, ${M.fmtNum(pt.y, { dp: 2 })}) — radius ⊥ tangent!`
        : `相切（Δ = 0 且 d = r = 5）：唯一切點 (${M.fmtNum(pt.x, { dp: 2 })}, ${M.fmtNum(pt.y, { dp: 2 })})，半徑 ⊥ 切線！`;
    }
    if (res.relation === 'secant') {
      return l === 'en'
        ? `Secant (Δ > 0, d = ${M.fmtNum(res.d, { dp: 2 })} < 5): line cuts the circle at 2 real points.`
        : `割線（Δ > 0 且 d = ${M.fmtNum(res.d, { dp: 2 })} < 5）：直線穿過圓，形成 2 個實數交點。`;
    }
    return l === 'en'
      ? `External (Δ < 0, d = ${M.fmtNum(res.d, { dp: 2 })} > 5): no real intersections.`
      : `外離（Δ < 0 且 d = ${M.fmtNum(res.d, { dp: 2 })} > 5）：直線與圓沒有實數交點。`;
  }

  if (sceneId === 's6') {
    const mode = st.mode || 'bisector';
    const P = { x: st.px ?? 1.2, y: st.py ?? 3.2 };
    const cfg = resolveS6CueCfg(st);
    const ev = M.evaluateLocus(mode, P, cfg);
    if (mode === 'circle') {
      const r = cfg.r;
      const ax = cfg.A.x, ay = cfg.A.y;
      return l === 'en'
        ? `Circle locus: fixed distance PA = ${M.fmtNum(r)} from A(${M.fmtNum(ax)},${M.fmtNum(ay)}) ⇒ circle ${ev.stdEq}.`
        : `圓軌跡：動點 P 與定點 A(${M.fmtNum(ax)},${M.fmtNum(ay)}) 保持定距 r = ${M.fmtNum(r)} ⇒ 圓方程 ${ev.stdEq}。`;
    }
    if (mode === 'diameter') {
      return l === 'en'
        ? `Diameter circle locus: ∠APB = 90° ⇒ circle ${ev.stdEq} EXCLUDING endpoints A & B!`
        : `直徑圓軌跡：∠APB = 90° ⇒ 以 AB 為直徑之圓 ${ev.stdEq}（必須剔除端點 A 及 B）！`;
    }
    if (mode === 'midline') {
      return l === 'en'
        ? `Parallel midline (2018 P2 Q25): align x, y coeffs of L₁∥L₂ before averaging ⇒ ${ev.line ? ev.line.label : '—'}.`
        : `平行線中線（2018 題型）：先對齊 L₁, L₂ 係數再取常數平均 ⇒ 唯一中線 ${ev.line ? ev.line.label : '—'}！`;
    }
    if (mode === 'parabola') {
      const dirTxt = ev.valid
        ? (ev.opens === 'up' ? (l === 'en' ? 'opens up' : '開口向上') : (l === 'en' ? 'opens down' : '開口向下'))
        : '—';
      return l === 'en'
        ? `Parabola locus (${dirTxt}): focus A(${M.fmtNum(cfg.focus.x)},${M.fmtNum(cfg.focus.y)}) = dist to directrix y = ${M.fmtNum(cfg.dirK)} ⇒ ${ev.valid ? ev.vertexEq : '—'}.`
        : `拋物線軌跡（${dirTxt}）：到焦點 A(${M.fmtNum(cfg.focus.x)},${M.fmtNum(cfg.focus.y)}) 等於到準線 y = ${M.fmtNum(cfg.dirK)} 距離 ⇒ ${ev.valid ? ev.vertexEq : '—'}。`;
    }
    if (mode === 'angle') {
      return l === 'en'
        ? 'Angle bisector locus: equidistant from two intersecting lines ⇒ ALWAYS a pair of perpendicular bisectors!'
        : '雙角平分線軌跡：與兩相交線等距，永遠形成一對互相垂直的角平分線！';
    }
    if (mode === 'parallel') {
      const labels = ev.lines ? ev.lines.map((ln) => ln.label).join(' & ') : '';
      const d = cfg.d;
      const m = st.locusM ?? 0;
      const refK = st.locusRefK ?? 2;
      const refTxt = M.formatSlopeIntercept(m, refK);
      return l === 'en'
        ? `Parallel lines locus: fixed distance d = ${M.fmtNum(d)} from ${refTxt} ⇒ ${labels}.`
        : `平行線軌跡：與定線 ${refTxt} 保持定距 d = ${M.fmtNum(d)} ⇒ 兩條平行線 ${labels}。`;
    }
    if (mode === 'apollonius') {
      const kVal = cfg.k ?? 2;
      if (ev.isPerpBisector) {
        const eqTxt = ev.line ? ev.line.label : '—';
        return l === 'en'
          ? `Apollonius (k = 1): [[PA = PB]] — x² & y² cancel, collapsing cleanly into perp. bisector [[${eqTxt}]].`
          : `Apollonius（k = 1）：[[PA = PB]]，二次項剛好對消，退化成垂直平分線 [[${eqTxt}]]！`;
      }
      return l === 'en'
        ? `Apollonius circle (k = ${M.fmtNum(kVal)}): [[PA = ${M.fmtNum(kVal)}·PB]] ⇒ [[${ev.stdFracEq || '—'}]].`
        : `Apollonius 圓（k = ${M.fmtNum(kVal)}）：[[PA = ${M.fmtNum(kVal)}·PB]] ⇒ [[${ev.stdFracEq || '—'}]]。`;
    }
    if (st.activePreset === 's6-dse2015') {
      const eqTxt = ev.line ? ev.line.label : 'x − 5y + 11 = 0';
      return l === 'en'
        ? `2015 P2 Q24: [[PA = PB]] for A(${M.fmtNum(cfg.A.x)},${M.fmtNum(cfg.A.y)}) & B(${M.fmtNum(cfg.B.x)},${M.fmtNum(cfg.B.y)}) ⇒ perp. bisector [[${eqTxt}]].`
        : `2015 P2 Q24：[[PA = PB]]（A(${M.fmtNum(cfg.A.x)},${M.fmtNum(cfg.A.y)})、B(${M.fmtNum(cfg.B.x)},${M.fmtNum(cfg.B.y)})）⇒ 垂直平分線 [[${eqTxt}]]！`;
    }
    const eqTxt = ev.line ? ev.line.slopeLabel : 'coincident';
    return l === 'en'
      ? `Perpendicular bisector locus: [[PA = PB]] for A(${M.fmtNum(cfg.A.x)},${M.fmtNum(cfg.A.y)}) & B(${M.fmtNum(cfg.B.x)},${M.fmtNum(cfg.B.y)}) ⇒ ${eqTxt}.`
      : `垂直平分線軌跡：動點 P 與 A(${M.fmtNum(cfg.A.x)},${M.fmtNum(cfg.A.y)})、B(${M.fmtNum(cfg.B.x)},${M.fmtNum(cfg.B.y)}) 等距（[[PA = PB]]）⇒ ${eqTxt}。`;
  }

  if (sceneId === 's8' && st.show2019Bisector) {
    const A = { x: st.ax ?? 0, y: st.ay ?? 0 };
    const B = { x: st.bx ?? 14, y: st.by ?? 0 };
    const C = { x: st.cx ?? 9, y: st.cy ?? 12 };
    const t = M.analyzeTriangleCentres(A, B, C);
    if (t.valid) {
      const exact2019 = Math.abs(A.x) < 0.01 && Math.abs(A.y) < 0.01 && Math.abs(B.x - 14) < 0.01 && Math.abs(B.y) < 0.01 && Math.abs(C.x - 9) < 0.01 && Math.abs(C.y - 12) < 0.01;
      const eqStr = exact2019 ? '8x − y − 60 = 0' : M.formatLinearGeneral(t.I.y - C.y, C.x - t.I.x, t.I.x * C.y - C.x * t.I.y);
      return l === 'en'
        ? `2019 P1 Q17: pr = 2a ⇒ r = ${M.fmtNum(t.r)}, I(${M.fmtNum(t.I.x)}, ${M.fmtNum(t.I.y)}) ⇒ bisector locus ${eqStr}.`
        : `2019 P1 Q17：用 pr = 2a 計出 r = ${M.fmtNum(t.r)}、I(${M.fmtNum(t.I.x)}, ${M.fmtNum(t.I.y)}) ⇒ 角平分線 ${eqStr}！`;
    }
  }

  const title = (cue.title && (cue.title[l] || cue.title.zh)) || '';
  const hint0 = (cue.hints && cue.hints[0] && (cue.hints[0][l] || cue.hints[0].zh)) || '';
  if (title && hint0) return l === 'en' ? `${title} — ${hint0}` : `${title}：${hint0}`;
  return title || hint0;
}

export function resolveLabSubtitle(sceneId, st = {}, lang = 'zh', opts = {}) {
  const l = lang === 'en' ? 'en' : 'zh';
  if (opts && opts.teacherMode) {
    const cue = resolveTutorCue(sceneId, st, l, null);
    return (cue.teacherQuestion && (cue.teacherQuestion[l] || cue.teacherQuestion.zh)) || '';
  }
  if (opts && opts.activeSlider && opts.activeSlider.key) {
    const sNarr = resolveSliderNarration(sceneId, opts.activeSlider.key, st, l);
    if (sNarr) return sNarr;
  }
  if (opts && typeof opts.loopFrac === 'number' && Number.isFinite(opts.loopFrac)) {
    return resolveTimelineNarration(sceneId, st, l, {
      loopFrac: opts.loopFrac,
      kineticPose: opts.kineticPose || null,
      isScrubbing: Boolean(opts.isScrubbing),
    });
  }
  return resolveLabSubtitleBaseline(sceneId, st, l);
}



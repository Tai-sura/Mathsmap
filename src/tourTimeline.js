/**
 * Zero-DOM Single Source of Truth for Continuous Audio-Visual Synced Tour (V4.5).
 *
 * Every timestamp matches `libmpg123`-measured inter-sentence pauses in the real
 * 20 tour MP3 tracks (`audio/tour_zh/00-s0.mp3`..`09-s9.mp3` and `audio/tour_en/...`)
 * with `durationSec` aligned identically to `audio/manifest.json`.
 *
 * Strictly zero wait/interrupt beats — playback runs seamlessly end-to-end across
 * all 10 stations (and wraps cleanly) unless the user manually pauses or exits tour.
 */

export const TOUR_TIMELINES = {
  s0: {
    zh: {
      durationSec: 16.224,
      cues: [
        {
          tStart: 0.0,
          tEnd: 3.8,
          subtitle: '你有冇諗過：兩張電話月費單，可以畫成兩條直線？',
          set: { pA: 1, pB: 1, rateA: 100, baseB: 400, rateB: 60, x: 2, showX: 0, hideIntersection: false, mood: 'think' },
        },
        {
          tStart: 3.8,
          tEnd: 9.36,
          subtitle: '計劃 A：[[$100/GB]]（無月費）；計劃 B：[[$400 月費 + $60/GB]]。',
          set: { x: 6, showX: 0 },
          tween: true,
        },
        {
          tStart: 9.36,
          tEnd: 13.6,
          subtitle: '試下拖動用量 x：去到 [[10 GB]]，兩個計劃同時收 [[$1000]]！',
          set: { x: 10, showX: 1 },
          tween: true,
        },
        {
          tStart: 13.6,
          tEnd: 16.224,
          subtitle: '呢個交叉點 [[(10 GB, $1000)]]，就係聯立方程嘅解（實際用量 [[x ≥ 0]]）！',
          set: { x: 10, showX: 1, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
    en: {
      durationSec: 20.328,
      cues: [
        {
          tStart: 0.0,
          tEnd: 3.33,
          subtitle: 'Two phone tariff plans naturally form two straight lines.',
          set: { pA: 1, pB: 1, rateA: 100, baseB: 400, rateB: 60, x: 2, showX: 0, hideIntersection: false, mood: 'think' },
        },
        {
          tStart: 3.33,
          tEnd: 10.31,
          subtitle: 'Plan A: [[$100x]] (no base fee); Plan B: [[$400 + $60x]].',
          set: { x: 6, showX: 0 },
          tween: true,
        },
        {
          tStart: 10.31,
          tEnd: 15.03,
          subtitle: 'Drag usage x to [[10 GB]] — both plans meet at [[$1000]]!',
          set: { x: 10, showX: 1 },
          tween: true,
        },
        {
          tStart: 15.03,
          tEnd: 20.328,
          subtitle: 'Intersection [[(10 GB, $1000)]] is the simultaneous solution (domain [[x ≥ 0]]).',
          set: { x: 10, showX: 1, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
  },
  s1: {
    zh: {
      durationSec: 17.256,
      cues: [
        {
          tStart: 0.0,
          tEnd: 2.73,
          subtitle: '兩條直線擺埋一齊，只會有三種結局。',
          set: { lineKind: 'slope', c1: 2, m2: -1, c2: 4, mood: 'think' },
        },
        {
          tStart: 2.73,
          tEnd: 5.05,
          subtitle: '斜率唔同，就會[[相交得一點]]（1 個唯一解）。',
          set: { lineKind: 'slope', c1: 2, m2: -0.5, c2: 5 },
          tween: true,
        },
        {
          tStart: 5.05,
          tEnd: 8.57,
          subtitle: '斜率相同但截距唔同，就永遠[[平行無解]]（0 個解）。',
          set: { lineKind: 'slope', c1: 2, m2: 1, c2: -2 },
          tutorStage: 'hop',
        },
        {
          tStart: 8.57,
          tEnd: 11.0,
          subtitle: '完全重疊，就有[[無限多個解]]（重合）。',
          set: { lineKind: 'slope', c1: 2, m2: 1, c2: 2 },
          tutorStage: 'hop',
        },
        {
          tStart: 11.0,
          tEnd: 17.256,
          subtitle: '用一般式 [[Ax + By + C = 0]]，連垂直線 [[x = k]] 都計到！',
          set: { lineKind: 'vertical', c1: 2, x0: 3, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
    en: {
      durationSec: 25.344,
      cues: [
        {
          tStart: 0.0,
          tEnd: 4.05,
          subtitle: 'Two straight lines in a plane lead to three geometric outcomes.',
          set: { lineKind: 'slope', c1: 2, m2: -1, c2: 4, mood: 'think' },
        },
        {
          tStart: 4.05,
          tEnd: 7.55,
          subtitle: 'Different slopes intersect at [[one unique solution]].',
          set: { lineKind: 'slope', c1: 2, m2: -0.5, c2: 5 },
          tween: true,
        },
        {
          tStart: 7.55,
          tEnd: 12.32,
          subtitle: 'Equal slopes with distinct intercepts stay [[parallel (0 solutions)]].',
          set: { lineKind: 'slope', c1: 2, m2: 1, c2: -2 },
          tutorStage: 'hop',
        },
        {
          tStart: 12.32,
          tEnd: 15.85,
          subtitle: 'Identical lines [[coincide (∞ solutions)]].',
          set: { lineKind: 'slope', c1: 2, m2: 1, c2: 2 },
          tutorStage: 'hop',
        },
        {
          tStart: 15.85,
          tEnd: 25.344,
          subtitle: 'General form [[Ax + By + C = 0]] even handles vertical lines like [[x = 3]] cleanly!',
          set: { lineKind: 'vertical', c1: 2, x0: 3, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
  },
  s2: {
    zh: {
      durationSec: 15.504,
      cues: [
        {
          tStart: 0.0,
          tEnd: 5.52,
          subtitle: '想睇清直線斜度，可以切換[[兩點式]]，直接拖動點 P₁ 同 P₂。',
          set: { phase: 'twopoint', x1: -2, y1: 1, x2: 4, y2: 4, showPerp: false, kineticDemo: false, mood: 'think' },
        },
        {
          tStart: 5.52,
          tEnd: 11.03,
          subtitle: '圖上即時顯示 [[Rise / Run]] 垂直差與水平差三角形，用分數讀出斜率 m！',
          set: { phase: 'twopoint', x1: -2, y1: 0, x2: 4, y2: 3, showPerp: true, kineticDemo: false },
          tween: true,
          tutorStage: 'hop',
        },
        {
          tStart: 11.03,
          tEnd: 15.504,
          subtitle: '要兩條線成 90°，斜率乘積必須滿足 [[m₁ × m₂ = −1]]！',
          set: { phase: 'perp', hvPair: false, m1: 0.5, m2: -2, kineticDemo: false, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
    en: {
      durationSec: 20.448,
      cues: [
        {
          tStart: 0.0,
          tEnd: 4.23,
          subtitle: 'Switch to [[two-point mode]] and drag P₁ and P₂ directly on the blackboard.',
          set: { phase: 'twopoint', x1: -2, y1: 1, x2: 4, y2: 4, showPerp: false, kineticDemo: false, mood: 'think' },
        },
        {
          tStart: 4.23,
          tEnd: 9.02,
          subtitle: 'Watch the [[Rise / Run]] triangle update live as an exact fraction slope.',
          set: { phase: 'twopoint', x1: -2, y1: 0, x2: 4, y2: 3, showPerp: true, kineticDemo: false },
          tween: true,
          tutorStage: 'hop',
        },
        {
          tStart: 9.02,
          tEnd: 16.29,
          subtitle: 'For two oblique lines to meet at 90°, [[m₁ × m₂ = −1]]!',
          set: { phase: 'perp', hvPair: false, m1: 0.5, m2: -2, kineticDemo: false },
          tutorStage: 'eureka',
        },
        {
          tStart: 16.29,
          tEnd: 20.448,
          subtitle: 'General form handles [[horizontal ⊥ vertical]] pairs effortlessly.',
          set: { phase: 'perp', hvPair: true, kineticDemo: false, mood: 'happy' },
          tutorStage: 'hop',
        },
      ],
    },
  },
  s3: {
    zh: {
      durationSec: 17.784,
      cues: [
        {
          tStart: 0.0,
          tEnd: 4.09,
          subtitle: '我哋靠牆圍長方形花園，總圍欄長 [[24 m]]。',
          set: { phase: 'garden', fenceLen: 24, x: 3, showEq: 1, mood: 'think' },
        },
        {
          tStart: 4.09,
          tEnd: 7.07,
          subtitle: '左邊實物花園[[畫中畫]]，同右邊面積拋物線完全同步！',
          set: { phase: 'garden', x: 5, showEq: 1 },
          tween: true,
          tutorStage: 'hop',
        },
        {
          tStart: 7.07,
          tEnd: 11.4,
          subtitle: '拖動闊度 x：配方法顯示頂點 [[(6, 72)]] 就係最大面積（0 < x < 12）。',
          set: { phase: 'garden', x: 6, showEq: 1 },
          tween: true,
          tutorStage: 'eureka',
        },
        {
          tStart: 11.4,
          tEnd: 17.784,
          subtitle: '再調整水平線 y = L，睇判別式 [[Δ = 0]] 剛好相切！',
          set: { phase: 'delta', deltaA: 1, deltaK: -1, L: -1, mood: 'happy' },
          tutorStage: 'hop',
        },
      ],
    },
    en: {
      durationSec: 22.248,
      cues: [
        {
          tStart: 0.0,
          tEnd: 4.31,
          subtitle: 'Fence a rectangular garden against a wall using [[24 metres]] in total.',
          set: { phase: 'garden', fenceLen: 24, x: 3, showEq: 1, mood: 'think' },
        },
        {
          tStart: 4.31,
          tEnd: 10.16,
          subtitle: 'Drag width x — the [[garden PiP]] on the left stays locked with the area parabola.',
          set: { phase: 'garden', x: 5, showEq: 1 },
          tween: true,
          tutorStage: 'hop',
        },
        {
          tStart: 10.16,
          tEnd: 15.5,
          subtitle: 'Completing the square reveals vertex [[(6, 72)]] inside domain [[0 < x < 12]].',
          set: { phase: 'garden', x: 6, showEq: 1 },
          tween: true,
          tutorStage: 'eureka',
        },
        {
          tStart: 15.5,
          tEnd: 22.248,
          subtitle: 'Horizontal line tangency occurs precisely when discriminant [[Δ = 0]]!',
          set: { phase: 'delta', deltaA: 1, deltaK: -1, L: -1, mood: 'happy' },
          tutorStage: 'hop',
        },
      ],
    },
  },
  s4: {
    zh: {
      durationSec: 15.984,
      cues: [
        {
          tStart: 0.0,
          tEnd: 3.67,
          subtitle: '單睇對稱拋物線，好易撈亂水平定垂直縮放。',
          set: { phase: 'build', family: 'quad', a: 1, b: 1, h: 0, k: 0, refX: 2, mood: 'think' },
        },
        {
          tStart: 3.67,
          tEnd: 7.59,
          subtitle: '切換去[[非對稱曲線]]，跟住綠色點 [[P′]] 移動！',
          set: { phase: 'build', family: 'asym', a: 1, b: 1, h: 0, k: 0, refX: 2 },
          tutorStage: 'hop',
        },
        {
          tStart: 7.59,
          tEnd: 12.25,
          subtitle: '原點 P 經變換後：垂直坐標乘參數 [[a]]，再加平移 [[k]]。',
          set: { a: 2, k: 1.5 },
          tween: true,
          tutorStage: 'hop',
        },
        {
          tStart: 12.25,
          tEnd: 15.984,
          subtitle: '水平坐標就係除以參數 [[b]]，再加平移 [[h]]：P′(h + x₀/b, a·y₀ + k)！',
          set: { b: 2, h: 2, mood: 'happy' },
          tween: true,
          tutorStage: 'eureka',
        },
      ],
    },
    en: {
      durationSec: 22.176,
      cues: [
        {
          tStart: 0.0,
          tEnd: 3.75,
          subtitle: 'Symmetric parabolas often hide whether a stretch is vertical or horizontal.',
          set: { phase: 'build', family: 'quad', a: 1, b: 1, h: 0, k: 0, refX: 2, mood: 'think' },
        },
        {
          tStart: 3.75,
          tEnd: 9.77,
          subtitle: 'Pick an [[asymmetric curve]] and drag P to trace [[P′]] directly.',
          set: { phase: 'build', family: 'asym', a: 1, b: 1, h: 0, k: 0, refX: 2 },
          tutorStage: 'hop',
        },
        {
          tStart: 9.77,
          tEnd: 13.08,
          subtitle: 'Vertical values scale by [[a]] then shift by [[k]]...',
          set: { a: 2, k: 1.5 },
          tween: true,
          tutorStage: 'hop',
        },
        {
          tStart: 13.08,
          tEnd: 16.93,
          subtitle: '...while horizontal values scale by [[1/b]] and shift by [[h]].',
          set: { b: 2, h: 2 },
          tween: true,
        },
        {
          tStart: 16.93,
          tEnd: 22.176,
          subtitle: 'Always [[factor b out first]] — scaling and shifting do not commute!',
          set: { a: 2, b: 2, h: 2, k: 1.5, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
  },
  s5: {
    zh: {
      durationSec: 16.176,
      cues: [
        {
          tStart: 0.0,
          tEnd: 2.03,
          subtitle: '點解要將坐標軸轉做對數？',
          set: { dataset: 'power', sx: 'lin', sy: 'lin', base: 10, powerK: 2, powerN: 2, mood: 'think' },
        },
        {
          tStart: 2.03,
          tEnd: 7.39,
          subtitle: '面對冪函數 y = 2x^{2}，[[雙對數圖]]立刻拉直，斜率就係指數 [[2]]！',
          set: { dataset: 'power', sx: 'log', sy: 'log', base: 10 },
          tutorStage: 'hop',
        },
        {
          tStart: 7.39,
          tEnd: 13.88,
          subtitle: '切換指數函數 y = 3·2^{x}，只需將 y 軸轉對數（[[半對數]]）。',
          set: { dataset: 'exp', sx: 'lin', sy: 'log', base: 10, expK: 3, expA: 2 },
          tutorStage: 'hop',
        },
        {
          tStart: 13.88,
          tEnd: 16.176,
          subtitle: '換底數 [[log_{10} 定 log_{2}]]，斜率都完全唔變！',
          set: { dataset: 'exp', sx: 'lin', sy: 'log', base: 2, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
    en: {
      durationSec: 22.584,
      cues: [
        {
          tStart: 0.0,
          tEnd: 4.11,
          subtitle: 'Taking logarithms straightens curved data into lines for easy reading.',
          set: { dataset: 'power', sx: 'lin', sy: 'lin', base: 10, powerK: 2, powerN: 2, mood: 'think' },
        },
        {
          tStart: 4.11,
          tEnd: 10.52,
          subtitle: 'Power law y = 2x^{2} straightens on [[log-log axes]] with slope [[2]]...',
          set: { dataset: 'power', sx: 'log', sy: 'log', base: 10 },
          tutorStage: 'hop',
        },
        {
          tStart: 10.52,
          tEnd: 13.87,
          subtitle: '...unchanged whether you pick [[base 10 or base 2]].',
          set: { dataset: 'power', sx: 'log', sy: 'log', base: 2 },
          tutorStage: 'hop',
        },
        {
          tStart: 13.87,
          tEnd: 22.584,
          subtitle: 'Exponential y = 3·2^{x} needs [[semi-log]] (log y vs linear x) because x = 0 cannot enter log x.',
          set: { dataset: 'exp', sx: 'lin', sy: 'log', base: 10, expK: 3, expA: 2, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
  },
  s6: {
    zh: {
      durationSec: 14.688,
      cues: [
        {
          tStart: 0.0,
          tEnd: 4.45,
          subtitle: '而家點 P 可以喺平面自由拖動，留意右邊即時距離讀數。',
          set: { mode: 'bisector', kineticDemo: true, showFullLocus: false, trail: [], mood: 'think' },
        },
        {
          tStart: 4.45,
          tEnd: 10.18,
          subtitle: '只要 [[PA = PB]]（到 A, B 等距），行過嘅軌跡就會連成[[垂直平分線]]！',
          set: { mode: 'bisector', kineticDemo: true, showFullLocus: true, trail: [] },
          tutorStage: 'eureka',
        },
        {
          tStart: 10.18,
          tEnd: 12.76,
          subtitle: '切換不同條件模式（如固定距離圓、雙角平分線）...',
          set: { mode: 'circle', kineticDemo: true, showFullLocus: true, trail: [] },
          tutorStage: 'hop',
        },
        {
          tStart: 12.76,
          tEnd: 14.688,
          subtitle: '...睇清條件一變，成條軌跡點樣跟住變！',
          set: { mode: 'angle', kineticDemo: true, showFullLocus: true, trail: [], mood: 'happy' },
          tutorStage: 'hop',
        },
      ],
    },
    en: {
      durationSec: 21.288,
      cues: [
        {
          tStart: 0.0,
          tEnd: 5.18,
          subtitle: 'Drag point P freely across the plane to feel what a geometric locus really means.',
          set: { mode: 'bisector', kineticDemo: true, showFullLocus: false, trail: [], mood: 'think' },
        },
        {
          tStart: 5.18,
          tEnd: 11.81,
          subtitle: 'Keeping [[PA = PB]] traces the [[perpendicular bisector]] of AB.',
          set: { mode: 'bisector', kineticDemo: true, showFullLocus: true, trail: [] },
          tutorStage: 'eureka',
        },
        {
          tStart: 11.81,
          tEnd: 16.75,
          subtitle: 'Equal distance to two crossing lines gives [[TWO perpendicular angle bisectors]]...',
          set: { mode: 'angle', kineticDemo: true, showFullLocus: true, trail: [] },
          tutorStage: 'hop',
        },
        {
          tStart: 16.75,
          tEnd: 21.288,
          subtitle: '...and a fixed distance from a line gives [[TWO parallel lines]] on both sides!',
          set: { mode: 'parallel', kineticDemo: true, showFullLocus: true, trail: [], mood: 'happy' },
          tutorStage: 'hop',
        },
      ],
    },
  },
  s7: {
    zh: {
      durationSec: 17.88,
      cues: [
        {
          tStart: 0.0,
          tEnd: 5.24,
          subtitle: '圓一般式配方唔一定出到圓：半徑平方 [[r² > 0]] 先係實圓。',
          set: { phase: 'general', leadCoeff: 1, D: -6, E: -8, F: 0, kineticDemo: false, mood: 'think' },
        },
        {
          tStart: 5.24,
          tEnd: 6.91,
          subtitle: '[[r² = 0]] 縮成一點（點圓）。',
          set: { phase: 'general', leadCoeff: 1, D: -6, E: -8, F: 25, kineticDemo: false },
          tutorStage: 'hop',
        },
        {
          tStart: 6.91,
          tEnd: 8.65,
          subtitle: '[[r² < 0]] 就無實數點（虛圓）。',
          set: { phase: 'general', leadCoeff: 1, D: -6, E: -8, F: 29, kineticDemo: false },
          tutorStage: 'hop',
        },
        {
          tStart: 8.65,
          tEnd: 12.78,
          subtitle: '切換直線與圓模式，拖出垂直切線 [[x = 5]]...',
          set: { phase: 'line', lineKind: 'vertical', xVert: 5, kineticDemo: false },
          tutorStage: 'hop',
        },
        {
          tStart: 12.78,
          tEnd: 17.88,
          subtitle: '...切點直角符號亮起，同時滿足 [[Δ = 0]] 同埋 [[d = r]]！',
          set: { phase: 'line', lineKind: 'vertical', xVert: 5, kineticDemo: false, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
    en: {
      durationSec: 24.096,
      cues: [
        {
          tStart: 0.0,
          tEnd: 5.17,
          subtitle: 'Completing the square: [[r² > 0]] gives a real circle...',
          set: { phase: 'general', leadCoeff: 1, D: -6, E: -8, F: 0, kineticDemo: false, mood: 'think' },
        },
        {
          tStart: 5.17,
          tEnd: 7.31,
          subtitle: '...[[r² = 0]] collapses to a single point (point circle)...',
          set: { phase: 'general', leadCoeff: 1, D: -6, E: -8, F: 25, kineticDemo: false },
          tutorStage: 'hop',
        },
        {
          tStart: 7.31,
          tEnd: 9.43,
          subtitle: '...and [[r² < 0]] gives an empty real locus.',
          set: { phase: 'general', leadCoeff: 1, D: -6, E: -8, F: 29, kineticDemo: false },
          tutorStage: 'hop',
        },
        {
          tStart: 9.43,
          tEnd: 17.63,
          subtitle: 'Always divide leading coefficient first: [[2x² + 2y²]] ÷ 2 before finding the centre!',
          set: { phase: 'general', leadCoeff: 2, D: -8, E: 12, F: -10, kineticDemo: false },
          tutorStage: 'hop',
        },
        {
          tStart: 17.63,
          tEnd: 24.096,
          subtitle: 'In tangency, [[d = r]] precisely when [[Δ = 0]], locking a right angle at the touch point!',
          set: { phase: 'line', lineKind: 'vertical', xVert: 5, kineticDemo: false, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
  },
  s8: {
    zh: {
      durationSec: 19.344,
      cues: [
        {
          tStart: 0.0,
          tEnd: 4.06,
          subtitle: '來到核心幾何匯合站，一次睇清三角形四心。',
          set: { phase: 'free', ax: 0, ay: 0, bx: 7, by: 0, cx: 3, cy: 6.5, showAll: 1, euler: 1, show2019Bisector: false, kineticDemo: false, mood: 'think' },
        },
        {
          tStart: 4.06,
          tEnd: 8.51,
          subtitle: '外心 [[O]]、內心 [[I]]、重心 [[G]]、垂心 [[H]]。',
          set: { phase: 'free', ax: 0, ay: 0, bx: 7, by: 0, cx: 3, cy: 6.5, showAll: 1, euler: 1, kineticDemo: false },
          tutorStage: 'hop',
        },
        {
          tStart: 8.51,
          tEnd: 12.99,
          subtitle: '切換[[作圖步驟模式]]，分清垂直平分線、角平分線、中線同高線！',
          set: { phase: 'construct', active: 'O', constrStep: 5, stepLocked: true, ax: 0, ay: 0, bx: 7, by: 0, cx: 3, cy: 6.5, kineticDemo: false },
          tutorStage: 'hop',
        },
        {
          tStart: 12.99,
          tEnd: 19.344,
          subtitle: '拉動頂點變做鈍角：親眼見外心 [[O]] 同垂心 [[H]] 雙雙走出形外！',
          set: { phase: 'free', ax: 0, ay: 0, bx: 4, by: 0, cx: -3, cy: 4, showAll: 1, euler: 1, kineticDemo: false, mood: 'happy' },
          tween: true,
          tutorStage: 'eureka',
        },
      ],
    },
    en: {
      durationSec: 24.84,
      cues: [
        {
          tStart: 0.0,
          tEnd: 5.88,
          subtitle: 'Explore the four centres: Circumcentre [[O]] from perpendicular bisectors...',
          set: { phase: 'construct', active: 'O', constrStep: 5, stepLocked: true, ax: 0, ay: 0, bx: 7, by: 0, cx: 3, cy: 6.5, show2019Bisector: false, kineticDemo: false, mood: 'think' },
        },
        {
          tStart: 5.88,
          tEnd: 12.68,
          subtitle: '...Incentre [[I]] (angle bisectors), Centroid [[G]] (medians), and Orthocentre [[H]] (altitudes).',
          set: { phase: 'free', ax: 0, ay: 0, bx: 7, by: 0, cx: 3, cy: 6.5, showAll: 1, euler: 1, kineticDemo: false },
          tutorStage: 'hop',
        },
        {
          tStart: 12.68,
          tEnd: 20.65,
          subtitle: 'Pull a vertex obtuse: BOTH [[O]] and [[H]] fly outside, while [[I]] and [[G]] stay inside!',
          set: { phase: 'free', ax: 0, ay: 0, bx: 4, by: 0, cx: -3, cy: 4, showAll: 1, euler: 1, kineticDemo: false },
          tween: true,
          tutorStage: 'eureka',
        },
        {
          tStart: 20.65,
          tEnd: 24.84,
          subtitle: 'In an equilateral triangle, all four centres collapse onto one point ([[O = I = G = H]]).',
          set: { phase: 'free', ax: 0, ay: 0, bx: 6, by: 0, cx: 3, cy: 5.196, showAll: 1, euler: 1, kineticDemo: false, mood: 'happy' },
          tutorStage: 'hop',
        },
      ],
    },
  },
  s9: {
    zh: {
      durationSec: 16.8,
      cues: [
        {
          tStart: 0.0,
          tEnd: 4.52,
          subtitle: '由一粒點出發，連起八個核心課題，砌成[[知識星圖]]！',
          set: { selected: 1, mapFilter: 'all', mood: 'think' },
        },
        {
          tStart: 4.52,
          tEnd: 9.97,
          subtitle: '下面[[溫習路線]]正正對應公開試最常見嘅跨課題長題。',
          set: { selected: 2 },
          tutorStage: 'hop',
        },
        {
          tStart: 9.97,
          tEnd: 13.45,
          subtitle: '撳任何星圖節點，可以即時返轉頭重溫各站。',
          set: { selected: 3 },
          tutorStage: 'hop',
        },
        {
          tStart: 13.45,
          tEnd: 16.8,
          subtitle: '亦可以打開右上角「[[DSE 小測]]」，實戰公開試題目！',
          set: { selected: 5, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
    en: {
      durationSec: 23.136,
      cues: [
        {
          tStart: 0.0,
          tEnd: 11.04,
          subtitle: 'From one moving point, simultaneous equations, quadratics, transformations, logs, locus, circles, and centres connect into one map.',
          set: { selected: 1, mapFilter: 'all', mood: 'think' },
        },
        {
          tStart: 11.04,
          tEnd: 16.32,
          subtitle: 'Pick [[study routes]] below to trace frequent cross-topic exam pairings...',
          set: { selected: 2 },
          tutorStage: 'hop',
        },
        {
          tStart: 16.32,
          tEnd: 18.68,
          subtitle: '...click any star node to jump back...',
          set: { selected: 3 },
          tutorStage: 'hop',
        },
        {
          tStart: 18.68,
          tEnd: 23.136,
          subtitle: '...or open the [[DSE Quiz]] with full marking points!',
          set: { selected: 5, mood: 'happy' },
          tutorStage: 'eureka',
        },
      ],
    },
  },
};

export function getTourTimeline(sceneId, lang = 'zh') {
  const entry = TOUR_TIMELINES[sceneId] || TOUR_TIMELINES.s0;
  return lang === 'en' ? entry.en : entry.zh;
}

export function getTourCueAtTime(sceneId, lang = 'zh', timeSec = 0) {
  const tl = getTourTimeline(sceneId, lang);
  const totalDur = Math.max(0.1, Number(tl.durationSec) || 1);
  const t = Math.max(0, Math.min(totalDur, Number(timeSec) || 0));
  const cues = tl.cues || [];
  let idx = 0;
  for (let i = 0; i < cues.length; i++) {
    if (t >= cues[i].tStart) idx = i;
    else break;
  }
  const cue = cues[idx] || cues[0];
  const span = Math.max(0.01, (cue.tEnd ?? totalDur) - (cue.tStart ?? 0));
  const localFrac = Math.max(0, Math.min(1, (t - (cue.tStart ?? 0)) / span));
  return {
    index: idx,
    cue,
    localFrac,
    totalDur,
    globalFrac: Math.max(0, Math.min(1, t / totalDur)),
  };
}

export function getTourCueWeights(sceneId, lang = 'zh') {
  const tl = getTourTimeline(sceneId, lang);
  return (tl.cues || []).map((c) => Math.max(0.2, (c.tEnd ?? 0) - (c.tStart ?? 0)));
}

export function getTourCueStartFrac(sceneId, lang = 'zh', cueIdx = 0) {
  const tl = getTourTimeline(sceneId, lang);
  const totalDur = Math.max(0.1, Number(tl.durationSec) || 1);
  const cues = tl.cues || [];
  if (!cues.length) return 0;
  const idx = Math.max(0, Math.min(cues.length - 1, cueIdx));
  return Math.max(0, Math.min(1, (cues[idx].tStart ?? 0) / totalDur));
}

export function getTourCueEndFrac(sceneId, lang = 'zh', cueIdx = 0) {
  const tl = getTourTimeline(sceneId, lang);
  const totalDur = Math.max(0.1, Number(tl.durationSec) || 1);
  const cues = tl.cues || [];
  if (!cues.length) return 1;
  const idx = Math.max(0, Math.min(cues.length - 1, cueIdx));
  return Math.max(0, Math.min(1, (cues[idx].tEnd ?? totalDur) / totalDur));
}

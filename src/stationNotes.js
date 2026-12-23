/**
 * Uni+ Bilingual Station Derivation Notes, Exam Traps, Long Questions & Schematic SVG Figures
 * Zero-DOM pure data/template module. No private worksheet filenames or external links.
 */

export const QUESTION_FIGURE_IDS = [
  't4-2017-p2-q27',
  't3-2012-p1-q14',
  't4-2016-p1-q10',
  't4-2025-p1-q13',
  't5-2019-p1-q17',
  't6-parabola-classic',
];

export function renderQuestionFigure(figureId, lang = 'zh') {
  const en = lang === 'en';
  const caption = en
    ? 'Schematic diagram (self-drawn, not to scale)'
    : '示意圖（自繪，非按比例）';

  if (figureId === 't4-2017-p2-q27') {
    const aria = en
      ? '2017 P2 Q27 diagram: perpendicular bisector of chord AB passes through circle centre G(3, 2)'
      : '2017 P2 Q27 示意圖：圓的弦 AB 垂直平分線穿過圓心 G(3, 2)';
    const note = en
      ? 'Chord AB → perp. bisector passes through G'
      : '弦 AB 之垂直平分線必穿過圓心 G';
    return {
      caption,
      svg: `<svg viewBox="0 0 360 280" role="img" aria-label="${aria}">
        <defs><clipPath id="fig-chord"><rect x="30" y="24" width="300" height="232" rx="10"/></clipPath></defs>
        <g clip-path="url(#fig-chord)">
          <circle cx="180" cy="144" r="106" fill="rgba(255,213,138,.05)" stroke="#9cc9ff" stroke-width="2.2"/>
          <line x1="248" y1="62" x2="155" y2="246" stroke="#f6e7cc" stroke-width="2.2"/>
          <line x1="74" y1="91" x2="286" y2="197" stroke="#ffd58a" stroke-width="2.6" stroke-dasharray="6 4"/>
          <path d="M202 144 l11 5.5 l-5.5 11" fill="none" stroke="#ffd58a" stroke-width="1.8"/>
          <circle cx="180" cy="144" r="4.8" fill="#8ce2b0"/>
          <circle cx="202" cy="155" r="3.4" fill="#fff1d6"/>
          <circle cx="248" cy="62" r="4.5" fill="#9cc9ff"/>
          <circle cx="155" cy="246" r="4.5" fill="#9cc9ff"/>
        </g>
        <text x="172" y="136" fill="#8ce2b0" font-size="12" font-weight="700" text-anchor="end">G(3, 2)</text>
        <text x="256" y="56" fill="#fff1d6" font-size="12" font-weight="700">A</text>
        <text x="139" y="261" fill="#fff1d6" font-size="12" font-weight="700">B</text>
        <text x="210" y="172" fill="#dfcfb4" font-size="11">M</text>
        <text x="252" y="220" fill="#ffd58a" font-size="12" font-weight="700" text-anchor="middle">x + 2y + k = 0</text>
        <text x="180" y="16" fill="#b9a88c" font-size="11" text-anchor="middle">${note}</text>
      </svg>`,
    };
  }

  if (figureId === 't3-2012-p1-q14') {
    const aria = en
      ? '2012 P1 Q14 diagram: parallel lines L and ell, midline Gamma passing through centre Q(6, 0) of circle C'
      : '2012 P1 Q14 示意圖：平行線 L、ℓ、中線 Γ 與圓 C 圓心 Q(6, 0)';
    const note = en ? 'Schematic (not to scale)' : '示意圖（非按比例）';
    return {
      caption,
      svg: `<svg viewBox="0 0 380 250" role="img" aria-label="${aria}">
        <defs><clipPath id="fig-par"><rect x="24" y="20" width="332" height="210" rx="8"/></clipPath></defs>
        <line x1="24" y1="136" x2="356" y2="136" stroke="rgba(255,220,165,.35)" stroke-width="1.2"/>
        <line x1="100" y1="234" x2="100" y2="20" stroke="rgba(255,220,165,.35)" stroke-width="1.2"/>
        <text x="356" y="129" fill="#b9a88c" font-size="12" font-style="italic" text-anchor="end">x</text>
        <text x="108" y="30" fill="#b9a88c" font-size="12" font-style="italic">y</text>
        <text x="92" y="150" fill="#b9a88c" font-size="11" text-anchor="end">O</text>
        <g clip-path="url(#fig-par)">
          <line x1="20" y1="184" x2="358" y2="62" stroke="#f6e7cc" stroke-width="2" opacity=".82"/>
          <line x1="20" y1="230" x2="358" y2="108" stroke="#f6e7cc" stroke-width="2" opacity=".82"/>
          <line x1="20" y1="207" x2="358" y2="85" stroke="#8ce2b0" stroke-width="2.8"/>
          <circle cx="220" cy="136" r="38" fill="rgba(156,201,255,.08)" stroke="#9cc9ff" stroke-width="2.2"/>
          <circle cx="220" cy="136" r="4.5" fill="#9cc9ff"/>
        </g>
        <text x="326" y="66" fill="#fff1d6" font-size="12" font-weight="700">L</text>
        <text x="326" y="96" fill="#8ce2b0" font-size="12" font-weight="700">Γ</text>
        <text x="326" y="128" fill="#fff1d6" font-size="12" font-weight="700">ℓ</text>
        <text x="228" y="128" fill="#9cc9ff" font-size="12" font-weight="700">Q(6, 0)</text>
        <text x="228" y="164" fill="#9cc9ff" font-size="11">C</text>
        <text x="36" y="34" fill="#b9a88c" font-size="11">${note}</text>
      </svg>`,
    };
  }

  if (figureId === 't4-2016-p1-q10') {
    const aria = en
      ? '2016 P1 Q10 diagram: locus Gamma cuts axes at H(6,0) and K(0,-8); circle C on diameter HK passes through O'
      : '2016 P1 Q10 示意圖：Γ 與坐標軸交於 H(6,0)、K(0,-8)，圓 C 以 HK 為直徑並過原點 O';
    const note = en
      ? '∠HOK = 90° ⇒ HK is diameter of C'
      : '∠HOK = 90° ⇒ HK 是圓 C 之直徑';
    return {
      caption,
      svg: `<svg viewBox="0 0 360 264" role="img" aria-label="${aria}">
        <defs><clipPath id="fig-ohk"><rect x="24" y="14" width="312" height="236" rx="8"/></clipPath></defs>
        <g clip-path="url(#fig-ohk)">
          <circle cx="170" cy="130" r="102" fill="rgba(156,201,255,.06)" stroke="#9cc9ff" stroke-width="2.2"/>
          <line x1="232" y1="48" x2="108" y2="212" stroke="#ffd58a" stroke-width="2.8"/>
          <path d="M108 60 L120 60 L120 48" fill="none" stroke="#8ce2b0" stroke-width="1.6"/>
          <circle cx="170" cy="130" r="4" fill="#9cc9ff"/>
          <circle cx="108" cy="48" r="4.5" fill="#fff1d6"/>
          <circle cx="232" cy="48" r="4.5" fill="#fff1d6"/>
          <circle cx="108" cy="212" r="4.5" fill="#fff1d6"/>
        </g>
        <line x1="40" y1="48" x2="334" y2="48" stroke="rgba(255,220,165,.35)" stroke-width="1.2"/>
        <line x1="108" y1="248" x2="108" y2="20" stroke="rgba(255,220,165,.35)" stroke-width="1.2"/>
        <text x="336" y="42" fill="#b9a88c" font-size="12" font-style="italic" text-anchor="end">x</text>
        <text x="116" y="30" fill="#b9a88c" font-size="12" font-style="italic">y</text>
        <text x="90" y="64" fill="#fff1d6" font-size="12" font-weight="700">O</text>
        <text x="240" y="42" fill="#fff1d6" font-size="12" font-weight="700">H(6, 0)</text>
        <text x="118" y="226" fill="#fff1d6" font-size="12" font-weight="700">K(0, −8)</text>
        <text x="178" y="124" fill="#9cc9ff" font-size="12" font-weight="700">C</text>
        <text x="206" y="156" fill="#ffd58a" font-size="12" font-weight="700">Γ: 4x − 3y − 24 = 0</text>
        <text x="180" y="256" fill="#b9a88c" font-size="11" text-anchor="middle">${note}</text>
      </svg>`,
    };
  }

  if (figureId === 't4-2025-p1-q13') {
    const aria = en
      ? '2025 P1 Q13 diagram: right triangle OMN, midpoint Q(18,12), perpendicular bisector Gamma cutting x-axis at R(10,0)'
      : '2025 P1 Q13 示意圖：直角三角形 OMN、斜邊中點 Q(18,12)、垂平線 Γ 及 R(10,0)';
    const note = en
      ? 'Γ is perp. bisector of MN ⇒ Q is midpoint'
      : 'Γ 是 MN 垂平線 ⇒ Q 為 MN 中點';
    return {
      caption,
      svg: `<svg viewBox="0 0 380 256" role="img" aria-label="${aria}">
        <defs><clipPath id="fig-onqr"><rect x="26" y="18" width="328" height="222" rx="8"/></clipPath></defs>
        <line x1="56" y1="204" x2="352" y2="204" stroke="rgba(255,220,165,.35)" stroke-width="1.2"/>
        <line x1="74" y1="238" x2="74" y2="26" stroke="rgba(255,220,165,.35)" stroke-width="1.2"/>
        <text x="352" y="197" fill="#b9a88c" font-size="12" font-style="italic" text-anchor="end">x</text>
        <text x="82" y="34" fill="#b9a88c" font-size="12" font-style="italic">y</text>
        <g clip-path="url(#fig-onqr)">
          <polygon points="74,204 266,204 74,76" fill="rgba(140,226,176,.07)" stroke="#f6e7cc" stroke-width="2" stroke-linejoin="round"/>
          <line x1="127" y1="204" x2="240" y2="34" stroke="#8ce2b0" stroke-width="2.6"/>
        </g>
        <circle cx="74" cy="204" r="4.5" fill="#fff1d6"/>
        <circle cx="266" cy="204" r="4.5" fill="#fff1d6"/>
        <circle cx="74" cy="76" r="4.5" fill="#fff1d6"/>
        <circle cx="170" cy="140" r="5" fill="#8ce2b0" stroke="#fff" stroke-width="1.4"/>
        <circle cx="127" cy="204" r="4.5" fill="#8ce2b0" stroke="#fff" stroke-width="1.4"/>
        <text x="60" y="222" fill="#fff1d6" font-size="12" font-weight="700">O</text>
        <text x="262" y="224" fill="#fff1d6" font-size="12" font-weight="700">M(36, 0)</text>
        <text x="82" y="70" fill="#fff1d6" font-size="12" font-weight="700">N(0, 24)</text>
        <text x="179" y="136" fill="#8ce2b0" font-size="12" font-weight="700">Q(18, 12)</text>
        <text x="112" y="224" fill="#8ce2b0" font-size="12" font-weight="700">R(10, 0)</text>
        <text x="224" y="152" fill="#dfcfb4" font-size="12" font-weight="700">L</text>
        <text x="224" y="74" fill="#8ce2b0" font-size="12.5" font-weight="700">Γ</text>
        <text x="38" y="34" fill="#b9a88c" font-size="11">${note}</text>
      </svg>`,
    };
  }

  if (figureId === 't5-2019-p1-q17') {
    const aria = en
      ? '2019 P1 Q17 diagram: triangle OHK, incentre I(8,4) with inradius r=4, and angle bisector Gamma'
      : '2019 P1 Q17 示意圖：三角形 OHK、內心 I(8,4)、內切圓半徑 r=4 及角平分線 Γ';
    const note = en
      ? 'Γ bisects ∠OHK (passes through H & incentre I)'
      : 'Γ 是 ∠OHK 角平分線（穿過 H 及內心 I）';
    return {
      caption,
      svg: `<svg viewBox="0 0 380 258" role="img" aria-label="${aria}">
        <defs><clipPath id="fig-ohk17"><rect x="14" y="12" width="352" height="234" rx="8"/></clipPath></defs>
        <g clip-path="url(#fig-ohk17)">
          <polygon points="69,218 300,218 217,24" fill="rgba(244,114,182,.06)" stroke="#f6e7cc" stroke-width="2" stroke-linejoin="round"/>
          <line x1="217" y1="24" x2="192" y2="218" stroke="#ff9c86" stroke-width="2.6"/>
          <line x1="201" y1="154" x2="148.4" y2="113.9" stroke="#ffd58a" stroke-width="1.8" stroke-dasharray="5 4"/>
          <path d="M153.9 106.7 L161.1 112.2 L155.6 119.4" fill="none" stroke="#ffd58a" stroke-width="1.6"/>
          <line x1="201" y1="154" x2="201" y2="218" stroke="#ffd58a" stroke-width="1.8" stroke-dasharray="5 4"/>
          <path d="M201 208 L211 208 L211 218" fill="none" stroke="#ffd58a" stroke-width="1.6"/>
        </g>
        <circle cx="69" cy="218" r="4.5" fill="#fff1d6"/>
        <circle cx="300" cy="218" r="4.5" fill="#fff1d6"/>
        <circle cx="217" cy="24" r="4.5" fill="#fff1d6"/>
        <circle cx="201" cy="154" r="5" fill="#ff9c86" stroke="#fff" stroke-width="1.4"/>
        <circle cx="192" cy="218" r="3" fill="#ff9c86"/>
        <text x="54" y="236" fill="#fff1d6" font-size="12" font-weight="700">O(0, 0)</text>
        <text x="292" y="236" fill="#fff1d6" font-size="12" font-weight="700">K(14, 0)</text>
        <text x="206" y="18" fill="#fff1d6" font-size="12" font-weight="700">H(9, 12)</text>
        <text x="210" y="152" fill="#ff9c86" font-size="12" font-weight="700">I(8, 4)</text>
        <text x="212" y="190" fill="#ffd58a" font-size="11">r = 4</text>
        <text x="160" y="146" fill="#ffd58a" font-size="11">r = 4</text>
        <text x="34" y="34" fill="#ff9c86" font-size="12.5" font-weight="700">Γ: 8x − y − 60 = 0</text>
        <text x="34" y="52" fill="#b9a88c" font-size="11">${note}</text>
      </svg>`,
    };
  }

  // t6-parabola-classic
  const aria = en
    ? 'Parabola example diagram: focus A(8,3), directrix y=-1, B(0,9), C(0,-1), and perpendicular distance 8 from C to AB'
    : '拋物線範例示意圖：焦點 A(8,3)、準線 y=-1、B(0,9)、C(0,-1) 及 C 到 AB 的垂直距離 8';
  return {
    caption,
    svg: `<svg viewBox="0 0 380 244" role="img" aria-label="${aria}">
      <defs><clipPath id="fig-parab"><rect x="34" y="18" width="336" height="212" rx="8"/></clipPath></defs>
      <line x1="36" y1="194" x2="366" y2="194" stroke="rgba(255,220,165,.35)" stroke-width="1.2"/>
      <line x1="72" y1="228" x2="72" y2="24" stroke="rgba(255,220,165,.35)" stroke-width="1.2"/>
      <text x="364" y="188" fill="#b9a88c" font-size="12" font-style="italic" text-anchor="end">x</text>
      <text x="80" y="32" fill="#b9a88c" font-size="12" font-style="italic">y</text>
      <text x="64" y="207" fill="#b9a88c" font-size="11" text-anchor="end">O</text>
      <g clip-path="url(#fig-parab)">
        <path d="M72 42 Q208 312 344 42" fill="none" stroke="#e0a34a" stroke-width="3" stroke-linecap="round"/>
        <line x1="38" y1="211" x2="368" y2="211" stroke="#9cc9ff" stroke-width="2"/>
        <line x1="72" y1="42" x2="208" y2="144" stroke="#f6e7cc" stroke-width="2"/>
        <line x1="72" y1="211" x2="153.6" y2="103.2" stroke="#ffd58a" stroke-width="1.8" stroke-dasharray="5 4"/>
      </g>
      <path d="M153.6 103.2 l10.5 -1.6 l-3.8 9.8" fill="none" stroke="#ffd58a" stroke-width="1.6"/>
      <line x1="268" y1="152" x2="208" y2="144" stroke="#ffd58a" stroke-width="1.5" stroke-dasharray="4 4"/>
      <line x1="268" y1="152" x2="268" y2="211" stroke="#9cc9ff" stroke-width="1.5" stroke-dasharray="4 4"/>
      <circle cx="208" cy="144" r="5" fill="#ffd58a" stroke="#080c17" stroke-width="1.4"/>
      <circle cx="208" cy="177" r="3" fill="#f6e7cc"/>
      <circle cx="72" cy="42" r="4.5" fill="#fff1d6"/>
      <circle cx="72" cy="211" r="4.5" fill="#9cc9ff"/>
      <circle cx="268" cy="152" r="4.5" fill="#e0a34a" stroke="#fff" stroke-width="1.4"/>
      <text x="80" y="38" fill="#fff1d6" font-size="12" font-weight="700">B(0, 9)</text>
      <text x="216" y="136" fill="#ffd58a" font-size="12" font-weight="700">A(8, 3)</text>
      <text x="80" y="224" fill="#9cc9ff" font-size="12" font-weight="700">C(0, −1)</text>
      <text x="216" y="191" fill="#dfcfb4" font-size="11">V(8, 1)</text>
      <text x="281" y="159" fill="#e0a34a" font-size="12" font-weight="700">P</text>
      <text x="304" y="205" fill="#9cc9ff" font-size="12" font-weight="700">L: y = −1</text>
      <text x="108" y="162" fill="#ffd58a" font-size="12" font-weight="700">8</text>
    </svg>`,
  };
}

export const LONG_QUESTIONS = [
  {
    id: 'lq1_2012_p1_q14',
    label: { zh: '2012 HKDSE Paper 1 Q14', en: '2012 HKDSE Paper 1 Q14' },
    marks: 9,
    level: 'NF',
    stationIdx: 6,
    presetId: 's6-midline',
    figureId: 't3-2012-p1-q14',
    verifiedKind: 'dse',
    stem: {
      zh: '兩條平行線 L 及 ℓ 的 y 截距分別為 −1 及 −3，而 L 的 x 截距為 3。動點 P 到 L 的垂直距離等於 P 到 ℓ 的垂直距離，記 P 的軌跡為 Γ。',
      en: 'The y-intercepts of two parallel lines L and ℓ are −1 and −3 respectively and the x-intercept of L is 3. P is a moving point such that the perpendicular distance from P to L equals that from P to ℓ. Denote the locus of P by Γ.',
    },
    parts: [
      { label: '(a)(i)', text: { zh: '描述 Γ 與 L 之間的幾何關係。', en: 'Describe the geometric relationship between Γ and L.' }, marks: 1 },
      { label: '(a)(ii)', text: { zh: '求 Γ 的方程。', en: 'Find the equation of Γ.' }, marks: 4 },
      { label: '(b)(i)', text: { zh: '圓 C 方程為 (x − 6)² + y² = 4，圓心為 Q。Γ 是否穿過 Q？試解釋。', en: 'Circle C is (x − 6)² + y² = 4 with centre Q. Does Γ pass through Q? Explain.' }, marks: 2 },
      { label: '(b)(ii)', text: { zh: '若 L 與 C 相交於 A, B 而 Γ 與 C 相交於 H, K，求 △AQH 與 △BQK 面積之比。', en: 'If L cuts C at A, B while Γ cuts C at H, K, find area △AQH : area △BQK.' }, marks: 2 },
    ],
    hint: {
      zh: '先由截距求出 L 及 ℓ 的斜率與方程，取正中線 Γ。第二部分留意若 Γ 過圓心 Q，HK 就是圓 C 的直徑。',
      en: 'Find the slope and equations of L and ℓ from intercepts, then average the constants for Γ. In (b), check whether HK is a diameter.',
    },
    answerSummary: {
      zh: '(a)(i) Γ 平行於 L。　(a)(ii) x − 3y − 6 = 0\n(b)(i) 是，Γ 穿過 Q(6, 0)。　(b)(ii) 1 : 1',
      en: '(a)(i) Γ is parallel to L.  (a)(ii) x − 3y − 6 = 0\n(b)(i) Yes, Γ passes through Q(6, 0).  (b)(ii) 1 : 1',
    },
    markingPoints: {
      zh: [
        '(a)(i) 1A: Γ 平行於 L',
        '(a)(ii) 1M: 由截距求得 L 斜率 1/3 · 1M: 寫出 L 及 ℓ 方程 · 1M: 中線截距 [(−1)+(−3)]/2 = −2 · 1A: x − 3y − 6 = 0',
        '(b)(i) 1M: 代圓心 Q(6, 0) 入 Γ 得 6 − 3(0) − 6 = 0 · 1A: 是，Γ 穿過 Q',
        '(b)(ii) 1M: HK 為直徑（QH = QK）且 L ∥ Γ 等高 · 1A: 面積比 1 : 1',
      ],
      en: [
        '(a)(i) 1A: Γ is parallel to L',
        '(a)(ii) 1M: Slope of L = 1/3 · 1M: Equations of L and ℓ · 1M: Midline y-intercept −2 · 1A: x − 3y − 6 = 0',
        '(b)(i) 1M: Substitute Q(6, 0) into Γ giving 0 · 1A: Yes, Γ passes through Q',
        '(b)(ii) 1M: HK is a diameter (QH = QK) & L ∥ Γ gives equal heights · 1A: Ratio 1 : 1',
      ],
    },
    steps: {
      zh: [
        '(a)(i) P 到兩條平行線 L, ℓ 等距 ⇒ Γ 是兩線正中間的平行線，故 Γ ∥ L。',
        '(a)(ii) L 過 (0, −1) 及 (3, 0)，斜率 m = 1/3，L: y = x/3 − 1；ℓ: y = x/3 − 3。',
        '中線 y 截距 = [(−1) + (−3)] / 2 = −2 ⇒ Γ: y = x/3 − 2 ⇒ x − 3y − 6 = 0。',
        '(b)(i) 圓心 Q(6, 0) 代入 Γ：6 − 3(0) − 6 = 0，故 Γ 穿過 Q。',
        '(b)(ii) HK 為圓 C 之直徑，故 QH = QK = 2（半徑）；又 L ∥ Γ，故 A, B 到 Γ 的高相等。同底等高 ⇒ 面積比 = 1 : 1。',
      ],
      en: [
        '(a)(i) P is equidistant from parallel lines L and ℓ ⇒ Γ is the parallel midline, so Γ ∥ L.',
        '(a)(ii) L passes through (0, −1) and (3, 0): slope m = 1/3, L: y = x/3 − 1; ℓ: y = x/3 − 3.',
        'Midline y-intercept = [(−1) + (−3)] / 2 = −2 ⇒ Γ: y = x/3 − 2 ⇒ x − 3y − 6 = 0.',
        '(b)(i) Substitute centre Q(6, 0) into Γ: 6 − 3(0) − 6 = 0 ⇒ Yes, Γ passes through Q.',
        '(b)(ii) HK is a diameter so QH = QK = 2. Since L ∥ Γ, A and B share equal perpendicular height to Γ. Equal bases & heights ⇒ ratio = 1 : 1.',
      ],
    },
    proofParts: {
      zh: [
        {
          part: '(a)(i)',
          rows: [
            { op: '∵', expr: 'P 到平行線 L, ℓ 的垂直距離相等', reason: '已知', dashAfter: true },
            { op: '∴', expr: 'Γ 平行於 L', reason: '平行線中線性質', mark: '1A', final: true },
          ],
        },
        {
          part: '(a)(ii)',
          rows: [
            { op: '∵', expr: 'L 過 (0, −1) 及 (3, 0)', reason: '已知' },
            { op: '∴', expr: 'm_{L} = \\frac{0 − (−1)}{3 − 0} = \\frac{1}{3}', reason: '斜率公式', mark: '1M' },
            { op: '∴', expr: 'L: y = \\frac{1}{3}x − 1 ,  ℓ: y = \\frac{1}{3}x − 3', mark: '1M' },
            { op: '∵', expr: 'Γ 位於 L 與 ℓ 正中間', reason: '由 (a)(i)', dashAfter: true },
            { op: '∴', expr: 'Γ 之 y 截距 = \\frac{−1 + (−3)}{2} = −2', mark: '1M' },
            { op: 'i.e.', expr: 'y = \\frac{1}{3}x − 2' },
            { op: '∴', expr: 'Γ: x − 3y − 6 = 0', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)(i)',
          rows: [
            { op: '∵', expr: 'C: (x − 6)^{2} + y^{2} = 4 ⇒ Q = (6, 0)', reason: '圓心' },
            { op: '代', expr: 'Q(6, 0) 入 Γ: 6 − 3(0) − 6 = 0', mark: '1M', dashAfter: true },
            { op: '∴', expr: '是，Γ 穿過圓心 Q', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)(ii)',
          rows: [
            { op: '∵', expr: 'Γ 過圓心 Q ⇒ HK 為直徑，QH = QK = 2', reason: '由 (b)(i)' },
            { op: '又', expr: 'L ∥ Γ ⇒ A, B 到 Γ 的垂直距離相等', reason: '等高', dashAfter: true, mark: '1M' },
            { op: '∴', expr: '面積 △AQH : 面積 △BQK = 1 : 1', reason: '同底等高', mark: '1A', final: true },
          ],
        },
      ],
      en: [
        {
          part: '(a)(i)',
          rows: [
            { op: '∵', expr: 'P is equidistant from parallel lines L & ℓ', reason: 'given', dashAfter: true },
            { op: '∴', expr: 'Γ is parallel to L', reason: 'parallel midline', mark: '1A', final: true },
          ],
        },
        {
          part: '(a)(ii)',
          rows: [
            { op: '∵', expr: 'L passes through (0, −1) and (3, 0)', reason: 'given' },
            { op: '∴', expr: 'm_{L} = \\frac{0 − (−1)}{3 − 0} = \\frac{1}{3}', reason: 'slope formula', mark: '1M' },
            { op: '∴', expr: 'L: y = \\frac{1}{3}x − 1 ,  ℓ: y = \\frac{1}{3}x − 3', mark: '1M' },
            { op: '∵', expr: 'Γ lies midway between L and ℓ', reason: 'by (a)(i)', dashAfter: true },
            { op: '∴', expr: 'y-int. of Γ = \\frac{−1 + (−3)}{2} = −2', mark: '1M' },
            { op: 'i.e.', expr: 'y = \\frac{1}{3}x − 2' },
            { op: '∴', expr: 'Γ: x − 3y − 6 = 0', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)(i)',
          rows: [
            { op: '∵', expr: 'C: (x − 6)^{2} + y^{2} = 4 ⇒ Q = (6, 0)', reason: 'centre' },
            { op: 'Sub', expr: 'Q(6, 0) into Γ: 6 − 3(0) − 6 = 0', mark: '1M', dashAfter: true },
            { op: '∴', expr: 'Yes, Γ passes through centre Q', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)(ii)',
          rows: [
            { op: '∵', expr: 'Γ passes through Q ⇒ HK is a diameter, QH = QK = 2', reason: 'by (b)(i)' },
            { op: 'And', expr: 'L ∥ Γ ⇒ A, B share equal heights to Γ', reason: 'equal height', dashAfter: true, mark: '1M' },
            { op: '∴', expr: 'Area △AQH : Area △BQK = 1 : 1', reason: 'equal bases & heights', mark: '1A', final: true },
          ],
        },
      ],
    },
  },
  {
    id: 'lq2_2016_p1_q10',
    label: { zh: '2016 HKDSE Paper 1 Q10', en: '2016 HKDSE Paper 1 Q10' },
    marks: 5,
    level: 'NF',
    stationIdx: 6,
    presetId: 's6-bisector',
    figureId: 't4-2016-p1-q10',
    verifiedKind: 'dse',
    stem: {
      zh: '點 A(5, 7) 及 B(13, 1)。動點 P 與 A, B 等距，記 P 的軌跡為 Γ。',
      en: 'The coordinates of A and B are (5, 7) and (13, 1) respectively. Moving point P is equidistant from A and B. Denote the locus of P by Γ.',
    },
    parts: [
      { label: '(a)', text: { zh: '求 Γ 的方程。', en: 'Find the equation of Γ.' }, marks: 2 },
      { label: '(b)', text: { zh: 'Γ 與 x 軸、y 軸分別交於 H, K，圓 C 過 O, H, K。有人聲稱 C 的圓周超過 30，是否正確？試解釋。', en: 'Γ cuts the x- and y-axes at H and K; circle C passes through O, H, K. Someone claims the circumference of C exceeds 30. Is the claim correct?' }, marks: 3 },
    ],
    hint: {
      zh: '(a) 可用距離公式，亦可用「中點 + 負倒數斜率」。(b) ∠HOK = 90° 代表 HK 就是圓 C 的直徑！',
      en: '(a) Use distance formula or midpoint + negative-reciprocal slope. (b) ∠HOK = 90° implies HK is a diameter of C.',
    },
    answerSummary: {
      zh: '(a) Γ: 4x − 3y − 24 = 0\n(b) 聲稱正確。H(6, 0), K(0, −8)，HK = 10 為直徑，圓周 10π ≈ 31.4 > 30。',
      en: '(a) Γ: 4x − 3y − 24 = 0\n(b) Claim is correct. H(6, 0), K(0, −8), diameter HK = 10, circumference 10π ≈ 31.4 > 30.',
    },
    markingPoints: {
      zh: [
        '(a) 1M: 列距離等式或中點 (9, 4) 及負倒數斜率 4/3 · 1A: 4x − 3y − 24 = 0',
        '(b) 1M: 求得 H(6, 0) 及 K(0, −8) · 1M: 認出 ∠HOK = 90° 故 HK = 10 為直徑，圓周 10π ≈ 31.4 · 1A: 同意聲稱',
      ],
      en: [
        '(a) 1M: Equate distances or midpoint (9, 4) with ⊥ slope 4/3 · 1A: 4x − 3y − 24 = 0',
        '(b) 1M: Find H(6, 0) & K(0, −8) · 1M: ∠HOK = 90° ⇒ diameter HK = 10, circumference 10π ≈ 31.4 · 1A: Claim is correct',
      ],
    },
    steps: {
      zh: [
        '(a) 方法一（中點＋負倒數）：AB 中點 M = (9, 4)；m_{AB} = (1 − 7)/(13 − 5) = −3/4 ⇒ m_{Γ} = 4/3。',
        '點斜式：y − 4 = (4/3)(x − 9) ⇒ 3y − 12 = 4x − 36 ⇒ 4x − 3y − 24 = 0。',
        '(a) 方法二（距離式）：(x − 5)² + (y − 7)² = (x − 13)² + (y − 1)² ⇒ 16x − 12y − 96 = 0 ⇒ 4x − 3y − 24 = 0。',
        '(b) 設 y = 0 得 H(6, 0)；設 x = 0 得 K(0, −8)。',
        '因 ∠HOK = 90°，HK 為圓 C 之直徑 ⇒ HK = √(6² + 8²) = 10 ⇒ 圓周 = 10π ≈ 31.4 > 30，故聲稱正確。',
      ],
      en: [
        '(a) Method 1 (Midpoint + ⊥ slope): M = (9, 4), m_{AB} = (1 − 7)/(13 − 5) = −3/4 ⇒ m_{Γ} = 4/3.',
        'Point-slope: y − 4 = (4/3)(x − 9) ⇒ 3y − 12 = 4x − 36 ⇒ 4x − 3y − 24 = 0.',
        '(a) Method 2 (Distance): (x − 5)² + (y − 7)² = (x − 13)² + (y − 1)² ⇒ 16x − 12y − 96 = 0 ⇒ 4x − 3y − 24 = 0.',
        '(b) Setting y = 0 gives H(6, 0); setting x = 0 gives K(0, −8).',
        'Since ∠HOK = 90°, HK is a diameter of C ⇒ HK = √(6² + 8²) = 10 ⇒ circumference = 10π ≈ 31.4 > 30. The claim is correct.',
      ],
    },
    proofParts: {
      zh: [
        {
          part: '(a)',
          rows: [
            { op: '∵', expr: 'AP = BP', reason: '已知' },
            { op: '∴', expr: 'Γ 為線段 AB 的垂直平分線', reason: '軌跡定義', dashAfter: true },
            { op: '設', expr: 'M 為 AB 中點，則 M = (\\frac{5 + 13}{2}, \\frac{7 + 1}{2}) = (9, 4)', reason: '中點公式' },
            { op: '∵', expr: 'm_{AB} = \\frac{1 − 7}{13 − 5} = −\\frac{3}{4}', reason: '斜率公式' },
            { op: '∴', expr: 'm_{Γ} = \\frac{4}{3}', reason: 'm_{AB} · m_{Γ} = −1', dashAfter: true, mark: '1M' },
            { op: '∴', expr: 'y − 4 = \\frac{4}{3}(x − 9)', reason: '點斜式' },
            { op: 'i.e.', expr: '3y − 12 = 4x − 36' },
            { op: '∴', expr: 'Γ: 4x − 3y − 24 = 0', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)',
          rows: [
            { op: '代', expr: 'y = 0 入 Γ ⇒ H = (6, 0)', reason: 'x 截距' },
            { op: '代', expr: 'x = 0 入 Γ ⇒ K = (0, −8)', reason: 'y 截距', mark: '1M' },
            { op: '∵', expr: '∠HOK = 90°', reason: '坐標軸互相垂直', dashAfter: true },
            { op: '∴', expr: 'HK 為圓 C 之直徑', reason: '半圓上的圓周角逆定理' },
            { op: '∴', expr: 'HK = \\sqrt{6^{2} + (−8)^{2}} = 10', reason: '兩點距離' },
            { op: '∴', expr: '圓周 = 10π ≈ 31.4 > 30', mark: '1M' },
            { op: '∴', expr: '該聲稱正確', mark: '1A', final: true },
          ],
        },
      ],
      en: [
        {
          part: '(a)',
          rows: [
            { op: '∵', expr: 'AP = BP', reason: 'given' },
            { op: '∴', expr: 'Γ is the ⊥ bisector of AB', reason: 'def. of locus', dashAfter: true },
            { op: 'Let', expr: 'M = (\\frac{5 + 13}{2}, \\frac{7 + 1}{2}) = (9, 4)', reason: 'mid-pt. formula' },
            { op: '∵', expr: 'm_{AB} = \\frac{1 − 7}{13 − 5} = −\\frac{3}{4}', reason: 'slope formula' },
            { op: '∴', expr: 'm_{Γ} = \\frac{4}{3}', reason: 'm_{AB} · m_{Γ} = −1', dashAfter: true, mark: '1M' },
            { op: '∴', expr: 'y − 4 = \\frac{4}{3}(x − 9)', reason: 'point-slope form' },
            { op: 'i.e.', expr: '3y − 12 = 4x − 36' },
            { op: '∴', expr: 'Γ: 4x − 3y − 24 = 0', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)',
          rows: [
            { op: 'Sub', expr: 'y = 0 into Γ ⇒ H = (6, 0)', reason: 'x-intercept' },
            { op: 'Sub', expr: 'x = 0 into Γ ⇒ K = (0, −8)', reason: 'y-intercept', mark: '1M' },
            { op: '∵', expr: '∠HOK = 90°', reason: 'axes are ⊥', dashAfter: true },
            { op: '∴', expr: 'HK is a diameter of circle C', reason: 'converse of ∠ in semi-circle' },
            { op: '∴', expr: 'HK = \\sqrt{6^{2} + (−8)^{2}} = 10', reason: 'distance formula' },
            { op: '∴', expr: 'Circumference = 10π ≈ 31.4 > 30', mark: '1M' },
            { op: '∴', expr: 'The claim is correct', mark: '1A', final: true },
          ],
        },
      ],
    },
  },
  {
    id: 'lq3_2025_p1_q13',
    label: { zh: '2025 HKDSE Paper 1 Q13', en: '2025 HKDSE Paper 1 Q13' },
    marks: 7,
    level: 'NF',
    stationIdx: 6,
    presetId: 's6-bisector',
    figureId: 't4-2025-p1-q13',
    verifiedKind: 'dse',
    stem: {
      zh: '直線 L 與正 x 軸、正 y 軸分別交於 M, N。動點 P 滿足 MP = NP，其軌跡 Γ 之方程為 3x − 2y − 30 = 0。',
      en: 'Straight line L cuts the positive x- and y-axes at M and N respectively. Moving point P satisfies MP = NP, and its locus Γ is 3x − 2y − 30 = 0.',
    },
    parts: [
      { label: '(a)', text: { zh: '描述 Γ 與 MN 的幾何關係。', en: 'Describe the geometric relationship between Γ and MN.' }, marks: 1 },
      { label: '(b)', text: { zh: '求 L 的方程。', en: 'Find the equation of L.' }, marks: 3 },
      { label: '(c)', text: { zh: '若 Γ 與 L、x 軸分別交於 Q, R，求四邊形 ONQR 的面積。', en: 'If Γ cuts L and the x-axis at Q and R respectively, find the area of quadrilateral ONQR.' }, marks: 3 },
    ],
    hint: {
      zh: '(b) 設 L 的 y 截距為 c，利用 m_{L} = −2/3 寫出 M(3c/2, 0) 及 N(0, c)，再將中點代入 Γ。(c) 用 △OMN − △MQR。',
      en: '(b) Let y-intercept of L be c; use m_{L} = −2/3 to express M(3c/2, 0) and N(0, c), then put midpoint into Γ. (c) Area △OMN − △MQR.',
    },
    answerSummary: {
      zh: '(a) Γ 是 MN 的垂直平分線。\n(b) L: 2x + 3y − 72 = 0（y = −2x/3 + 24）\n(c) Q(18, 12), R(10, 0)；面積 = 276。',
      en: '(a) Γ is the perpendicular bisector of MN.\n(b) L: 2x + 3y − 72 = 0 (y = −2x/3 + 24)\n(c) Q(18, 12), R(10, 0); area = 276.',
    },
    markingPoints: {
      zh: [
        '(a) 1A: Γ 是線段 MN 的垂直平分線',
        '(b) 1M: 由 Γ 斜率 3/2 得 m_{L} = −2/3 · 1M: 寫出 M(3c/2, 0), N(0, c) 並代中點入 Γ 求得 c = 24 · 1A: 2x + 3y − 72 = 0',
        '(c) 1M: 求得 Q(18, 12) 及 R(10, 0) · 1M: 面積 = △OMN − △MQR = ½(36)(24) − ½(26)(12) · 1A: 276',
      ],
      en: [
        '(a) 1A: Γ is the perpendicular bisector of segment MN',
        '(b) 1M: m_{Γ} = 3/2 ⇒ m_{L} = −2/3 · 1M: Put midpoint of M(3c/2, 0), N(0, c) into Γ to get c = 24 · 1A: 2x + 3y − 72 = 0',
        '(c) 1M: Find Q(18, 12) & R(10, 0) · 1M: Area = △OMN − △MQR = ½(36)(24) − ½(26)(12) · 1A: 276',
      ],
    },
    steps: {
      zh: [
        '(a) MP = NP ⇒ Γ 是線段 MN 的垂直平分線。',
        '(b) Γ 斜率 = 3/2 ⇒ L 斜率 = −2/3。設 L: y = (−2/3)x + c，則 M(3c/2, 0)、N(0, c)。',
        'MN 中點 (3c/4, c/2) 位於 Γ 上：3(3c/4) − 2(c/2) − 30 = 0 ⇒ 5c/4 = 30 ⇒ c = 24 ⇒ L: 2x + 3y − 72 = 0。',
        '(c) M(36, 0)、N(0, 24)；Q 為 MN 中點 = (18, 12)；令 y = 0 代入 Γ 得 R(10, 0)。',
        'ONQR 面積 = △OMN − △MQR = ½(36)(24) − ½(36 − 10)(12) = 432 − 156 = 276。',
      ],
      en: [
        '(a) MP = NP ⇒ Γ is the perpendicular bisector of segment MN.',
        '(b) Slope of Γ = 3/2 ⇒ slope of L = −2/3. Let L: y = (−2/3)x + c, giving M(3c/2, 0) and N(0, c).',
        'Midpoint (3c/4, c/2) lies on Γ: 3(3c/4) − 2(c/2) − 30 = 0 ⇒ 5c/4 = 30 ⇒ c = 24 ⇒ L: 2x + 3y − 72 = 0.',
        '(c) M(36, 0), N(0, 24); Q is midpoint of MN = (18, 12); y = 0 in Γ gives R(10, 0).',
        'Area ONQR = △OMN − △MQR = ½(36)(24) − ½(36 − 10)(12) = 432 − 156 = 276.',
      ],
    },
    proofParts: {
      zh: [
        {
          part: '(a)',
          rows: [
            { op: '∵', expr: 'MP = NP', reason: '已知', dashAfter: true },
            { op: '∴', expr: 'Γ 是線段 MN 的垂直平分線', reason: '軌跡定義', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)',
          rows: [
            { op: '∵', expr: 'Γ: 3x − 2y − 30 = 0', reason: '已知' },
            { op: '∴', expr: 'm_{Γ} = \\frac{3}{2}' },
            { op: '∵', expr: 'L ⊥ Γ', reason: '由 (a)', dashAfter: true },
            { op: '∴', expr: 'm_{L} = −\\frac{2}{3}', reason: 'm_{L} · m_{Γ} = −1', mark: '1M' },
            { op: '設', expr: 'L: y = −\\frac{2}{3}x + c，則 M(\\frac{3c}{2}, 0)、N(0, c)' },
            { op: '∴', expr: 'MN 中點 = (\\frac{3c}{4}, \\frac{c}{2})', reason: '中點公式' },
            { op: '∵', expr: 'MN 中點位於 Γ 上', reason: '由 (a)', dashAfter: true },
            { op: '∴', expr: '3(\\frac{3c}{4}) − 2(\\frac{c}{2}) − 30 = 0', reason: '代入 Γ', mark: '1M' },
            { op: 'i.e.', expr: '\\frac{5c}{4} = 30' },
            { op: '∴', expr: 'c = 24' },
            { op: '∴', expr: 'L: 2x + 3y − 72 = 0', mark: '1A', final: true },
          ],
        },
        {
          part: '(c)',
          rows: [
            { op: '∵', expr: 'c = 24 ⇒ M(36, 0)、N(0, 24)' },
            { op: '∴', expr: 'Q = (18, 12)', reason: 'MN 中點' },
            { op: '代', expr: 'y = 0 入 Γ ⇒ 3x − 30 = 0 ⇒ R = (10, 0)', mark: '1M' },
            { op: '∴', expr: '四邊形 ONQR 面積 = △OMN − △MQR' },
            { op: '=', expr: '\\frac{1}{2}(36)(24) − \\frac{1}{2}(36 − 10)(12)', mark: '1M' },
            { op: '=', expr: '432 − 156' },
            { op: '=', expr: '276', mark: '1A', final: true },
          ],
        },
      ],
      en: [
        {
          part: '(a)',
          rows: [
            { op: '∵', expr: 'MP = NP', reason: 'given', dashAfter: true },
            { op: '∴', expr: 'Γ is the ⊥ bisector of MN', reason: 'def. of locus', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)',
          rows: [
            { op: '∵', expr: 'Γ: 3x − 2y − 30 = 0', reason: 'given' },
            { op: '∴', expr: 'm_{Γ} = \\frac{3}{2}' },
            { op: '∵', expr: 'L ⊥ Γ', reason: 'by (a)', dashAfter: true },
            { op: '∴', expr: 'm_{L} = −\\frac{2}{3}', reason: 'm_{L} · m_{Γ} = −1', mark: '1M' },
            { op: 'Let', expr: 'L: y = −\\frac{2}{3}x + c ⇒ M(\\frac{3c}{2}, 0), N(0, c)' },
            { op: '∴', expr: 'Mid-pt. of MN = (\\frac{3c}{4}, \\frac{c}{2})', reason: 'mid-pt. formula' },
            { op: '∵', expr: 'Mid-pt. of MN lies on Γ', reason: 'by (a)', dashAfter: true },
            { op: '∴', expr: '3(\\frac{3c}{4}) − 2(\\frac{c}{2}) − 30 = 0', reason: 'sub into Γ', mark: '1M' },
            { op: 'i.e.', expr: '\\frac{5c}{4} = 30' },
            { op: '∴', expr: 'c = 24' },
            { op: '∴', expr: 'L: 2x + 3y − 72 = 0', mark: '1A', final: true },
          ],
        },
        {
          part: '(c)',
          rows: [
            { op: '∵', expr: 'c = 24 ⇒ M(36, 0), N(0, 24)' },
            { op: '∴', expr: 'Q = (18, 12)', reason: 'mid-pt. of MN' },
            { op: 'Sub', expr: 'y = 0 into Γ ⇒ 3x − 30 = 0 ⇒ R = (10, 0)', mark: '1M' },
            { op: '∴', expr: 'Area ONQR = △OMN − △MQR' },
            { op: '=', expr: '\\frac{1}{2}(36)(24) − \\frac{1}{2}(36 − 10)(12)', mark: '1M' },
            { op: '=', expr: '432 − 156' },
            { op: '=', expr: '276', mark: '1A', final: true },
          ],
        },
      ],
    },
  },
  {
    id: 'lq4_2019_p1_q17',
    label: { zh: '2019 HKDSE Paper 1 Q17', en: '2019 HKDSE Paper 1 Q17' },
    marks: 7,
    level: 'NF',
    stationIdx: 8,
    presetId: 's8-2019-incentre',
    figureId: 't5-2019-p1-q17',
    verifiedKind: 'dse',
    stem: {
      zh: '綜合角平分線與三角形內心公式之長題目。',
      en: 'Structured question linking angle bisector locus with the incentre area formula.',
    },
    parts: [
      { label: '(a)', text: { zh: '設 △CDE 面積為 a、周界為 p、內切圓半徑為 r，證明 pr = 2a。', en: 'Let a, p, and r be the area, perimeter, and inradius of △CDE. Prove that pr = 2a.' }, marks: 2 },
      { label: '(b)(i)', text: { zh: 'H(9, 12)、K(14, 0)。P 到 OH 與 HK 等距，記軌跡為 Γ。描述 Γ 與 ∠OHK 的關係。', en: 'H(9, 12), K(14, 0). P is equidistant from OH and HK. Describe Γ relative to ∠OHK.' }, marks: 1 },
      { label: '(b)(ii)', text: { zh: '利用 (a)，求 Γ 的方程。', en: 'Using (a), find the equation of Γ.' }, marks: 4 },
    ],
    hint: {
      zh: '(a) 由內心 I 連接三頂點，拆成三個高皆為 r 的小三角形。(b) 計三邊長 → 周界與面積 → r = 4 → I(h, 4) → 兩點式求 HI。',
      en: '(a) Split △CDE at incentre I into 3 sub-triangles of height r. (b) Find sides → p, a → r = 4 → I(h, 4) → line through H & I.',
    },
    answerSummary: {
      zh: '(a) 拆三角形得 a = ½pr ⇒ pr = 2a。\n(b)(i) Γ 是 ∠OHK 的角平分線。\n(b)(ii) r = 4, I(8, 4) ⇒ 8x − y − 60 = 0。',
      en: '(a) Split at I ⇒ a = ½pr ⇒ pr = 2a.\n(b)(i) Γ is the angle bisector of ∠OHK.\n(b)(ii) r = 4, I(8, 4) ⇒ 8x − y − 60 = 0.',
    },
    markingPoints: {
      zh: [
        '(a) 1M: 由內心 I 拆 △CDE 為三個高為 r 之小三角形 · 1A: a = ½pr ⇒ pr = 2a',
        '(b)(i) 1A: Γ 為 ∠OHK 的角平分線',
        '(b)(ii) 1M: 三邊 15, 13, 14 得 p = 42, a = 84 · 1M: 由 pr = 2a 得 r = 4 · 1M: 設 I(h, 4) 用點線距求得 h = 8 · 1A: 8x − y − 60 = 0',
      ],
      en: [
        '(a) 1M: Split △CDE at incentre I into 3 triangles of height r · 1A: a = ½pr ⇒ pr = 2a',
        '(b)(i) 1A: Γ is the angle bisector of ∠OHK',
        '(b)(ii) 1M: Sides 15, 13, 14 ⇒ p = 42, a = 84 · 1M: pr = 2a ⇒ r = 4 · 1M: I(h, 4) via point-line dist ⇒ h = 8 · 1A: 8x − y − 60 = 0',
      ],
    },
    steps: {
      zh: [
        '(a) 設內心 I，到三邊距離皆為 r ⇒ a = ½r·CD + ½r·DE + ½r·EC = ½pr ⇒ pr = 2a。',
        '(b)(i) P 到 OH 與 HK 等距且指 ∠OHK 之內角 ⇒ Γ 為 ∠OHK 的角平分線。',
        '(b)(ii) OH = √(9²+12²) = 15，HK = √(5²+12²) = 13，OK = 14；周界 p = 42，面積 a = ½(14)(12) = 84。',
        '由 pr = 2a ⇒ 42r = 168 ⇒ r = 4。設內心 I(h, 4)，I 到 OH(4x − 3y = 0) 距離 = |4h − 12|/5 = 4 ⇒ h = 8（捨 −2）⇒ I(8, 4)。',
        'Γ 過 H(9, 12) 及 I(8, 4)，斜率 m = 8 ⇒ y − 12 = 8(x − 9) ⇒ 8x − y − 60 = 0。',
      ],
      en: [
        '(a) Incentre I lies at distance r from all 3 sides ⇒ a = ½r(CD + DE + EC) = ½pr ⇒ pr = 2a.',
        '(b)(i) P equidistant from OH and HK for ∠OHK ⇒ Γ is the angle bisector of ∠OHK.',
        '(b)(ii) OH = 15, HK = 13, OK = 14 ⇒ perimeter p = 42, area a = ½(14)(12) = 84.',
        'From pr = 2a ⇒ 42r = 168 ⇒ r = 4. Let I(h, 4); dist to OH (4x − 3y = 0) is |4h − 12|/5 = 4 ⇒ h = 8 (reject −2) ⇒ I(8, 4).',
        'Line HI through (9, 12) and (8, 4) has slope 8 ⇒ y − 12 = 8(x − 9) ⇒ 8x − y − 60 = 0.',
      ],
    },
    proofParts: {
      zh: [
        {
          part: '(a)',
          rows: [
            { op: '設', expr: 'I 為 △CDE 的內心，r 為內切圓半徑' },
            { op: '∵', expr: 'I 到 CD, DE, EC 的垂直距離皆等於 r', reason: '內心性質', dashAfter: true },
            { op: '∴', expr: 'a = \\frac{1}{2}r·CD + \\frac{1}{2}r·DE + \\frac{1}{2}r·EC' },
            { op: '=', expr: '\\frac{1}{2}r(CD + DE + EC) = \\frac{1}{2}pr', mark: '1M' },
            { op: '∴', expr: 'pr = 2a', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)(i)',
          rows: [
            { op: '∵', expr: 'P 到直線 OH 與 HK 等距', reason: '已知', dashAfter: true },
            { op: '∴', expr: 'Γ 為 ∠OHK 的角平分線', reason: '軌跡定義', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)(ii)',
          rows: [
            { op: '∵', expr: 'OH = \\sqrt{9^{2} + 12^{2}} = 15 ,  HK = \\sqrt{5^{2} + 12^{2}} = 13 ,  OK = 14' },
            { op: '∴', expr: 'p = 15 + 13 + 14 = 42 ,  a = \\frac{1}{2}(14)(12) = 84', mark: '1M' },
            { op: '∵', expr: 'pr = 2a', reason: '由 (a)', dashAfter: true },
            { op: '∴', expr: '42r = 168 ⇒ r = 4', mark: '1M' },
            { op: '設', expr: '內心 I = (h, 4) ，OH: 4x − 3y = 0' },
            { op: '∴', expr: '\\frac{|4h − 3(4)|}{\\sqrt{4^{2} + (−3)^{2}}} = 4', reason: '點線距離 = r' },
            { op: 'i.e.', expr: '|4h − 12| = 20 ⇒ h = 8  (捨 h = −2)' },
            { op: '∴', expr: 'I = (8, 4)', mark: '1M' },
            { op: '∴', expr: 'm_{HI} = \\frac{12 − 4}{9 − 8} = 8 ⇒ y − 12 = 8(x − 9)' },
            { op: '∴', expr: 'Γ: 8x − y − 60 = 0', mark: '1A', final: true },
          ],
        },
      ],
      en: [
        {
          part: '(a)',
          rows: [
            { op: 'Let', expr: 'I be the incentre of △CDE with inradius r' },
            { op: '∵', expr: '⊥ dist. from I to CD, DE, EC each equals r', reason: 'incentre prop.', dashAfter: true },
            { op: '∴', expr: 'a = \\frac{1}{2}r·CD + \\frac{1}{2}r·DE + \\frac{1}{2}r·EC' },
            { op: '=', expr: '\\frac{1}{2}r(CD + DE + EC) = \\frac{1}{2}pr', mark: '1M' },
            { op: '∴', expr: 'pr = 2a', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)(i)',
          rows: [
            { op: '∵', expr: 'P is equidistant from OH and HK', reason: 'given', dashAfter: true },
            { op: '∴', expr: 'Γ is the angle bisector of ∠OHK', reason: 'def. of locus', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)(ii)',
          rows: [
            { op: '∵', expr: 'OH = \\sqrt{9^{2} + 12^{2}} = 15 ,  HK = \\sqrt{5^{2} + 12^{2}} = 13 ,  OK = 14' },
            { op: '∴', expr: 'p = 15 + 13 + 14 = 42 ,  a = \\frac{1}{2}(14)(12) = 84', mark: '1M' },
            { op: '∵', expr: 'pr = 2a', reason: 'by (a)', dashAfter: true },
            { op: '∴', expr: '42r = 168 ⇒ r = 4', mark: '1M' },
            { op: 'Let', expr: 'I = (h, 4) ,  OH: 4x − 3y = 0' },
            { op: '∴', expr: '\\frac{|4h − 3(4)|}{\\sqrt{4^{2} + (−3)^{2}}} = 4', reason: 'pt.-to-line dist.' },
            { op: 'i.e.', expr: '|4h − 12| = 20 ⇒ h = 8  (reject h = −2)' },
            { op: '∴', expr: 'I = (8, 4)', mark: '1M' },
            { op: '∴', expr: 'm_{HI} = \\frac{12 − 4}{9 − 8} = 8 ⇒ y − 12 = 8(x − 9)' },
            { op: '∴', expr: 'Γ: 8x − y − 60 = 0', mark: '1A', final: true },
          ],
        },
      ],
    },
  },
  {
    id: 'lq5_parabola_classic',
    label: { zh: '校內熱題範例 · 拋物線', en: 'Classic School Example · Parabola' },
    marks: 6,
    level: 'NF',
    stationIdx: 6,
    presetId: 's6-parabola',
    overrides: { locusFocusX: 8, locusFocusY: 3, locusDirK: -1, px: 12, py: 3, parabolaWide: true },
    figureId: 't6-parabola-classic',
    verifiedKind: 'system',
    stem: {
      zh: '已知焦點 A(8, 3) 及準線 L: y = −1。動點 P 到 A 的距離等於 P 到 L 的垂直距離，記軌跡為 Γ。',
      en: 'Given focus A(8, 3) and directrix L: y = −1. Moving point P satisfies PA = perpendicular distance from P to L. Denote the locus by Γ.',
    },
    parts: [
      { label: '(a)', text: { zh: '求拋物線 Γ 的方程。', en: 'Find the equation of parabola Γ.' }, marks: 3 },
      { label: '(b)', text: { zh: 'Γ 及 L 分別與 y 軸交於 B, C。求 C 到直線 AB 的垂直距離。', en: 'Γ and L intersect the y-axis at B and C respectively. Find the perpendicular distance from C to AB.' }, marks: 3 },
    ],
    hint: {
      zh: '(a) 寫出 √[(x−8)²+(y−3)²] = |y+1|，兩邊平方後 y² 會相消。(b) 先求 B(0,9) 與 C(0,−1)，再用點到直線距離公式。',
      en: '(a) Square √[(x−8)²+(y−3)²] = |y+1| so y² cancels. (b) Find B(0,9) and C(0,−1), then apply point-to-line distance.',
    },
    answerSummary: {
      zh: '(a) y = (x − 8)²/8 + 1 = x²/8 − 2x + 9\n(b) C 到 AB 的垂直距離 = 8（系統垂足驗算 (4.8, 5.4) ✓）。',
      en: '(a) y = (x − 8)²/8 + 1 = x²/8 − 2x + 9\n(b) Perpendicular distance from C to AB = 8 (foot verified at (4.8, 5.4) ✓).',
    },
    markingPoints: {
      zh: [
        '(a) 1M: 列 √[(x−8)²+(y−3)²] = |y+1| · 1M: 兩邊平方消去 y² · 1A: y = (x − 8)²/8 + 1（或 x²/8 − 2x + 9）',
        '(b) 1M: 代 x = 0 得 B(0, 9) 與 C(0, −1) · 1M: 直線 AB: 3x + 4y − 36 = 0 及點線距公式 · 1A: 距離 = 8',
      ],
      en: [
        '(a) 1M: Set √[(x−8)²+(y−3)²] = |y+1| · 1M: Square both sides and cancel y² · 1A: y = (x − 8)²/8 + 1 (or x²/8 − 2x + 9)',
        '(b) 1M: Put x = 0 for B(0, 9) & C(0, −1) · 1M: Line AB: 3x + 4y − 36 = 0 & point-line distance · 1A: Distance = 8',
      ],
    },
    steps: {
      zh: [
        '(a) (x − 8)² + (y − 3)² = (y + 1)² ⇒ (x − 8)² + y² − 6y + 9 = y² + 2y + 1。',
        '整理得 (x − 8)² + 8 = 8y ⇒ y = (x − 8)²/8 + 1 = x²/8 − 2x + 9（頂點 (8, 1)，開口向上）。',
        '(b) 代 x = 0 得 B(0, 9)，準線交 y 軸於 C(0, −1)。',
        '直線 AB 斜率 = (9 − 3)/(0 − 8) = −3/4 ⇒ AB: 3x + 4y − 36 = 0。',
        'C(0, −1) 到 AB 距離 = |3(0) + 4(−1) − 36| / √(3² + 4²) = 40 / 5 = 8。',
        '系統驗算：垂足 F = (4.8, 5.4)，CF = √(4.8² + 6.4²) = √64 = 8 ✓。',
      ],
      en: [
        '(a) (x − 8)² + (y − 3)² = (y + 1)² ⇒ (x − 8)² + y² − 6y + 9 = y² + 2y + 1.',
        'Simplify: (x − 8)² + 8 = 8y ⇒ y = (x − 8)²/8 + 1 = x²/8 − 2x + 9 (vertex (8, 1), opens up).',
        '(b) Put x = 0 to get B(0, 9); directrix L cuts y-axis at C(0, −1).',
        'Slope of AB = (9 − 3)/(0 − 8) = −3/4 ⇒ AB: 3x + 4y − 36 = 0.',
        'Distance from C(0, −1) to AB = |3(0) + 4(−1) − 36| / √(3² + 4²) = 40 / 5 = 8.',
        'System check: foot F = (4.8, 5.4), CF = √(4.8² + 6.4²) = √64 = 8 ✓.',
      ],
    },
    proofParts: {
      zh: [
        {
          part: '(a)',
          rows: [
            { op: '∵', expr: 'PA = d(P, L)', reason: '軌跡定義' },
            { op: 'i.e.', expr: '\\sqrt{(x − 8)^{2} + (y − 3)^{2}} = |y + 1|', mark: '1M', dashAfter: true },
            { op: '∴', expr: '(x − 8)^{2} + y^{2} − 6y + 9 = y^{2} + 2y + 1', reason: '兩邊平方' },
            { op: 'i.e.', expr: '(x − 8)^{2} + 8 = 8y', reason: '消去 y^{2}', mark: '1M' },
            { op: '∴', expr: 'y = \\frac{(x − 8)^{2}}{8} + 1 = \\frac{x^{2}}{8} − 2x + 9', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)',
          rows: [
            { op: '代', expr: 'x = 0 入 Γ ⇒ B = (0, 9) ,  C = (0, −1)', reason: 'y 截距', mark: '1M' },
            { op: '∴', expr: 'm_{AB} = \\frac{9 − 3}{0 − 8} = −\\frac{3}{4}' },
            { op: '∴', expr: 'AB: 3x + 4y − 36 = 0', dashAfter: true },
            { op: '∴', expr: 'd(C, AB) = \\frac{|3(0) + 4(−1) − 36|}{\\sqrt{3^{2} + 4^{2}}}', reason: '點線距離公式', mark: '1M' },
            { op: '=', expr: '\\frac{40}{5}' },
            { op: '=', expr: '8', reason: '垂足 F(4.8, 5.4) ✓', mark: '1A', final: true },
          ],
        },
      ],
      en: [
        {
          part: '(a)',
          rows: [
            { op: '∵', expr: 'PA = d(P, L)', reason: 'def. of locus' },
            { op: 'i.e.', expr: '\\sqrt{(x − 8)^{2} + (y − 3)^{2}} = |y + 1|', mark: '1M', dashAfter: true },
            { op: '∴', expr: '(x − 8)^{2} + y^{2} − 6y + 9 = y^{2} + 2y + 1', reason: 'square both sides' },
            { op: 'i.e.', expr: '(x − 8)^{2} + 8 = 8y', reason: 'cancel y^{2}', mark: '1M' },
            { op: '∴', expr: 'y = \\frac{(x − 8)^{2}}{8} + 1 = \\frac{x^{2}}{8} − 2x + 9', mark: '1A', final: true },
          ],
        },
        {
          part: '(b)',
          rows: [
            { op: 'Sub', expr: 'x = 0 into Γ ⇒ B = (0, 9) ,  C = (0, −1)', reason: 'y-intercepts', mark: '1M' },
            { op: '∴', expr: 'm_{AB} = \\frac{9 − 3}{0 − 8} = −\\frac{3}{4}' },
            { op: '∴', expr: 'AB: 3x + 4y − 36 = 0', dashAfter: true },
            { op: '∴', expr: 'd(C, AB) = \\frac{|3(0) + 4(−1) − 36|}{\\sqrt{3^{2} + 4^{2}}}', reason: 'pt.-to-line dist.', mark: '1M' },
            { op: '=', expr: '\\frac{40}{5}' },
            { op: '=', expr: '8', reason: 'foot F(4.8, 5.4) ✓', mark: '1A', final: true },
          ],
        },
      ],
    },
  },
];

export const STATION_NOTES = {
  s0: {
    title: { zh: '第 1 站：兩個收費計劃之戰（聯立與實物定義域）', en: 'Station 1: Plan Battle (Simultaneous & Practical Domain)' },
    condition: { zh: '兩條收費直線 y = ax 及 y = b + cx 相交於打和點，且用量 x ≥ 0。', en: 'Cost lines y = ax and y = b + cx intersect at the break-even point with x ≥ 0.' },
    result: { zh: '交點左／右決定哪個計劃較平；若交點 x < 0，於現實區間內無打和點。', en: 'Left/right of the intersection flips the cheaper plan; if x < 0, no practical break-even exists.' },
    formulas: [
      { label: { zh: '打和方程', en: 'Break-even' }, expr: 'a·x = b + c·x ⇒ x* = b / (a − c)' },
      { label: { zh: '有效條件', en: 'Valid domain' }, expr: 'x ≥ 0  ∧  a ≠ c' },
    ],
    steps: [
      { h: { zh: '1. 代數聯立解交點', en: '1. Solve algebraically' }, body: { zh: '將兩條收費式相等並解出 x* 與 y*，得到純代數交點。', en: 'Equate the two cost functions and solve for x* and y*.' }, formula: 'x* = (baseB) / (rateA − rateB)' },
      { h: { zh: '2. 檢查實物定義域 x ≥ 0', en: '2. Validate practical domain' }, body: { zh: '數據用量不可能為負數！當 a < c 且 b > 0 時，代數交點落於 x < 0，現實中由 0 GB 起一直是 A 較抵。', en: 'Data usage cannot be negative. When a < c and b > 0, x* < 0 so Plan A is strictly cheaper for all x ≥ 0.' }, warn: { zh: '代數有解 ≠ 題目情境成立！', en: 'Algebraic root ≠ valid real-world solution!' } },
    ],
    examTips: { zh: ['先寫出定義域限制（如 x ≥ 0）再比較數值。', '文字結論要指明「少於 / 多於打和點」時選邊個計劃。'], en: ['State domain bounds (e.g. x ≥ 0) before concluding.', 'Specify which plan is cheaper on each side of break-even.'] },
    traps: { zh: ['兩線平行 (a = c) 沒有交點，切忌照除 0。', '漏剔負數解會直接扣分。'], en: ['Do not divide by zero when lines are parallel (a = c).', 'Accepting negative quantities loses the conclusion mark.'] },
  },
  s1: {
    title: { zh: '第 2 站：聯立方程三態（一般式判別）', en: 'Station 2: Simultaneous Equations (3 General-Form States)' },
    condition: { zh: '兩直線 L₁: A₁x + B₁y = C₁ 與 L₂: A₂x + B₂y = C₂ 的係數比例。', en: 'Coefficient ratios of L₁: A₁x + B₁y = C₁ and L₂: A₂x + B₂y = C₂.' },
    result: { zh: '唯一交點（斜率不同）、無解（平行線）、無限多解（重合線）。', en: 'Unique intersection, no solution (parallel), or infinitely many (coincident).' },
    formulas: [
      { label: { zh: '行列式判別', en: 'Determinant' }, expr: 'det = A₁B₂ − A₂B₁' },
      { label: { zh: '三態條件', en: '3 States' }, expr: 'det ≠ 0 (1 pt) | 平行 (0 pt) | 重合 (∞)' },
    ],
    steps: [
      { h: { zh: '1. 統一寫成一般式', en: '1. Align general form' }, body: { zh: '把兩條直線整理成 Ax + By = C，避免垂直線無法計斜率 m。', en: 'Rewrite as Ax + By = C so vertical lines never fail slope checks.' } },
      { h: { zh: '2. 比較 x, y 係數與常數項', en: '2. Compare ratios carefully' }, body: { zh: '若 det = 0，仍須檢查常數項比例是否相等，以區分平行與重合。', en: 'When det = 0, compare constant terms to distinguish parallel from coincident.' } },
    ],
    examTips: { zh: ['用行列式或交叉相乘比 m₁ = m₂ 更安全，唔怕垂直線。'], en: ['Using A₁B₂ − A₂B₁ handles vertical lines safely without division by zero.'] },
    traps: { zh: ['只比較 A₁/A₂ = B₁/B₂ 就答「無解」，漏咗檢查 C₁/C₂ 可能重合！'], en: ['Forgetting to compare C₁/C₂ can confuse coincident lines with parallel lines.'] },
  },
  s2: {
    title: { zh: '第 3 站：直線幾何（垂直、平行與斜率）', en: 'Station 3: Straight Lines (Parallel, Perpendicular & Slope)' },
    condition: { zh: '給定直線一般式 Ax + By + C = 0 及通過點。', en: 'Given a general-form line Ax + By + C = 0 and a point.' },
    result: { zh: '平行線斜率相等；垂直線斜率積為 −1（水平配鉛直）。', en: 'Parallel lines share slope; perpendicular slopes multiply to −1 (horizontal ↔ vertical).' },
    formulas: [
      { label: { zh: '垂直條件', en: 'Perpendicular' }, expr: 'm₁ · m₂ = −1  (x = x₀ ⊥ y = y₀)' },
      { label: { zh: '截距公式', en: 'Intercepts' }, expr: 'm = −A/B, x-int = −C/A, y-int = −C/B' },
    ],
    steps: [
      { h: { zh: '1. 由一般式提取斜率', en: '1. Extract slope safely' }, body: { zh: '先判斷 B 是否為 0；B = 0 時為鉛直線，斜率 undefined。', en: 'Check whether B = 0 first; B = 0 means vertical line with undefined slope.' } },
      { h: { zh: '2. 負倒數法求垂線', en: '2. Build perpendicular line' }, body: { zh: '一般式快捷互換：Ax + By + C = 0 之垂線必可寫成 Bx − Ay + k = 0。', en: 'Perpendicular to Ax + By + C = 0 has the form Bx − Ay + k = 0.' } },
    ],
    examTips: { zh: ['用一般式設未知數 k 代點更快、更少分數運算。'], en: ['Using Bx − Ay + k = 0 avoids messy fraction steps.'] },
    traps: { zh: ['求斜率時漏負號：2x − y + 3 = 0 斜率係 +2，唔係 −2！'], en: ['Watch the sign: slope of 2x − y + 3 = 0 is +2, not −2.'] },
  },
  s3: {
    title: { zh: '第 4 站：二次函數（配方法、頂點與判別式）', en: 'Station 4: Quadratics (Vertex, Completing Square & Δ)' },
    condition: { zh: '拋物線 y = ax² + bx + c 與水平線 y = L 聯立。', en: 'Parabola y = ax² + bx + c intersected with horizontal line y = L.' },
    result: { zh: '頂點式直接讀極值 (h, k)；判別式 Δ 判定實根數目（0, 1, 2）。', en: 'Vertex form reveals extremum (h, k); discriminant Δ gives 0, 1, or 2 real roots.' },
    formulas: [
      { label: { zh: '頂點式', en: 'Vertex form' }, expr: 'y = a(x − h)² + k' },
      { label: { zh: '判別式', en: 'Discriminant' }, expr: 'Δ = b² − 4a(c − L)' },
    ],
    steps: [
      { h: { zh: '1. 提取首項係數 a 後配方', en: '1. Factor a before completing square' }, body: { zh: '即使 a < 0 亦須先抽負號，並小心括號內常數乘回 a 後才併出 k。', en: 'Factor out a (including its sign) and multiply the compensating constant back by a.' } },
      { h: { zh: '2. 區分代數解與應用題範圍', en: '2. Check garden/practical bounds' }, body: { zh: '圍欄面積題 A(x) = x(P − 2x) 中，必須同時滿足 0 < x < P/2。', en: 'In fencing problems A(x) = x(P − 2x), ensure 0 < x < P/2.' } },
    ],
    examTips: { zh: ['讀頂點坐標時緊記 x 括號入面要反號：(x + 3)² 頂點 x = −3！'], en: ['Flip the sign inside (x − h)² when reading vertex h!'] },
    traps: { zh: ['Δ = 0 代表剛好相切於 1 點；誤把 y = a(x − h)² + k 的 k 當成 x 截距。'], en: ['Δ = 0 means tangent (1 root); do not confuse vertex k with x-intercept.'] },
  },
  s4: {
    title: { zh: '第 5 站：函數變換（內反外正與複合次序）', en: 'Station 5: Function Transformations (Inside/Outside & Order)' },
    condition: { zh: '將 y = f(x) 變換為 y = p·f(qx − r) + s。', en: 'Transforming y = f(x) to y = p·f(qx − r) + s.' },
    result: { zh: '外部 (p, s) 影響 y（正比例／同號）；內部 (q, r) 影響 x（反比例／反號）。', en: 'Outside (p, s) scales/shifts y directly; inside (q, r) acts inversely on x.' },
    formulas: [
      { label: { zh: '先平移後伸縮', en: 'Shift then scale' }, expr: 'f(2x − 6): 右移 6 → 水平壓縮 1/2' },
      { label: { zh: '先伸縮後平移', en: 'Scale then shift' }, expr: 'f(2(x − 3)): 水平壓縮 1/2 → 右移 3' },
    ],
    steps: [
      { h: { zh: '1. 先抽係數寫成 q(x − r/q)', en: '1. Factor coefficient q' }, body: { zh: '先因式分解 2x − 6 = 2(x − 3)，一眼讀出最終水平平移係 +3 而唔係 +6。', en: 'Factor 2x − 6 = 2(x − 3) so the final shift after scaling is +3, not +6.' }, warn: { zh: '交換平移與伸縮次序會令頂點位置完全不同！', en: 'Swapping shift and scale orders moves the vertex to a different x!' } },
    ],
    examTips: { zh: ['用特殊點（例如原點或頂點 (0,0) → 解 2x−6=0 得 x=3）快速驗算選擇題！'], en: ['Track a key anchor point by solving 2x − 6 = 0 ⇒ x = 3!'] },
    traps: { zh: ['見到 f(2x − 6) 誤以為「水平拉闊 2 倍再右移 6」。'], en: ['Do not read f(2x − 6) as stretch ×2 then shift right 6.'] },
  },
  s5: {
    title: { zh: '第 6 站：對數直線化（冪次與指數關係）', en: 'Station 6: Log Linearization (Power & Exponential Laws)' },
    condition: { zh: '取 log 將非線性數據 y = kxⁿ 或 y = abˣ 化為直線 Y = mX + c。', en: 'Apply logarithms to convert y = kxⁿ or y = abˣ into linear form Y = mX + c.' },
    result: { zh: '雙對數圖斜率 = n；半對數圖斜率 = log b，縱截距皆與係數取 log 有關。', en: 'Log-log slope = n; semi-log slope = log b; vertical intercept equals log(coeff).' },
    formulas: [
      { label: { zh: '冪函數', en: 'Power law' }, expr: 'log y = n·log x + log k' },
      { label: { zh: '指數函數', en: 'Exponential' }, expr: 'log y = (log b)·x + log a' },
    ],
    steps: [
      { h: { zh: '1. 睇清橫軸與縱軸標籤', en: '1. Read axis labels first' }, body: { zh: '確定橫軸係 x 定 log_{B} x，以及對數底數 B 係 10, 2 定其他。', en: 'Check whether the x-axis is x or log_{B} x, and note base B.' } },
      { h: { zh: '2. 代回 Y = mX + c 反解', en: '2. Invert intercept with B^{c}' }, body: { zh: '縱截距 c = log_{B} k ⇒ k = B^{c}（唔係直接等於 c！）。', en: 'Intercept c = log_{B} k ⇒ k = B^{c} (never k = c).' } },
    ],
    examTips: { zh: ['注意對數底數：log₂ y 縱截距為 2 時，常數係 2² = 4！'], en: ['Mind the base: if log₂ y intercept is 2, then k = 2² = 4!'] },
    traps: { zh: ['將半對數圖嘅斜率直接當成底數 b，忘記取 10^{m} 或 B^{m}。'], en: ['Forgetting to exponentiate slope m to recover base b = B^{m}.'] },
  },
  s6: {
    title: { zh: '第 7 站：軌跡六型（條件 → 軌跡 → 方程）', en: 'Station 7: 6 Core Locus Types (Condition → Locus → Equation)' },
    subTypes: [
      {
        typeNo: 1,
        modes: ['circle', 'diameter'],
        presetId: 's6-circle',
        tag: { zh: 'MC 分辨題常客', en: 'MC Classic' },
        title: { zh: '圓（Circle）', en: 'Circle' },
        condition: { zh: 'PA = r（到定點 A 定距），或 ∠APB = 90°（見直角）。', en: 'PA = r (constant distance from fixed A), or ∠APB = 90°.' },
        result: { zh: '以 A 為圓心、半徑 r 的圓；或以 AB 為直徑的圓（剔除 A, B）。', en: 'Circle centred at A with radius r; or diameter AB (excluding endpoints A, B).' },
        formulas: [
          { label: { zh: '標準式', en: 'Standard form' }, expr: '(x − h)² + (y − k)² = r²' },
          { label: { zh: '直徑式', en: 'Diameter form' }, expr: '(x − x₁)(x − x₂) + (y − y₁)(y − y₂) = 0' },
        ],
        steps: [
          { h: { zh: '條件一：PA = r', en: 'Case 1: PA = r' }, body: { zh: '兩邊平方得 (x − h)² + (y − k)² = r²。展開時 x² 與 y² 係數相同且冇 xy 項。', en: 'Squaring gives (x − h)² + (y − k)² = r². Equal x², y² coefficients and no xy term.' } },
          { h: { zh: '條件二：∠APB = 90°', en: 'Case 2: ∠APB = 90°' }, body: { zh: '半圓上圓周角之逆定理：圓心 = AB 中點、半徑 = AB/2。', en: 'Converse of angle in semicircle: centre = midpoint of AB, radius = AB/2.' }, warn: { zh: '嚴格上 P ≠ A, B，否則 ∠APB 無定義！', en: 'Exclude endpoints A & B since ∠APB is undefined there!' } },
        ],
        examTips: { zh: ['2020 P2 Q25：兩線交點 A 為固定點，PA = 8 → 圓。', '2025 P2 Q25：AP = OA → 圓心係 A，半徑係 OA（唔係 O！）。', '2021 P2 Q25：PM = MN → 展開成一般式 x² + y² − 10x − 14y + 72 = 0。'], en: ['2020 P2 Q25: intersection point A is fixed, PA = 8 → circle.', '2025 P2 Q25: AP = OA → circle centred at A (not O!), radius OA.', '2021 P2 Q25: PM = MN → expand into general form.'] },
        traps: { zh: ['AP = OA 唔係垂直平分線！', '到直線定距係一對平行線（Type 2），唔係圓。', '∠APB = 90° 必須剔走 A, B 兩點。'], en: ['AP = OA is NOT a perpendicular bisector!', 'Fixed distance to a line gives 2 parallel lines (Type 2).', 'Exclude endpoints A and B for ∠APB = 90°.'] },
      },
      {
        typeNo: 2,
        modes: ['parallel'],
        presetId: 's6-parallel',
        tag: { zh: '兩側各一條', en: 'Both Sides' },
        title: { zh: '一對平行線（Pair of Parallel Lines）', en: 'A Pair of Parallel Lines' },
        condition: { zh: 'P 到固定直線 L 的垂直距離永遠等於 d（d > 0）。', en: 'Perpendicular distance from P to fixed line L equals constant d > 0.' },
        result: { zh: '與 L 平行、在 L 的兩側各一條，每條距 L 為 d（兩線間距 2d）。', en: 'Two parallel lines, one on each side of L at distance d (total gap 2d).' },
        formulas: [
          { label: { zh: '斜截式', en: 'Slope-intercept' }, expr: 'y = mx + c ± d√(1 + m²)' },
          { label: { zh: '鉛直線特例', en: 'Vertical L: x = h' }, expr: 'x = h ± d' },
        ],
        steps: [
          { h: { zh: '由絕對值拆出 ± 兩條線', en: 'Split absolute value into ±' }, body: { zh: '設 L: mx − y + c = 0，點到線距離 |mx − y + c|/√(1 + m²) = d，拆絕對值即得正負兩條平行線。', en: 'From |mx − y + c|/√(1 + m²) = d, removing absolute value gives both +d and −d parallel lines.' } },
          { h: { zh: '分辨口訣：Type 2 vs Type 3', en: 'Distinguish Type 2 vs Type 3' }, body: { zh: '一點一線定距離 → 兩邊各一條（2 條）；兩線等距取中間 → 只有一條中線（1 條）。', en: 'Fixed dist to 1 line → 2 lines (both sides). Equidistant from 2 parallel lines → 1 midline.' } },
        ],
        examTips: { zh: ['2019 P2 Q26：到 L: 5x − 7y − 14 = 0 垂直距離 = 3 → a pair of straight lines（D）。'], en: ['2019 P2 Q26: perp. distance 3 from 5x − 7y − 14 = 0 → a pair of straight lines (D).'] },
        traps: { zh: ['係「兩條」平行線，只有 d = 0 先會重合！', '唔好同 Type 3（兩平行線正中 1 條）倒轉。'], en: ['Always TWO lines unless d = 0.', 'Do not confuse with Type 3 (single midline between 2 parallel lines).'] },
      },
      {
        typeNo: 3,
        modes: ['midline'],
        presetId: 's6-midline',
        tag: { zh: '正中間 1 條', en: 'Midline (1 Line)' },
        title: { zh: '中線（Midline of Parallel Lines）', en: 'Midline Between Two Parallel Lines' },
        condition: { zh: 'P 到兩條平行線 L₁、L₂ 的垂直距離相等。', en: 'Perpendicular distance from P to L₁ equals perpendicular distance from P to L₂.' },
        result: { zh: '與 L₁、L₂ 平行、恰好位於正中間的唯一 1 條直線。', en: 'A single straight line parallel to and strictly midway between L₁ and L₂.' },
        formulas: [
          { label: { zh: '對齊後平均', en: 'Align then average' }, expr: 'ax + by + (c₁ + c₂)/2 = 0' },
        ],
        steps: [
          { h: { zh: '關鍵口訣：對齊係數，常數平均', en: 'Rule: Align coeffs, average constants' }, body: { zh: '先把兩線 x, y 係數化成相同，再取常數平均數。', en: 'Scale equations so x and y coefficients match identically, then average c₁ and c₂.' }, warn: { zh: '未對齊係數就直接平均常數係最常見失分位！', en: 'Averaging constants before aligning coefficients is the #1 mistake!' } },
          { h: { zh: '實戰示範（2018 P2 Q25）', en: 'Example (2018 P2 Q25)' }, body: { zh: 'L₁: 3x − y + 7 = 0 乘 4 → 12x − 4y + 28 = 0；與 L₂: 12x − 4y − 11 = 0 平均得 12x − 4y + 17/2 = 0 ⇒ 24x − 8y + 17 = 0。', en: 'Scale L₁ × 4 → 12x − 4y + 28 = 0; average with 12x − 4y − 11 = 0 → 24x − 8y + 17 = 0.' } },
        ],
        examTips: { zh: ['2014 P2 Q24、2018 P2 Q25、2023 P2 Q26（I & III 對，AB 不垂直於 Γ）。', '長題目：2012 P1 Q14（見「Paper 1 長題目 Demo」分頁）。'], en: ['2014 P2 Q24, 2018 P2 Q25, 2023 P2 Q26 (I & III only).', 'Long question: 2012 P1 Q14 (in Paper 1 tab).'] },
        traps: { zh: ['只有一條中線（唔係兩條）。', '若題目要求斜率或與截距連線關係，須檢查 AB 是否真垂直（2023 Q26 陷阱）。'], en: ['Only 1 midline (not a pair).', 'Verify slope products directly instead of assuming AB ⊥ Γ (2023 Q26 trap).'] },
      },
      {
        typeNo: 4,
        modes: ['bisector'],
        presetId: 's6-bisector',
        tag: { zh: '超常考 19 題', en: 'Ultra-High Yield' },
        title: { zh: '垂直平分線（Perpendicular Bisector）', en: 'Perpendicular Bisector' },
        condition: { zh: 'P 到兩固定點 A, B 等距（PA = PB）。', en: 'P is equidistant from two fixed points A and B (PA = PB).' },
        result: { zh: '線段 AB 的垂直平分線（垂直於 AB 並穿過 AB 中點 M）。', en: 'Perpendicular bisector of segment AB (⊥ AB through midpoint M).' },
        formulas: [
          { label: { zh: '一般式化簡', en: 'Simplified linear' }, expr: '2(x₂−x₁)x + 2(y₂−y₁)y + (x₁²+y₁²−x₂²−y₂²) = 0' },
        ],
        steps: [
          { h: { zh: '法一：距離公式（萬能）', en: 'Method 1: Distance formula' }, body: { zh: 'PA = PB 兩邊平方，x² 與 y² 必定相消，餘下直線方程。', en: 'Square PA = PB; x² and y² cancel cleanly leaving a linear equation.' } },
          { h: { zh: '法二：中點＋負倒數斜率（快）', en: 'Method 2: Midpoint + ⊥ slope' }, body: { zh: '先找中點 M，再取 m_{Γ} = −1/m_{AB} 用點斜式寫方程。AB 水平 → x = x_{M}；AB 鉛直 → y = y_{M}。', en: 'Use midpoint M and m_{Γ} = −1/m_{AB}. Horizontal AB → x = x_{M}; vertical AB → y = y_{M}.' }, warn: { zh: '遇到 AB 鉛直或水平切勿寫 −1/0！', en: 'Never write −1/0 for horizontal or vertical AB!' } },
        ],
        examTips: { zh: ['弦的垂直平分線必定穿過圓心（2017 P2 Q27）。', '長題目：2016 P1 Q10、2025 P1 Q13（已收錄於長題目分頁）。'], en: ['Perp. bisector of a chord ALWAYS passes through the centre (2017 P2 Q27).', 'Long questions: 2016 P1 Q10, 2025 P1 Q13 (in Paper 1 tab).'] },
        traps: { zh: ['PA = PB 軌跡是整條直線，唔止中點 M 一點！', '圓心在弦的垂平線上 ≠ 圓心在圓周上。'], en: ['Locus is the entire line, not just midpoint M.', 'Centre lies on the chord bisector, not on the circle itself.'] },
      },
      {
        typeNo: 5,
        modes: ['angle'],
        presetId: 's6-angle',
        tag: { zh: '2019 P1 出過', en: '2019 P1 Q17' },
        title: { zh: '角平分線（Angle Bisector）', en: 'Angle Bisector' },
        condition: { zh: 'P 到兩條相交直線 L₁、L₂ 垂直距離相等。', en: 'Perpendicular distances from P to two intersecting lines L₁ and L₂ are equal.' },
        result: { zh: '一對互相垂直、穿過交點的角平分線（若限 ∠OHK 則取內角 1 條）。', en: 'A pair of perpendicular angle bisectors through intersection (1 internal bisector for ∠OHK).' },
        formulas: [
          { label: { zh: '等距式', en: 'Equidistant eq.' }, expr: '|a₁x+b₁y+c₁|/√(a₁²+b₁²) = |a₂x+b₂y+c₂|/√(a₂²+b₂²)' },
          { label: { zh: '內切圓聯動', en: 'Incentre link' }, expr: 'p · r = 2a  (p = 周界, a = 面積)' },
        ],
        steps: [
          { h: { zh: '分清「兩條直線」與「單一角 ∠BAC」', en: 'Two lines vs single angle ∠BAC' }, body: { zh: '題目講 two intersecting lines → 一對互相垂直的線；講 ∠OHK → 該角的內部角平分線。', en: 'Two intersecting lines → pair of ⊥ lines. Specific angle ∠OHK → single internal bisector.' } },
          { h: { zh: '三角形內心聯動（2019 P1 Q17）', en: 'Incentre link (2019 P1 Q17)' }, body: { zh: '用 pr = 2a 求出內切圓半徑 r 與內心坐標 I，再由頂點 H 與 I 兩點求出角平分線方程 8x − y − 60 = 0。', en: 'Find inradius r and incentre I via pr = 2a, then write line HI: 8x − y − 60 = 0.' } },
        ],
        examTips: { zh: ['切換至第 9 站「2019 內心角平分線」預設可在畫布親手驗證 I(8, 4) 及 r = 4。'], en: ['Use Station 9 preset "2019 Incentre Bisector" to verify I(8, 4) and r = 4 live.'] },
        traps: { zh: ['角平分線唔係連接兩線中點。', '公式係 pr = 2a，切勿漏咗個 2！'], en: ['Not a midpoint connector; formula is pr = 2a (do not drop the 2!).'] },
      },
      {
        typeNo: 6,
        modes: ['parabola'],
        presetId: 's6-parabola',
        tag: { zh: '校內超常考', en: 'School Exam Hot' },
        title: { zh: '拋物線（Parabola）', en: 'Parabola' },
        condition: { zh: 'P 到固定點 A（焦點）的距離 = P 到定直線 L（準線）的垂直距離。', en: 'Distance PA to fixed focus A equals perpendicular distance from P to directrix L.' },
        result: { zh: '以 A 為焦點、L 為準線的拋物線（A 在 L 上方開口向上；下方開口向下）。', en: 'Parabola with focus A and directrix L (A above L → opens up; below → opens down).' },
        formulas: [
          { label: { zh: '頂點式', en: 'Vertex form' }, expr: 'y = (x − a)² / [2(b − k)] + (b + k)/2' },
          { label: { zh: '經典例題', en: 'Classic example' }, expr: 'A(8,3), y=−1 ⇒ y = (x−8)²/8 + 1' },
        ],
        steps: [
          { h: { zh: '1. 點對點用距離式，點對線用大減細', en: '1. Distance formula vs |y − k|' }, body: { zh: '√[(x−a)²+(y−b)²] = |y−k|，兩邊平方後 y² 項相消，直接解出 y 關於 x 的二次式。', en: 'Square √[(x−a)²+(y−b)²] = |y−k|; y² cancels leaving a clean quadratic in x.' } },
          { h: { zh: '2. 頂點與開口方向速檢', en: '2. Check vertex & opening' }, body: { zh: '對稱軸 x = a，頂點在焦點與準線垂足正中 V(a, (b+k)/2)。', en: 'Axis is x = a; vertex lies midway at V(a, (b+k)/2).' } },
        ],
        examTips: { zh: ['校內試常見變形：求與 y 軸交點及點到直線距離（見「長題目 Demo」第 5 題）。'], en: ['Common school exam follow-up: y-intercept & point-to-line distance (see Long Q5).'] },
        traps: { zh: ['距離係到準線 L 的「垂直」距離，唔係到 L 上任意一點。'], en: ['Distance must be perpendicular to L, not to an arbitrary point on L.'] },
      },
    ],
  },
  s7: {
    title: { zh: '第 8 站：圓方程三態、首項陷阱與切線', en: 'Station 8: Circles (3 States, Leading Coeff & Tangency)' },
    condition: { zh: '一般式 kx² + ky² + Dx + Ey + F = 0 或圓與直線聯立。', en: 'General form kx² + ky² + Dx + Ey + F = 0 or circle-line system.' },
    result: { zh: '先除 k 才求圓心 (−D/2, −E/2) 與 r²；Δ = 0 / d = r 即相切。', en: 'Divide by k first for centre (−D/2, −E/2) and r²; tangent when Δ = 0 / d = r.' },
    formulas: [
      { label: { zh: '半徑判別', en: 'Radius check' }, expr: 'r² = (D/2)² + (E/2)² − F' },
      { label: { zh: '切線距離', en: 'Tangent cond.' }, expr: 'd(centre, line) = r  (半徑 ⊥ 切線)' },
    ],
    steps: [
      { h: { zh: '1. 先全式除以首項係數 k', en: '1. Divide by leading coeff k first' }, body: { zh: '若為 2x² + 2y² − 8x + 12y − 10 = 0，先除 2 得 x² + y² − 4x + 6y − 5 = 0，再求圓心 (2, −3)。', en: 'Divide 2x² + 2y² − 8x + 12y − 10 = 0 by 2 before computing centre (2, −3).' }, warn: { zh: '未除 k 會令圓心坐標及半徑全部計錯！', en: 'Skipping division by k ruins centre and radius!' } },
      { h: { zh: '2. 區分實圓、點圓與虛圓', en: '2. Distinguish 3 radius states' }, body: { zh: 'r² > 0 實圓；r² = 0 退化成唯一實點（點圓）；r² < 0 虛圓（無實數軌跡）。', en: 'r² > 0 real circle; r² = 0 single point; r² < 0 no real locus.' } },
    ],
    examTips: { zh: ['垂直切線 x = ±r 冇斜率 m，必用圓心距離 d = r 判斷。', '外點兩切線 UV, UW 構成共圓四邊形 G, V, U, W，直徑為 GU（2024 P1 Q17）。'], en: ['Check vertical lines x = x₀ via distance d = r.', 'External tangents UV, UW yield concyclic G, V, U, W on diameter GU (2024 P1 Q17).'] },
    traps: { zh: ['誤稱 r² = 0 「完全冇圖」；漏考慮垂直切線。'], en: ['Do not say r² = 0 has no points — it is a single point circle!'] },
  },
  s8: {
    title: { zh: '第 9 站：三角形四心與歐拉線（初中銜接）', en: 'Station 9: Four Triangle Centres & Euler Line (KS3 Bridge)' },
    condition: { zh: '三條邊的垂平線 (O)、角平分線 (I)、中線 (G)、高線 (H)。', en: 'Perp. bisectors (O), angle bisectors (I), medians (G), altitudes (H).' },
    result: { zh: '鈍角三角形 O & H 出界；直角三角形 O 在斜邊中點、H 在直角頂點；等邊四心重合。', en: 'Obtuse: O & H outside; Right: O at hypotenuse midpoint, H at right vertex; Equilateral: all coincide.' },
    formulas: [
      { label: { zh: '重心公式', en: 'Centroid' }, expr: 'G = ((x₁+x₂+x₃)/3, (y₁+y₂+y₃)/3)' },
      { label: { zh: '內切圓', en: 'Inradius' }, expr: 'p · r = 2a' },
    ],
    steps: [
      { h: { zh: '1. 四心定義與軌跡連繫', en: '1. Connect centres to locus' }, body: { zh: '外心 O = 到三頂點等距（垂平線交點）；內心 I = 到三邊等距（角平分線交點）。', en: 'Circumcentre O is equidistant from vertices; incentre I is equidistant from sides.' } },
      { h: { zh: '2. 歐拉線共線關係', en: '2. Euler line collinearity' }, body: { zh: '任意非等邊三角形之 O, G, H 必定共線，且 OG : GH = 1 : 2。', en: 'For non-equilateral triangles, O, G, H are collinear with OG : GH = 1 : 2.' } },
    ],
    examTips: { zh: ['見到直角三角形題，先標示 O 在斜邊中點、H 在直角頂點，慳返一半時間。'], en: ['In right triangles, read O (hypotenuse midpoint) and H (right vertex) immediately.'] },
    traps: { zh: ['誤以為四心永遠都在三角形內部（忽略鈍角時 O, H 出界）。'], en: ['O and H fall outside obtuse triangles!'] },
  },
  s9: {
    title: { zh: '第 10 站：終幕知識星圖（跨課題溫習路線）', en: 'Station 10: Knowledge Star Map & Study Routes' },
    condition: { zh: '把聯立、直線、二次、變換、對數、軌跡、圓、四心串連。', en: 'Connecting simultaneous eqs, lines, quadratics, transforms, logs, locus, circles, and centres.' },
    result: { zh: '見到公開試新題，懂得由「題目條件」直接定位所屬方法與跨站橋樑。', en: 'Map any unseen exam condition directly to the right algebraic or geometric tool.' },
    formulas: [
      { label: { zh: '核心流程', en: 'Core flow' }, expr: '條件 (Condition) → 方程 (Equation) → 圖形 / 判定' },
    ],
    steps: [
      { h: { zh: 'R1–R5 跨課題溫習建議', en: 'R1–R5 route strategy' }, body: { zh: '選取任一路線卡查看高亮星軌，亦可點選任何節點重返對應實驗室實戰。', en: 'Pick any route chip to highlight exam-linked stations, then click nodes to jump back in.' } },
    ],
    examTips: { zh: ['考前先用「DSE 小測 → 成績診斷」找出較弱課題，再回對應站做拖點驗證。'], en: ['Use DSE Quiz → Diagnostic Report to spot weak stations, then revisit their live labs.'] },
    traps: { zh: ['只背單一公式唔識聯立前後問 (a) → (b)（例如用 (a) 的軌跡去 (b) 切圓或計面積）。'], en: ['Do not memorize isolated formulas — Part (a) locus usually feeds Part (b) circle/area.'] },
  },
};

export const TEACHER_HANDBOOK = {
  s0: {
    flow: [
      { t: '0–10 min', h: { zh: '情境引入', en: 'Hook' }, p: { zh: '拖動用量 x，先叫學生估邊個 Plan 平，再揭示打和點 (10 GB, $1000)。', en: 'Drag usage x; poll which plan is cheaper before revealing break-even (10 GB, $1000).' } },
      { t: '10–30 min', h: { zh: '平行與負數陷阱', en: 'Traps' }, p: { zh: '切換「平行方案」與「負數交點陷阱」，討論代數解 x = −5 為何不符 x ≥ 0。', en: 'Switch to Parallel and Negative x Trap; discuss why algebraic x = −5 fails domain x ≥ 0.' } },
      { t: '30–45 min', h: { zh: 'Exit Check', en: 'Exit Check' }, p: { zh: '要求學生自己改月費並寫出兩條直線方程與實際適用範圍。', en: 'Ask students to adjust base fee and write both equations with practical domain.' } },
    ],
    board: 'Plan A: y = 100x\nPlan B: y = 400 + 60x\n100x = 400 + 60x ⇒ x = 10, y = 1000\n必須檢驗實際定義域：x ≥ 0',
    traps: { zh: ['將負數代數解當成現實答案', '混淆斜率（每 GB 收費）與截距（月費）'], en: ['Accepting negative usage solutions', 'Confusing slope ($/GB) with y-intercept (base fee)'] },
    exits: [
      { q: 'Q1 · 變體', body: { zh: 'Plan A = 80x，Plan B = 400 + 80x 有無打和點？', en: 'Does 80x = 400 + 80x break even?' }, ans: { zh: '無（平行線）', en: 'None (parallel)' } },
      { q: 'Q2 · 陷阱', body: { zh: '交點 x = −5 在電訊收費題是否適用？', en: 'Is x = −5 valid for phone usage?' }, ans: { zh: '否（違反 x ≥ 0）', en: 'No (violates x ≥ 0)' } },
      { q: 'Q3 · 建模', body: { zh: 'x > 10 時邊個計劃平？', en: 'For x > 10, which plan is cheaper?' }, ans: { zh: 'Plan B', en: 'Plan B' } },
    ],
  },
  s1: {
    flow: [
      { t: '0–10 min', h: { zh: '一般式分類', en: 'Classification' }, p: { zh: '用模式 A/B/C 示範唯一交點、平行無解、重合無限解。', en: 'Compare unique, parallel, and coincident cases using Modes A–C.' } },
      { t: '10–30 min', h: { zh: '比例判準', en: 'Ratio Test' }, p: { zh: '比較 A₁/A₂、B₁/B₂ 與 C₁/C₂，強調平行與重合的分別。', en: 'Compare ratios A₁/A₂, B₁/B₂, and C₁/C₂.' } },
      { t: '30–45 min', h: { zh: '真題聯繫', en: 'DSE Link' }, p: { zh: '引導 2020 P2 Q25 先解聯立定點 A(0, 7/4)，預告軌跡站。', en: 'Preview 2020 P2 Q25 solving intersection A(0, 7/4) before locus.' } },
    ],
    board: 'Ax + By + C = 0\n唯一解：A₁B₂ ≠ A₂B₁\n平行無解：A₁/A₂ = B₁/B₂ ≠ C₁/C₂\n重合：A₁/A₂ = B₁/B₂ = C₁/C₂',
    traps: { zh: ['遇垂直線 x = x₀ 時亂套斜率 m', '漏查常數項比例，把重合誤認作平行'], en: ['Using slope m on vertical lines x = x₀', 'Forgetting C₁/C₂ when separating parallel vs coincident'] },
    exits: [
      { q: 'Q1 · 2020 P2 Q25', body: { zh: '9x+4y=7 與 9x−4y=−7 交點？', en: 'Intersection of 9x+4y=7 and 9x−4y=−7?' }, ans: { zh: '(0, 7/4)', en: '(0, 7/4)' } },
      { q: 'Q2 · 分類', body: { zh: '2x+4y=6 與 x+2y=3 幾多個解？', en: 'How many solutions for 2x+4y=6 and x+2y=3?' }, ans: { zh: '無限多解（重合）', en: 'Infinite (coincident)' } },
      { q: 'Q3 · 分類', body: { zh: 'x=2 與 y=−3 交點？', en: 'Intersection of x=2 and y=−3?' }, ans: { zh: '(2, −3)', en: '(2, −3)' } },
    ],
  },
  s2: {
    flow: [
      { t: '0–10 min', h: { zh: 'Rise / Run 與垂直', en: 'Slope & Perp.' }, p: { zh: '先切「只加負號陷阱」preset，問為何斜率 1/2 配 −1/2 並非 90°。', en: 'Show the Sign-Flip Trap preset and ask why 1/2 and −1/2 are not perpendicular.' } },
      { t: '10–30 min', h: { zh: '兩點式與垂線', en: '2-Point & Perp.' }, p: { zh: '切至兩點式 preset，拖動 P₁, P₂ 觀察 m₁m₂ = −1 與水平⊥垂直特例。', en: 'Drag P₁, P₂ to verify m₁m₂ = −1 and horizontal ⊥ vertical case.' } },
      { t: '30–45 min', h: { zh: '真題快練', en: 'DSE Practice' }, p: { zh: '口頭演練 2013 P2 Q24 中點＋負倒數斜率法。', en: 'Walk through 2013 P2 Q24 midpoint + negative reciprocal slope.' } },
    ],
    board: 'm = (y₂ − y₁) / (x₂ − x₁)\n垂直條件：m₁ · m₂ = −1  (兩線非垂直／水平時)\n特例：x = k  ⊥  y = c',
    traps: { zh: ['垂直斜率只加負號忘記取倒數', '以為所有垂直線都符合 m₁m₂ = −1（忘記 0 × undefined）'], en: ['Negating slope without reciprocating', 'Applying m₁m₂ = −1 to horizontal/vertical pairs'] },
    exits: [
      { q: 'Q1 · 斜率', body: { zh: 'm₁ = −3 嘅垂直線斜率？', en: 'Perpendicular slope to m₁ = −3?' }, ans: { zh: '1/3', en: '1/3' } },
      { q: 'Q2 · 2013 P2 Q24', body: { zh: 'A(2,5), B(4,−1) 中點？', en: 'Midpoint of A(2,5), B(4,−1)?' }, ans: { zh: '(3, 2)', en: '(3, 2)' } },
      { q: 'Q3 · 特例', body: { zh: '過 (3,5) 且垂直 x = 1 的直線？', en: 'Line through (3,5) perpendicular to x = 1?' }, ans: { zh: 'y = 5', en: 'y = 5' } },
    ],
  },
  s3: {
    flow: [
      { t: '0–12 min', h: { zh: '花園 PiP', en: 'Garden PiP' }, p: { zh: '拖動 x 看面積曲線，強調實際寬度必須 0 < x < 12。', en: 'Drag x in Garden PiP and enforce 0 < x < 12.' } },
      { t: '12–30 min', h: { zh: '配方法與 Δ', en: 'Vertex & Δ' }, p: { zh: '切換模式 B（頂點）與 C（判別式 Δ），按下「一鍵解析相切」。', en: 'Use Vertex and Δ modes; click Analytic Tangent (Δ = 0).' } },
      { t: '30–45 min', h: { zh: '2018 P1 Q18', en: 'DSE Link' }, p: { zh: '示範 3x² + 24x = 3(x + 4)² − 48 得頂點 Q(−4, −48)。', en: 'Complete the square for 3x² + 24x to vertex Q(−4, −48).' } },
    ],
    board: 'f(x) = 3x² + 24x = 3(x + 4)² − 48\n頂點 Q(−4, −48)\nΔ = b² − 4ac：>0 兩交點｜=0 相切｜<0 無實交點',
    traps: { zh: ['配方法正負號讀反 (x − h)²', '忽略 a = 0 退化成一次直線'], en: ['Flipping sign of h in (x − h)²', 'Ignoring degenerate a = 0 case'] },
    exits: [
      { q: 'Q1 · 頂點', body: { zh: 'y = 2(x − 3)² + 5 頂點？', en: 'Vertex of y = 2(x − 3)² + 5?' }, ans: { zh: '(3, 5)', en: '(3, 5)' } },
      { q: 'Q2 · 花園', body: { zh: '圍欄長 24m，最大面積？', en: 'Max area for 24m fence (3 sides)?' }, ans: { zh: '72 m² (x = 6)', en: '72 m² (x = 6)' } },
      { q: 'Q3 · Δ', body: { zh: '相切時判別式 Δ = ?', en: 'Discriminant Δ at tangency?' }, ans: { zh: 'Δ = 0', en: 'Δ = 0' } },
    ],
  },
  s4: {
    flow: [
      { t: '0–15 min', h: { zh: '非對稱曲線', en: 'Asymmetry' }, p: { zh: '選「非對稱函數」preset，拖 P 看水平放大與垂直放大分別。', en: 'Use Asymmetric preset to separate horizontal vs vertical scaling.' } },
      { t: '15–30 min', h: { zh: '變換次序', en: 'Order' }, p: { zh: '切換次序模式，示範「先平移後縮放」≠「先縮放後平移」。', en: 'Demonstrate non-commutativity of shift and scale.' } },
      { t: '30–45 min', h: { zh: '真題對照', en: 'DSE Link' }, p: { zh: '講解 2016 P1 Q18（平移＋反射）與 2017 P2 Q31（f(x/2) 放大 2 倍）。', en: 'Link 2016 P1 Q18 and 2017 P2 Q31 (horizontal stretch ×2).' } },
    ],
    board: 'y = a f(b(x − h)) + k\n點映射：P(x₀, y₀) → P′(h + x₀/b, a y₀ + k)\n口訣：括號內反做（÷b, +h），括號外順做（×a, +k）',
    traps: { zh: ['將 f(x/2) 誤作水平壓縮一半', '以為 f(x − 2) 向左移'], en: ['Treating f(x/2) as compression', 'Shifting f(x − 2) left instead of right'] },
    exits: [
      { q: 'Q1 · 2017 P2 Q31', body: { zh: 'g(x) = f(x/2) 係放大定縮小？', en: 'Is g(x) = f(x/2) stretch or compress?' }, ans: { zh: '水平放大 2 倍', en: 'Horiz. stretch ×2' } },
      { q: 'Q2 · 映射', body: { zh: '(2, 3) 經 y = 2f(x − 1) 變到？', en: '(2, 3) under y = 2f(x − 1)?' }, ans: { zh: '(3, 6)', en: '(3, 6)' } },
      { q: 'Q3 · 次序', body: { zh: '先上移 3 再垂直放大 2 倍的常數項？', en: 'Up 3 then scale y ×2 gives k = ?' }, ans: { zh: '+6', en: '+6' } },
    ],
  },
  s5: {
    flow: [
      { t: '0–15 min', h: { zh: '半對數 vs 雙對數', en: 'Semi vs Log-Log' }, p: { zh: '切換 Power / Exp 數據集，示範點樣用直線判斷公式形式。', en: 'Toggle power vs exponential datasets to identify linear plot type.' } },
      { t: '15–30 min', h: { zh: '底數與定義域', en: 'Base & Domain' }, p: { zh: '切 base 10 ↔ 2 並睇 x = 0 定義域保護警示。', en: 'Toggle base 10 ↔ 2 and highlight x = 0 domain guard.' } },
      { t: '30–45 min', h: { zh: '2014 P1 Q15', en: 'DSE Anchor' }, p: { zh: '板書換底：log₄ x 與 log₈ y 統一轉成 log₂。', en: 'Change both log₄ x and log₈ y into base 2.' } },
    ],
    board: 'y = k · aˣ  ⇒ log y = (log a)x + log k\ny = k · xⁿ  ⇒ log y = n log x + log k\n2014 P1 Q15：log₈ y = (−1/3)log₄ x + 1 ⇒ y = 8x^{−1/2}',
    traps: { zh: ['忘記統一 log₄ 與 log₈ 的底數', '忽略 log(x) 定義域 x > 0'], en: ['Mixing log bases 4 and 8 without converting', 'Ignoring x > 0 log domain'] },
    exits: [
      { q: 'Q1 · 類型', body: { zh: 'y = kxⁿ 應畫邊對坐標軸？', en: 'Which axes linearize y = kxⁿ?' }, ans: { zh: 'log y vs log x', en: 'log y vs log x' } },
      { q: 'Q2 · 定義域', body: { zh: 'log(x) 可唔可以代入 x = 0？', en: 'Is x = 0 valid in log(x)?' }, ans: { zh: '唔可以（x > 0）', en: 'No (x > 0)' } },
      { q: 'Q3 · 2014 P1 Q15', body: { zh: 'y 軸截距 log₈ y = 1 ⇒ 係數 k？', en: 'If log₈ y = 1 at x = 1, k = ?' }, ans: { zh: '8', en: '8' } },
    ],
  },
  s6: {
    flow: [
      { t: '0–5 min · Hook', h: { zh: '2015 P2 Q24 票選', en: 'Q24 Poll' }, p: { zh: '選「2015 P2 Q24」preset，先唔開完整軌跡，叫學生舉手投 A/B/C/D。問：「P 同 A、B 等距，即係 P 喺邊？」再揭曉垂直平分線。', en: 'Select 2015 P2 Q24 preset with full locus hidden; poll A/B/C/D before revealing the perp. bisector.' } },
      { t: '5–15 min · Lab', h: { zh: '拖 P 實驗', en: 'Drag P Lab' }, p: { zh: '叫學生上台拖 P，觀察 PA、PB 相等嘅點排成直線並穿過 AB 中點 M（直角記號），同時比較 k=2 Apollonius 圓。', en: 'Invite students to drag P until PA = PB, noting midpoint M and right angle; preview k=2 Apollonius circle.' } },
      { t: '15–25 min · Board', h: { zh: '代數對消推導', en: 'Blackboard Proof' }, p: { zh: '先叫學生自己展開 PA² = PB²，再開「代數對消步驟：開」，強調 x²、y² 兩邊對消剩低一次方程。', en: 'Have students expand PA² = PB² first, then toggle Algebra Steps ON to show x², y² cancellation.' } },
      { t: '25–33 min · Family', h: { zh: '4 大等距家族', en: 'DSE Families' }, p: { zh: '開啟「詞彙／12 條真題」，對比兩點（垂平線）、定點（圓）、兩線（角平分線）、兩平行線（中線）。', en: 'Open the 12 Verified DSE Locus Cards to contrast all 4 equidistant families.' } },
      { t: '33–40 min · DSE', h: { zh: '真題實戰', en: 'Past Papers' }, p: { zh: '快做 2016 P2 Q26（x = 2）及 2017 P2 Q27（k = −7）；拔尖班加做 2025 P1 Q13（面積 276）。', en: 'Drill 2016 P2 Q26 (x = 2) and 2017 P2 Q27 (k = −7); extension: 2025 P1 Q13 (area 276).' } },
      { t: '40–45 min · Exit', h: { zh: '3 分鐘檢測', en: 'Exit Ticket' }, p: { zh: '完成下方 3 題 Exit Ticket；預告第 8 站：圓方程 = 到一個定點固定距離。', en: 'Run the 3 Exit Ticket checks below; bridge to Circles (fixed distance from 1 point).' } },
    ],
    board: '條件：PA = PB   [A(2, 0), B(1, 5)]\n√[(x − 2)² + y²] = √[(x − 1)² + (y − 5)²]\nx² − 4x + 4 + y² = x² − 2x + 1 + y² − 10y + 25\n(x², y² 兩邊對消)\n−4x + 4 = −2x − 10y + 26\n2x − 10y + 22 = 0\n⇒ x − 5y + 11 = 0\n結論：等距兩點 ⇔ AB 的垂直平分線 (m_{AB} = −5, m_{⊥} = 1/5)',
    traps: {
      zh: [
        '以為 PA = PB 一定係圓：圓係「到一個定點固定距離」；PA = PB 係「到兩個定點等距」→ 垂直平分線。',
        '垂直平分線斜率：m_{AB} × m_{⊥} = −1（AB 斜率 −5 ⇒ 垂直線斜率 1/5）。',
        '忘記對消：兩邊平方後 x²、y² 必對消，剩低一次方程。',
        '弦的中垂線必過圓心（2017 P2 Q27 關鍵）。',
        'PA = 2PB 唔係直線：k = 1 先係直線；k ≠ 1 係圓（Apollonius）。',
      ],
      en: [
        'Confusing PA = PB (perp. bisector) with PA = r (circle).',
        'Forgetting negative reciprocal slope: m_{AB} = −5 ⇒ m_{⊥} = 1/5.',
        'Forgetting x² and y² cancel when squaring PA² = PB².',
        'Missing that the perp. bisector of a chord passes through the circle centre (2017 P2 Q27).',
        'Assuming PA = 2PB is a line: k = 1 is a line, k ≠ 1 is an Apollonius circle.',
      ],
    },
    exits: [
      { q: 'Q1 · 2013 P2 Q24', body: { zh: 'A(2, 5)、B(4, −1)，AP = BP。求軌跡方程。', en: 'A(2, 5), B(4, −1), AP = BP. Locus?' }, ans: { zh: 'x − 3y + 3 = 0', en: 'x − 3y + 3 = 0' } },
      { q: 'Q2 · 2016 P2 Q26', body: { zh: 'A(9, −2)、B(−1, 8)；C 在 x − 2y = 0 且 AC = BC，求 x。', en: 'A(9, −2), B(−1, 8); C on x − 2y = 0, AC = BC. x?' }, ans: { zh: 'B — x = 2', en: 'B — x = 2' } },
      { q: 'Q3 · 2017 P2 Q27', body: { zh: '圓 x²+y²−6x−4y−87=0 之弦垂平線 x+2y+k=0，求 k。', en: 'Chord perp. bisector x+2y+k=0 of x²+y²−6x−4y−87=0. k?' }, ans: { zh: 'B — k = −7', en: 'B — k = −7' } },
    ],
  },
  s7: {
    flow: [
      { t: '0–15 min', h: { zh: '一般式三態', en: '3 States' }, p: { zh: '先切「2x²+2y² 陷阱」，強調必須先除首項係數 k；再比對實圓／點圓／虛圓。', en: 'Show the 2x²+2y² trap first, then compare real, point, and empty circles.' } },
      { t: '15–30 min', h: { zh: '切線雙驗', en: 'Tangency' }, p: { zh: '展示垂直切線 x = 5 與外切線共圓 GU（2024 P1 Q17）。', en: 'Demo vertical tangent x = 5 and external tangent circumcircle GU.' } },
      { t: '30–45 min', h: { zh: '真題聯繫', en: 'DSE Drills' }, p: { zh: '對照 2017 P2 Q27（弦垂平線過圓心）及 2016 P1 Q10。', en: 'Connect 2017 P2 Q27 and 2016 P1 Q10.' } },
    ],
    board: '先除首項係數 k ⇒ x² + y² + Dx + Ey + F = 0\n圓心 (−D/2, −E/2)｜r² = (D/2)² + (E/2)² − F\nr² > 0 實圓｜r² = 0 點圓｜r² < 0 虛圓（無實數軌跡）',
    traps: { zh: ['忘記先除 k', '誤稱 r² = 0 「完全冇圖」', '漏查垂直切線 x = x₀'], en: ['Skipping division by k', 'Saying r² = 0 has no points', 'Forgetting vertical tangents'] },
    exits: [
      { q: 'Q1 · 係數', body: { zh: '2x²+2y²−8x+12y−10=0 圓心？', en: 'Centre of 2x²+2y²−8x+12y−10=0?' }, ans: { zh: '(2, −3)', en: '(2, −3)' } },
      { q: 'Q2 · 三態', body: { zh: 'r² = 0 屬於邊一種？', en: 'What is r² = 0?' }, ans: { zh: '點圓（1 個實點）', en: 'Point circle (1 point)' } },
      { q: 'Q3 · 2024 P1 Q17', body: { zh: '外切線共圓 G,V,U,W 直徑？', en: 'Diameter of concyclic G,V,U,W?' }, ans: { zh: 'GU', en: 'GU' } },
    ],
  },
  s8: {
    flow: [
      { t: '0–15 min', h: { zh: '四心定義與作圖', en: 'Constructions' }, p: { zh: '用顏色與虛實線區分 O（垂平）、I（角平分）、G（中線）、H（高線）。', en: 'Distinguish O, I, G, H using step-by-step construction mode.' } },
      { t: '15–30 min', h: { zh: '鈍角與等邊特例', en: 'Obtuse / Equil.' }, p: { zh: '切「鈍角 △」觀察 O 與 H 同時飛出三角形外；再比對等邊四心重合。', en: 'Show O & H moving outside obtuse triangles, and all 4 coinciding when equilateral.' } },
      { t: '30–45 min', h: { zh: '內心與歐拉線', en: 'Incentre & Euler' }, p: { zh: '結合 2019 P1 Q17（pr = 2a）及歐拉線 OG : GH = 1 : 2。', en: 'Verify 2019 P1 Q17 (pr = 2a) and Euler ratio OG : GH = 1 : 2.' } },
    ],
    board: 'O 外心：垂平線交點（到三頂點等距）\nI 內心：角平分線交點（到三邊等距，pr = 2a）\nG 重心：中線交點（2 : 1）\nH 垂心：高線交點\n歐拉線：H = 3G − 2O（非等邊時共線）',
    traps: { zh: ['誤以為 O、H 永遠在 △ 內', '混淆外心 O 與內心 I 的等距對象'], en: ['Thinking O and H stay inside obtuse triangles', 'Mixing up vertex vs side equidistance for O vs I'] },
    exits: [
      { q: 'Q1 · 鈍角', body: { zh: '鈍角三角形邊兩心出界？', en: 'Which centres exit an obtuse triangle?' }, ans: { zh: 'O 外心 & H 垂心', en: 'O and H' } },
      { q: 'Q2 · 2019 P1 Q17', body: { zh: 'p = 42, 面積 = 84 ⇒ r = ?', en: 'p = 42, area = 84 ⇒ inradius r?' }, ans: { zh: 'r = 4', en: 'r = 4' } },
      { q: 'Q3 · 直角', body: { zh: '直角三角形 O 喺邊？', en: 'Where is O in a right triangle?' }, ans: { zh: '斜邊中點', en: 'Hypotenuse midpoint' } },
    ],
  },
  s9: {
    flow: [
      { t: '0–15 min', h: { zh: '知識脈絡回顧', en: 'Map Review' }, p: { zh: '用 R1–R5 溫習路線卡高亮對應站點，解釋「條件 → 方程 → 圖形」。', en: 'Highlight routes R1–R5 across the warm-gold journey rail.' } },
      { t: '15–35 min', h: { zh: '小測診斷', en: 'Quiz Diagnostic' }, p: { zh: '開啟「DSE 小測 (24+5) → 成績診斷」，針對錯題跳回對應實驗室。', en: 'Use DSE Quiz Diagnostic Report to target weak stations.' } },
      { t: '35–45 min', h: { zh: '課後任務', en: 'Homework' }, p: { zh: '指派 2017 P2 Q27 與 2025 P1 Q13 作為跨站綜合練習。', en: 'Assign 2017 P2 Q27 and 2025 P1 Q13 as synthesis practice.' } },
    ],
    board: '聯立 (搵交點) → 直線 (斜率/垂直) → 二次 (配方/Δ) → 變換 (映射)\n→ 對數 (換軸) → 軌跡 (6 大條件) → 圓 (三態/切線) → 四心 (O/I/G/H)',
    traps: { zh: ['孤立溫習單一公式，忽略 (a) 軌跡餵 (b) 圓／面積的跨站結構'], en: ['Studying formulas in isolation without seeing (a)→(b) cross-topic links'] },
    exits: [
      { q: 'Q1 · 路線', body: { zh: '「弦垂平線必過圓心」連接邊兩站？', en: 'Which stations link via chord perp. bisector?' }, ans: { zh: '軌跡 ↔ 圓方程', en: 'Locus ↔ Circle' } },
      { q: 'Q2 · 路線', body: { zh: '「配方」同時用於邊兩站？', en: 'Which two stations reuse completing the square?' }, ans: { zh: '二次頂點 & 圓方程', en: 'Quadratics & Circles' } },
      { q: 'Q3 · 溫習', body: { zh: '如何快速定位弱項？', en: 'How to quickly find weak topics?' }, ans: { zh: 'DSE 小測 → 成績診斷', en: 'Quiz → Diagnostic' } },
    ],
  },
};

export function getTeacherCue(sceneId, beatIdx = 0, st = {}, lang = 'zh') {
  const en = lang === 'en';
  if (sceneId === 's6') {
    if (st && st.activePreset === 's6-dse2015') {
      return en
        ? 'Pause before toggling Full Locus ON — poll A/B/C/D! Ask: why is PA = PB a straight line (perp. bisector), NOT a circle on diameter AB?'
        : '揭曉前先暫停叫學生舉手投 A/B/C/D：問「點解 PA = PB 係垂直平分線，而唔係以 AB 為直徑嘅圓？」再撳「代數對消步驟：開」。';
    }
    if (st && st.mode === 'apollonius') {
      return en
        ? 'Drag k from 2 → 1 and ask: why does the Apollonius circle expand into a straight line right at k = 1?'
        : '將比值 k 由 2 拖去 1，追問學生：「點解 k = 1 嗰刻圓會瞬間拉直成垂直平分線，而 k ≠ 1 先係圓？」';
    }
    if (st && st.mode === 'diameter') {
      return en
        ? 'Drag P right onto endpoint A or B — ask students why ∠APB is undefined there (excluded endpoints).'
        : '將 P 拖去端點 A 或 B，問學生點解呢兩點唔屬於軌跡（∠APB 無定義，必須畫空心排除）！';
    }
    return en
      ? 'Ask students to identify which "equidistant" condition is active (2 pts, 1 pt, 2 lines, or parallel lines) before showing the equation.'
      : '顯示方程前先問學生：今題屬於邊種「等距」條件？（兩定點／一定點／兩相交線／兩平行線）';
  }
  const hb = TEACHER_HANDBOOK[sceneId] || TEACHER_HANDBOOK.s0;
  const seg = hb.flow[Math.min(hb.flow.length - 1, Math.max(0, beatIdx % hb.flow.length))];
  return seg ? (seg.p[en ? 'en' : 'zh'] || seg.p.zh) : '';
}

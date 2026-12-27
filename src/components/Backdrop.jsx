import { memo, useState } from 'react';

// The moving background: a sky, rolling green hills, a lighthouse, drifting
// clouds and bubbles floating up. `sky` (color) and `sink` (how far the hills
// drop out of the way) can change per phase without restarting the motion.
function Backdrop({ bubbles = 40, sky = 'ink', sink = '0%', className = '' }) {
  const [dots] = useState(() => Array.from({ length: bubbles }, (_, i) => makeBubble(i)));
  return (
    <div className={`backdrop ${className}`} data-sky={sky} style={{ '--sink': sink }} aria-hidden="true">
      <div className="sky-right" />
      <svg className="absolute inset-x-0 top-0 h-[60%] w-full" viewBox="0 0 1600 600" preserveAspectRatio="xMidYMin slice">
        {SPARKLES.map(([x, y, r], i) => (
          <path key={i} d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} fill="#fff" opacity="0.5" />
        ))}
      </svg>
      {CLOUDS.map(([top, width, speed, delay], i) => (
        <svg key={i} className="cloud" viewBox="0 0 200 80" style={{ top, width, animationDuration: speed, animationDelay: delay }}>
          <path d="M30 70Q4 70 8 50Q12 32 36 36Q42 10 72 14Q96 0 118 20Q146 8 160 34Q194 32 192 56Q190 72 166 70Z" fill="#fff" />
        </svg>
      ))}
      <svg className="hills" viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice">
        <path d={FAR_BUSHES} fill="#06291d" opacity="0.45" />
        <path d="M0 262Q220 190 470 236T930 222T1330 206T1600 236V400H0Z" fill="#fff" opacity="0.16" />
        <Lighthouse />
        <Tree x={120} y={262} s={0.9} /><Tree x={196} y={272} s={0.65} />
        <Tree x={640} y={252} s={0.6} /><Tree x={700} y={256} s={0.8} />
        <Tree x={1400} y={254} s={0.8} /><Tree x={1200} y={258} s={0.65} />
        <path d="M0 330Q260 270 560 318T1080 316T1600 302V400H0Z" fill="#bfe8d2" />
        <path d="M0 366Q300 330 620 362T1180 356T1600 350V400H0Z" fill="#8fd6b0" />
      </svg>
      {dots.map((style, i) => <i key={i} className="bubble" style={style} />)}
    </div>
  );
}

export default memo(Backdrop);

function makeBubble() {
  const near = Math.random(); // nearer bubbles are bigger and faster
  return {
    left: `${Math.random() * 104 - 2}%`,
    width: `${6 + near * 16}px`,
    opacity: 0.25 + near * 0.45,
    animationDuration: `${22 - near * 10}s`,
    animationDelay: `${-Math.random() * 22}s`,
    '--sway': `${Math.random() * 120 - 60}px`,
    '--rest': `${Math.random() * 90}%`,
  };
}

// Fixed "random" spots, so they don't jump between screens.
const SPARKLES = Array.from({ length: 26 }, (_, i) => [(i * 397) % 1600, 30 + ((i * 151) % 480), 4 + (i % 3) * 2]);
const CLOUDS = [['8%', '16%', '95s', '-20s'], ['22%', '11%', '130s', '-75s'], ['4%', '9%', '160s', '-120s']];

const FAR_BUSHES = (() => {
  let d = 'M0 400V236';
  for (let x = 0, i = 0; x < 1600; i++) {
    const r = 26 + ((i * 17) % 22);
    const ground = 240 - 24 * Math.sin(x / 230);
    d += `L${x} ${ground}A${r} ${r} 0 0 1 ${x + r * 1.6} ${ground}`;
    x += r * 1.4;
  }
  return `${d}L1600 400Z`;
})();

function Tree({ x, y, s }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} strokeLinejoin="round">
      <path d="M-7 -10h14v34h-14z" fill="#6b4630" stroke="#0b1626" strokeWidth="6" />
      <circle cx="0" cy="-58" r="50" fill="#2aa36a" stroke="#0b1626" strokeWidth="7" />
      <path d="M-30 -78q10 -14 26 -16" fill="none" stroke="#8fd6b0" strokeWidth="8" strokeLinecap="round" />
    </g>
  );
}

function Lighthouse() {
  return (
    <g transform="translate(1486 64)" strokeLinejoin="round" stroke="#0b1626" strokeWidth="7">
      <path d="M18 60L28 176H82L92 60Z" fill="#fff" />
      <path d="M21 94H89L87 120H23ZM25 146H85L83 170H27Z" fill="#2f80e4" strokeWidth="0" />
      <path d="M18 60L28 176H82L92 60Z" fill="none" />
      <path d="M26 30H84V60H26Z" fill="#f2c14e" />
      <path d="M14 30L55 2L96 30Z" fill="#2f80e4" />
      <path d="M10 60H100V68H10Z" fill="#0b1626" />
      <path d="M44 140h22v36h-22z" fill="#0b1626" />
    </g>
  );
}

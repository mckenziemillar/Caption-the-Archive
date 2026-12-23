import { memo, useState } from 'react';

// The moving background: night sky, hills, a cabin, and falling snow.
// `sky` (color) and `sink` (how far the hills drop out of the way) can change per phase without restarting the snow.
function Snowscape({ flakes = 60, sky = 'ink', sink = '0%', className = '' }) {
  const [snow] = useState(() => Array.from({ length: flakes }, (_, i) => makeFlake(i)));
  return (
    <div className={`snowscape ${className}`} data-sky={sky} style={{ '--sink': sink }} aria-hidden="true">
      <div className="sky-right" />
      <svg className="absolute inset-x-0 top-0 h-[60%] w-full" viewBox="0 0 1600 600" preserveAspectRatio="xMidYMin slice">
        {STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity="0.55" />)}
      </svg>
      <svg className="hills" viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice">
        {/* far forest */}
        <path d={FAR_TREES} fill="#0a0a0a" opacity="0.32" />
        {/* middle hill, lit by the snow */}
        <path d="M0 262Q220 190 470 236T930 222T1330 206T1600 236V400H0Z" fill="#fff" opacity="0.3" />
        <Cabin />
        <Tree x={120} y={262} s={0.9} /><Tree x={196} y={272} s={0.65} />
        <Tree x={640} y={252} s={0.6} /><Tree x={700} y={256} s={0.8} />
        <Tree x={1440} y={250} s={0.95} /><Tree x={1370} y={256} s={0.65} />
        {/* front hill */}
        <path d="M0 330Q260 270 560 318T1080 316T1600 302V400H0Z" fill="#fff" />
        <path d="M0 366Q300 330 620 362T1180 356T1600 350V400H0Z" fill="#d5e2dc" />
      </svg>
      {snow.map(({ star, ...style }, i) => <i key={i} className={star ? 'flake star' : 'flake'} style={style} />)}
    </div>
  );
}

export default memo(Snowscape);

function makeFlake(i) {
  const star = i % 3 === 0;
  const near = Math.random(); // nearer flakes are bigger and faster
  return {
    star,
    left: `${Math.random() * 104 - 2}%`,
    width: `${star ? 12 + near * 18 : 3 + near * 7}px`,
    opacity: 0.35 + near * 0.45,
    animationDuration: `${17 - near * 9}s`,
    animationDelay: `${-Math.random() * 17}s`,
    '--sway': `${Math.random() * 160 - 60}px`,
    '--spin': `${Math.random() * 500 - 250}deg`,
    '--rest': `${Math.random() * 90}%`,
  };
}

// Fixed "random" spots, so the stars don't jump between screens.
const STARS = Array.from({ length: 46 }, (_, i) => [(i * 397) % 1600, (i * 151) % 520, 1.5 + (i % 3)]);

const FAR_TREES = (() => {
  let d = 'M0 400V230';
  for (let x = 0, i = 0; x < 1600; i++) {
    const w = 34 + ((i * 17) % 26);
    const h = 60 + ((i * 37) % 64);
    const ground = 236 - 26 * Math.sin(x / 230);
    d += `L${x + w * 0.15} ${ground}L${x + w / 2} ${ground - h}L${x + w * 0.85} ${ground}`;
    x += w * 0.8;
  }
  return `${d}L1600 400Z`;
})();

function Tree({ x, y, s }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} strokeLinejoin="round">
      <path d="M-7 0h14v24h-14z" fill="#0a0a0a" />
      <path d="M0 -130L34 -82H20L46 -40H28L58 6H-58L-28 -40H-46L-20 -82H-34Z" fill="#12502b" stroke="#0a0a0a" strokeWidth="7" />
      <path d="M0 -130L34 -82Q22 -74 12 -84Q0 -72 -12 -84Q-22 -74 -34 -82Z M-23 -76L-46 -40Q-32 -30 -18 -42Q0 -28 18 -42Q32 -30 46 -40L23 -76Q0 -62 -23 -76Z M-30 -34L-58 6Q-40 16 -22 2Q0 18 22 2Q40 16 58 6L30 -34Q0 -18 -30 -34Z" fill="#fff" />
    </g>
  );
}

function Cabin() {
  return (
    <g transform="translate(1130 178)" strokeLinejoin="round">
      <path d="M104 -44h22v40h-22z" fill="#a3203f" stroke="#0a0a0a" strokeWidth="6" />
      <path d="M99 -54h32v12h-32z" fill="#fff" stroke="#0a0a0a" strokeWidth="5" />
      <path d="M4 10h142v76H4z" fill="#560c1f" stroke="#0a0a0a" strokeWidth="7" />
      <path d="M22 30h32v28h-32z M96 30h32v28h-32z" fill="#f2c14e" stroke="#0a0a0a" strokeWidth="6" />
      <path d="M38 30v28M22 44h32M112 30v28M96 44h32" stroke="#0a0a0a" strokeWidth="4" />
      <path d="M62 34h26v52h-26z" fill="#0a0a0a" />
      <path d="M75 -50L166 14Q156 30 142 18Q128 30 114 18Q96 32 78 18Q60 32 44 18Q28 30 14 18Q-4 30 -16 14Z" fill="#fff" stroke="#0a0a0a" strokeWidth="7" />
    </g>
  );
}

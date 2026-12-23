import { useId } from 'react';

// The cast: 12 Christmas icons, plus 8 recolored versions, so all 20 seats differ.
// Each is drawn in a 120 x 140 box, sitting on the bottom edge, with a face that
// changes with the mood. A white sticker edge keeps them readable on any background.
const LINE = '#2b2626';
const RED = '#d9443f';
const GREEN = '#4caf7a';
const TAN = '#d4914f';
const GOLD = '#f2c14e';
const BROWN = '#6b4630';
const SKINS = ['#f5b2a8', '#9a6240'];

const outline = { stroke: LINE, strokeWidth: 7 };

function Ornament({ main, band }) {
  const id = useId();
  return (
    <>
      <circle cx="60" cy="10" r="6" fill="none" {...outline} strokeWidth="5" />
      <rect x="49" y="15" width="22" height="16" rx="2" fill={GOLD} {...outline} />
      <clipPath id={id}><circle cx="60" cy="80" r="46" /></clipPath>
      <circle cx="60" cy="80" r="46" fill={main} />
      <g clipPath={`url(#${id})`}>
        <path d="M8 84Q34 70 60 84T112 84V108Q86 122 60 108T8 108Z" fill={band} />
        <path d="M8 84Q34 70 60 84T112 84M8 108Q34 122 60 108T112 108" fill="none" {...outline} />
      </g>
      <circle cx="60" cy="80" r="46" fill="none" {...outline} />
    </>
  );
}

const LEAF = 'M0 0Q-3.2 -4.3 -11.3 -8.6Q-8.0 -15.7 -19.3 -22.7Q-9.1 -29.7 -16.1 -36.7Q-4.5 -45.4 0.0 -54.0Q4.5 -45.4 16.1 -36.7Q9.1 -29.7 19.3 -22.7Q8.0 -15.7 11.3 -8.6Q3.2 -4.3 0.0 0.0Z';

function Holly({ berry }) {
  return (
    <>
      {[0, 118, 242].map((turn) => (
        <g key={turn} transform={`translate(60 82) rotate(${turn}) translate(0 -9)`}>
          <path d={LEAF} fill={GREEN} {...outline} />
          <path d="M0 -2V-38" {...outline} strokeWidth="4.5" />
        </g>
      ))}
      <circle cx="47" cy="72" r="10" fill={berry} {...outline} />
      <circle cx="73" cy="72" r="10" fill={berry} {...outline} />
      <circle cx="60" cy="88" r="17" fill={berry} {...outline} />
    </>
  );
}

function Santa({ skin }) {
  return (
    <>
      <path d="M24 46Q28 8 66 8Q98 10 104 40L92 48Z" fill={RED} {...outline} />
      <circle cx="104" cy="44" r="9" fill="#fff" {...outline} />
      <path d="M30 52H90V72Q60 86 30 72Z" fill={skin} {...outline} />
      <rect x="20" y="38" width="80" height="16" rx="8" fill="#fff" {...outline} />
      <path
        d="M26 62Q18 74 22 86Q16 98 26 106Q28 120 42 120Q50 130 60 126Q70 130 78 120Q92 120 94 106Q104 98 98 86Q102 74 94 62Q88 76 78 74Q70 70 60 76Q50 70 42 74Q32 76 26 62Z"
        fill="#fff" {...outline}
      />
      <circle cx="60" cy="75" r="7" fill={RED} {...outline} strokeWidth="5" />
    </>
  );
}

function Gingerbread({ buttons, bowTie }) {
  const limbs = 'M60 34L60 82M60 62L22 56M60 62L98 56M58 80L36 110M62 80L84 110';
  return (
    <>
      <circle cx="60" cy="32" r="24.5" fill={LINE} />
      <path d={limbs} stroke={LINE} strokeWidth="36" />
      <circle cx="60" cy="32" r="21" fill={TAN} />
      <path d={limbs} stroke={TAN} strokeWidth="29" />
      <path d="M26 48q4 8 0 16M94 48q-4 8 0 16M30 104q7 6 14 2M90 104q-7 6 -14 2" fill="none" stroke="#fff" strokeWidth="4.5" />
      <circle cx="60" cy="68" r="4.5" fill={buttons} />
      <circle cx="60" cy="82" r="4.5" fill={buttons} />
      {bowTie && <path d="M60 54L46 47V61ZM60 54L74 47V61Z" fill={GREEN} {...outline} strokeWidth="4" />}
    </>
  );
}

function Cookie() {
  return (
    <>
      <path d="M47.6 29.6A48 48 0 1 1 13.6 63.6A11 11 0 0 0 22 48A11 11 0 0 0 34 38A11 11 0 0 0 47.6 29.6Z" fill={TAN} {...outline} />
      {[[88, 58], [96, 88], [76, 108], [44, 106], [30, 86], [70, 46]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="5" fill={BROWN} />
      ))}
    </>
  );
}

function CandyCane({ stripe }) {
  const cane = 'M52 124L74 52A19 19 0 1 0 37 52L37 58';
  return (
    <>
      <path d={cane} fill="none" stroke={LINE} strokeWidth="31" />
      <path d={cane} fill="none" stroke="#fff" strokeWidth="24" />
      <path d={cane} fill="none" stroke={stripe} strokeWidth="24" strokeLinecap="butt" strokeDasharray="8 9" />
      <ellipse cx="62" cy="91" rx="13" ry="12" fill="#fff" transform="rotate(17 62 91)" />
    </>
  );
}

function Stocking({ leg, patches }) {
  return (
    <>
      <path d="M36 34H82V86Q82 112 60 118L38 122Q18 124 16 106Q16 92 30 88Q36 86 36 78Z" fill={leg} {...outline} />
      <path d="M30 88Q16 92 16 106Q18 124 38 122Q46 104 30 88Z" fill={patches} {...outline} />
      <path d="M82 82Q82 112 60 118Q62 96 82 82Z" fill={patches} {...outline} />
      <rect x="28" y="16" width="60" height="20" rx="6" fill="#fff" {...outline} transform="rotate(-4 58 26)" />
    </>
  );
}

function Tree({ bauble, star }) {
  return (
    <>
      <rect x="52" y="98" width="16" height="26" fill={BROWN} {...outline} />
      <path d="M60 10L84 40H74L96 70H84L106 100H14L36 70H24L46 40H36Z" fill={GREEN} {...outline} />
      {[[60, 30], [38, 60], [80, 54], [40, 90], [82, 90], [60, 93]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="4.5" fill={bauble} />
      ))}
      {star && (
        <path d="M60 -6l5 10 11 1.5-8 7.5 2 11-10-5.5-10 5.5 2-11-8-7.5 11-1.5z" fill={GOLD} {...outline} strokeWidth="5" />
      )}
    </>
  );
}

function Gift({ box, ribbon }) {
  return (
    <>
      <path d="M60 46C52 28 30 22 32 36C33 44 48 46 60 46ZM60 46C68 28 90 22 88 36C87 44 72 46 60 46Z" fill="none" {...outline} />
      <rect x="20" y="62" width="80" height="62" fill={box} {...outline} />
      <rect x="14" y="44" width="92" height="20" fill={box} {...outline} />
      <rect x="52" y="44" width="16" height="80" fill={ribbon} {...outline} />
    </>
  );
}

function Wreath() {
  const berries = [180, 212, 148, 0, 328, 32].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [60 + 37 * Math.cos(a), 68 + 37 * Math.sin(a)];
  });
  return (
    <>
      <circle cx="60" cy="68" r="37" fill="none" stroke={LINE} strokeWidth="33" />
      <circle cx="60" cy="68" r="37" fill="none" stroke={GREEN} strokeWidth="26" />
      {berries.map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.5" fill={RED} />)}
      <path d="M58 110L28 96Q18 110 28 126ZM62 110L92 96Q102 110 92 126Z" fill={RED} {...outline} />
      <rect x="51" y="99" width="18" height="22" rx="6" fill={RED} {...outline} />
    </>
  );
}

function Champagne() {
  const id = useId();
  const bowl = 'M40 14H80L77 76Q74 94 60 94Q46 94 43 76Z';
  return (
    <>
      <clipPath id={id}><path d={bowl} /></clipPath>
      <path d={bowl} fill="#d7f0f4" />
      <rect x="30" y="34" width="60" height="70" fill="#f7d774" clipPath={`url(#${id})`} />
      <path d="M40 34H80" {...outline} strokeWidth="5" clipPath={`url(#${id})`} />
      <circle cx="70" cy="80" r="3.5" fill="#fff" />
      <circle cx="66" cy="88" r="2.5" fill="#fff" />
      <path d={bowl} fill="none" {...outline} />
      <path d="M60 94V122M40 124H80" fill="none" {...outline} />
    </>
  );
}

function Snowman({ hat, scarf }) {
  return (
    <>
      <path d="M98 58V128" {...outline} />
      <path d="M88 36H108L106 58H90Z" fill={TAN} {...outline} />
      <path d="M95 40V54M101 40V54" {...outline} strokeWidth="4" />
      <circle cx="52" cy="96" r="30" fill="#fff" {...outline} />
      <circle cx="52" cy="48" r="19" fill="#fff" {...outline} />
      {scarf && <path d="M34 64Q52 72 70 64L72 72Q52 82 32 72ZM56 74L66 72L68 92L58 92Z" fill={scarf} {...outline} strokeWidth="5" />}
      <rect x="40" y="8" width="24" height="24" fill={hat} {...outline} />
      <path d="M32 32H72" {...outline} />
      <circle cx="52" cy="90" r="4.5" fill={RED} />
      <circle cx="52" cy="104" r="4.5" fill={RED} />
    </>
  );
}

// art, then where the face goes: [x, y, scale, mouth drop, eye spread]
const CAST = [
  { art: <Ornament main={RED} band={GREEN} />, face: [60, 58, 1] },
  { art: <Holly berry={RED} />, face: [60, 86, 0.7] },
  { art: <Santa skin={SKINS[0]} />, face: [60, 63, 0.9, 30] },
  { art: <Gingerbread buttons={GREEN} />, face: [60, 29, 0.85] },
  { art: <Cookie />, face: [58, 74, 1.1] },
  { art: <CandyCane stripe={RED} />, face: [62, 88, 0.6] },
  { art: <Stocking leg={RED} patches={GREEN} />, face: [58, 58, 1] },
  { art: <Tree bauble={RED} />, face: [60, 67, 0.95] },
  { art: <Gift box={RED} ribbon={GREEN} />, face: [60, 84, 1, 11, 1.6] },
  { art: <Wreath />, face: [60, 29, 0.8, 8] },
  { art: <Champagne />, face: [60, 56, 0.8] },
  { art: <Snowman hat="#2e3440" />, face: [52, 47, 0.85] },
  // the recolored eight
  { art: <Ornament main={GREEN} band={RED} />, face: [60, 58, 1] },
  { art: <Stocking leg={GREEN} patches={RED} />, face: [58, 58, 1] },
  { art: <Gift box={GREEN} ribbon={RED} />, face: [60, 84, 1, 11, 1.6] },
  { art: <CandyCane stripe={GREEN} />, face: [62, 88, 0.6] },
  { art: <Tree bauble={GOLD} star />, face: [60, 67, 0.95] },
  { art: <Santa skin={SKINS[1]} />, face: [60, 63, 0.9, 30] },
  { art: <Snowman hat={RED} scarf={GREEN} />, face: [52, 47, 0.85] },
  { art: <Gingerbread buttons={RED} bowTie />, face: [60, 29, 0.85] },
];

// Drawn around (0, 0) at scale 1, then moved into place.
function Face({ mood, drop = 9, spread = 1 }) {
  const gap = 9 * spread;
  const line = { fill: 'none', stroke: LINE, strokeWidth: 3.2 };
  const dots = (dy = 0) => (
    <g className="blinking">
      <circle cx={-gap} cy={dy} r="3.6" fill={LINE} />
      <circle cx={gap} cy={dy} r="3.6" fill={LINE} />
    </g>
  );
  switch (mood) {
    case 'asleep':
      return (
        <>
          <path d={`M${-gap - 4} -1q4 4 8 0M${gap - 4} -1q4 4 8 0`} {...line} />
          <circle cx="0" cy={drop} r="2.6" fill={LINE} />
        </>
      );
    case 'busy':
      return (
        <>
          {dots(2.5)}
          <path d={`M-5 ${drop + 1}q2.5 -3 5 0t5 0`} {...line} />
        </>
      );
    case 'happy':
      return (
        <>
          <path d={`M${-gap - 4} 1.5q4 -6 8 0M${gap - 4} 1.5q4 -6 8 0`} {...line} />
          <path d={`M-7 ${drop - 2}h14q0 8 -7 8t-7 -8z`} fill={LINE} {...line} strokeWidth="2" />
        </>
      );
    case 'sad':
      return (
        <>
          {dots(1)}
          <path d={`M${-gap - 4} -4l7 -3M${gap + 4} -4l-7 -3`} {...line} />
          <path d={`M-5 ${drop + 3}q5 -5 10 0`} {...line} />
        </>
      );
    default:
      return (
        <>
          {dots()}
          <path d={`M-5 ${drop - 1}q5 5 10 0`} {...line} />
        </>
      );
  }
}

// Adds the white sticker edge around whatever is inside it.
function Sticker({ children }) {
  const id = useId();
  return (
    <>
      <filter id={id} x="-25%" y="-25%" width="150%" height="150%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="5" result="grow" />
        <feFlood floodColor="#fff" />
        <feComposite in2="grow" operator="in" result="edge" />
        <feMerge>
          <feMergeNode in="edge" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <g filter={`url(#${id})`}>{children}</g>
    </>
  );
}

// mood: 'idle' | 'asleep' | 'busy' | 'happy' | 'sad'
export default function Character({ index, mood = 'idle', className = '' }) {
  const { art, face } = CAST[index % CAST.length];
  const [x, y, scale, drop, spread] = face;
  return (
    <svg
      viewBox="-12 -12 144 154" className={`overflow-visible ${className}`}
      style={{ '--blink-delay': `${-(index * 1.7) % 5}s` }} aria-hidden="true"
    >
      <g strokeLinejoin="round" strokeLinecap="round">
        <Sticker>
          {art}
          <g transform={`translate(${x} ${y}) scale(${scale})`}>
            <Face mood={mood} drop={drop} spread={spread} />
          </g>
        </Sticker>
        {mood === 'asleep' && (
          <path className="snore" d="M100 -2h14l-14 16h14 M118 -14h9l-9 10h9" fill="none" stroke="#fff" strokeWidth="5" />
        )}
      </g>
    </svg>
  );
}

// Santa's sack. Hides an author during voting, identical for both sides on purpose.
export function MysterySack({ className = '' }) {
  return (
    <svg viewBox="-12 -12 144 154" className={`overflow-visible ${className}`} aria-hidden="true">
      <g strokeLinejoin="round" strokeLinecap="round">
        <Sticker>
          <path d="M22 124Q8 88 38 62L30 40Q45 46 60 40Q75 46 90 40L82 62Q112 88 98 124Z" fill="#c8a27a" {...outline} />
          <path d="M36 62Q60 70 84 62" fill="none" {...outline} />
          <path d="M84 62l14 -8" fill="none" stroke={RED} strokeWidth="5" />
          <circle cx="48" cy="92" r="5" fill={LINE} />
          <circle cx="72" cy="92" r="5" fill={LINE} />
          <path d="M53 106q7 -4 14 0" fill="none" {...outline} strokeWidth="4" />
        </Sticker>
      </g>
    </svg>
  );
}

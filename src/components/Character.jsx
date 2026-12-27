import { useId } from 'react';

// The cast: 12 cute little things, plus 8 recolored versions, so all 20 seats differ.
// Each is drawn in a 120 x 140 box, sitting on the bottom edge, with a face that
// changes with the mood. A white sticker edge keeps them readable on any background.
const LINE = '#2b2626';
const BLUE = '#3d8fe0';
const GREEN = '#4caf7a';
const TAN = '#d4914f';
const GOLD = '#f2c14e';
const PINK = '#f4a3b5';
const RED = '#e5574f';
const CREAM = '#fff3d6';
const GLASS = '#cdeefc';

const outline = { stroke: LINE, strokeWidth: 7 };

function Ufo({ saucer }) {
  return (
    <>
      <path d="M38 96L30 126M82 96L90 126" {...outline} />
      <circle cx="60" cy="62" r="27" fill={GLASS} {...outline} />
      <path d="M43 50q6 -9 17 -10" fill="none" stroke="#fff" strokeWidth="5" />
      <ellipse cx="60" cy="84" rx="56" ry="17" fill={saucer} {...outline} />
      <path d="M12 86q48 16 96 0" fill="none" {...outline} strokeWidth="5" />
      {[[26, 82], [46, 88], [74, 88], [94, 82]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.5" fill={GOLD} />)}
    </>
  );
}

function Seashell() {
  return (
    <>
      <path d="M40 106H80L76 126H44Z" fill={PINK} {...outline} />
      <path d="M60 122L12.4 60.5Q2.8 43.0 22.8 42.5Q21.2 22.6 39.7 30.3Q46.3 11.4 60.0 26.0Q73.7 11.4 80.3 30.3Q98.8 22.6 97.2 42.5Q117.2 43.0 107.6 60.5Z" fill={PINK} {...outline} />
      <path d="M60 118L22.8 42.5M60 118L39.7 30.3M60 118L60.0 26.0M60 118L80.3 30.3M60 118L97.2 42.5" fill="none" stroke="#dc7d95" strokeWidth="4" />
      <ellipse cx="60" cy="72" rx="24" ry="16" fill={PINK} />
    </>
  );
}

function Pizza({ topping }) {
  const spots = [[32, 48], [88, 50], [60, 100], [46, 82], [74, 82]];
  return (
    <>
      <path d="M14 36Q60 20 106 36L60 128Z" fill="#f6c85f" {...outline} />
      {spots.map(([x, y]) => (topping === 'pepper'
        ? <circle key={x} cx={x} cy={y} r="5.5" fill="none" stroke={GREEN} strokeWidth="4" />
        : <circle key={x} cx={x} cy={y} r="6.5" fill={RED} />))}
      <path d="M8 24Q60 2 112 24L106 40Q60 22 14 40Z" fill={TAN} {...outline} />
    </>
  );
}

function Bike() {
  const frame = 'M28 104L48 70L58 104Z M48 70H80L58 104 M80 70L92 104';
  return (
    <>
      <circle cx="28" cy="104" r="21" fill={GLASS} {...outline} />
      <circle cx="28" cy="104" r="3.5" fill={LINE} />
      <circle cx="92" cy="104" r="21" fill={GLASS} {...outline} />
      <path d={frame} fill="none" stroke={LINE} strokeWidth="12" />
      <path d={frame} fill="none" stroke={BLUE} strokeWidth="5" />
      <path d="M40 62H56M80 70L76 52M70 50H86" fill="none" {...outline} />
      <rect x="86" y="54" width="24" height="17" rx="3" fill={TAN} {...outline} strokeWidth="5" />
    </>
  );
}

function Cactus({ pot }) {
  const arms = 'M44 74H30V56M76 66H90V50';
  return (
    <>
      <path d={arms} fill="none" stroke={LINE} strokeWidth="22" />
      <path d={arms} fill="none" stroke={GREEN} strokeWidth="15" />
      <rect x="40" y="30" width="40" height="70" rx="20" fill={GREEN} {...outline} />
      <path d="M36 102H84L78 126H42Z" fill={pot} {...outline} />
      <rect x="30" y="92" width="60" height="13" rx="3" fill={pot} {...outline} />
      {[[0, -7], [7, -2], [4, 6], [-4, 6], [-7, -2]].map(([dx, dy]) => (
        <circle key={dx + dy} cx={60 + dx} cy={24 + dy} r="5" fill={PINK} stroke={LINE} strokeWidth="3" />
      ))}
      <circle cx="60" cy="24" r="3.5" fill={GOLD} />
    </>
  );
}

const ICING = 'M97.4 76.0L98.4 79.4L98.4 82.8L99.7 86.6L95.3 88.8L92.7 91.2L89.9 93.3L87.4 95.2L85.3 97.2L85.4 101.4L85.4 106.2L82.0 107.5L78.7 108.4L76.3 110.9L73.3 112.6L70.0 113.3L66.5 113.0L63.4 114.4L60.0 115.6L56.9 111.8L54.3 108.5L51.4 108.2L48.2 108.4L44.8 108.6L41.3 108.4L36.4 109.6L31.7 109.7L30.9 105.1L31.2 100.1L30.5 96.7L30.1 93.3L29.7 90.1L29.0 87.3L25.4 85.3L26.1 82.0L24.2 79.1L22.6 76.0L21.6 72.6L21.6 69.2L22.7 66.0L24.7 63.2L27.3 60.8L30.1 58.7L32.6 56.8L34.7 54.8L36.4 52.4L37.9 49.6L39.4 46.6L41.3 43.6L43.7 41.1L46.7 39.4L50.0 38.7L53.5 39.0L56.9 40.1L60.0 41.4L62.9 42.7L65.7 43.5L68.6 43.8L71.8 43.6L75.2 43.4L78.7 43.6L82.1 44.4L85.1 46.1L87.3 48.7L88.8 51.9L89.5 55.3L89.9 58.7L90.3 61.9L91.0 64.7L92.2 67.4L93.9 70.0L95.8 72.9Z';

function Donut({ icing }) {
  const sprinkles = [[40, 54, 30], [80, 52, -40], [36, 102, -20], [84, 102, 50], [30, 78, 70], [90, 76, 10]];
  return (
    <>
      <circle cx="60" cy="76" r="46" fill={TAN} {...outline} />
      <path d={ICING} fill={icing} {...outline} />
      {sprinkles.map(([x, y, turn], i) => (
        <rect key={x} x={x - 5} y={y - 1.8} width="10" height="3.6" rx="1.8" fill={['#fff', GOLD, GREEN, BLUE][i % 4]} transform={`rotate(${turn} ${x} ${y})`} />
      ))}
      <circle cx="60" cy="64" r="9" fill={TAN} {...outline} />
    </>
  );
}

function IceCream({ scoop }) {
  const id = useId();
  const cone = 'M34 70L60 128L86 70Z';
  return (
    <>
      <clipPath id={id}><path d={cone} /></clipPath>
      <path d={cone} fill={TAN} />
      <path d="M30 80L80 130M30 100L70 140M50 70L90 110M70 70L90 90M90 80L40 130M90 100L50 140M70 70L30 110M50 70L30 90" stroke="#a96a34" strokeWidth="3.5" clipPath={`url(#${id})`} />
      <path d={cone} fill="none" {...outline} />
      <path d="M26 70Q20 40 44 30Q60 18 76 30Q100 40 94 70Q86 80 78 72Q70 84 60 74Q50 84 42 72Q34 80 26 70Z" fill={scoop} {...outline} />
      <path d="M66 14q4 -8 10 -10" fill="none" {...outline} strokeWidth="4" />
      <circle cx="64" cy="20" r="7" fill={RED} {...outline} strokeWidth="5" />
    </>
  );
}

function Mushroom({ cap }) {
  return (
    <>
      <path d="M42 74Q38 122 48 126H72Q82 122 78 74Z" fill={CREAM} {...outline} />
      <path d="M10 76Q10 22 60 18Q110 22 110 76Q60 90 10 76Z" fill={cap} {...outline} />
      {[[32, 50, 8], [78, 36, 7], [96, 62, 5.5], [55, 30, 5], [58, 62, 6]].map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill="#fff" />
      ))}
    </>
  );
}

function Rocket({ trim }) {
  return (
    <>
      <path d="M46 104Q60 138 74 104Z" fill={GOLD} {...outline} />
      <path d="M53 106Q60 122 67 106Z" fill="#f08a3c" />
      <path d="M38 76L16 108L40 104ZM82 76L104 108L80 104Z" fill={trim} {...outline} />
      <path d="M60 6Q90 30 86 76L84 106H36L34 76Q30 30 60 6Z" fill="#fff" {...outline} />
      <path d="M60 6Q76 18 83 40H37Q44 18 60 6Z" fill={trim} {...outline} />
      <circle cx="60" cy="68" r="18" fill={GLASS} {...outline} />
    </>
  );
}

function Mug({ body }) {
  const handle = 'M90 66Q110 66 110 88Q110 110 90 110';
  const steam = 'M46 34q-6 -8 0 -15t0 -15M66 34q-6 -8 0 -15t0 -15';
  return (
    <>
      <path d={handle} fill="none" stroke={LINE} strokeWidth="21" />
      <path d={handle} fill="none" stroke={body} strokeWidth="13" />
      <path d={steam} fill="none" stroke={LINE} strokeWidth="10" />
      <path d={steam} fill="none" stroke="#fff" strokeWidth="4.5" />
      <rect x="20" y="48" width="72" height="78" rx="12" fill={body} {...outline} />
      <ellipse cx="56" cy="51" rx="30" ry="6" fill="#7a4a2a" {...outline} strokeWidth="5" />
    </>
  );
}

function Planet() {
  const ring = 'M2 84A58 15 0 0 0 118 84';
  const tilt = 'rotate(-12 60 84)';
  return (
    <>
      <ellipse cx="60" cy="84" rx="58" ry="15" fill="none" stroke={LINE} strokeWidth="15" transform={tilt} />
      <ellipse cx="60" cy="84" rx="58" ry="15" fill="none" stroke={GOLD} strokeWidth="8" transform={tilt} />
      <circle cx="60" cy="82" r="38" fill="#5bc4a8" {...outline} />
      <path d="M27 66Q60 58 93 66" fill="none" stroke="#3fa58a" strokeWidth="5" />
      <path d={ring} fill="none" stroke={LINE} strokeWidth="15" transform={tilt} />
      <path d={ring} fill="none" stroke={GOLD} strokeWidth="8" transform={tilt} />
    </>
  );
}

function Sailboat() {
  return (
    <>
      <path d="M60 12V96" {...outline} />
      <path d="M60 10L76 15L60 20Z" fill={RED} {...outline} strokeWidth="4" />
      <path d="M66 22V88H106Z" fill="#fff" {...outline} />
      <path d="M54 30V88H20Z" fill={GREEN} {...outline} />
      <path d="M10 94H110L96 124H24Z" fill={BLUE} {...outline} />
    </>
  );
}

// art, then where the face goes: [x, y, scale, mouth drop, eye spread]
const CAST = [
  { art: <Ufo saucer={BLUE} />, face: [60, 60, 0.85] },
  { art: <Seashell />, face: [60, 70, 0.95] },
  { art: <Pizza topping="pepperoni" />, face: [60, 60, 0.9] },
  { art: <Bike />, face: [92, 102, 0.75] },
  { art: <Cactus pot="#e0895a" />, face: [60, 58, 0.85] },
  { art: <Donut icing={PINK} />, face: [60, 90, 0.9] },
  { art: <IceCream scoop="#9fe3c4" />, face: [60, 52, 0.9] },
  { art: <Mushroom cap={BLUE} />, face: [60, 98, 0.8] },
  { art: <Rocket trim={BLUE} />, face: [60, 66, 0.7] },
  { art: <Mug body={BLUE} />, face: [56, 86, 1] },
  { art: <Planet />, face: [60, 80, 0.95] },
  { art: <Sailboat />, face: [60, 106, 0.75, 8] },
  // the recolored eight
  { art: <Ufo saucer={GREEN} />, face: [60, 60, 0.85] },
  { art: <Pizza topping="pepper" />, face: [60, 60, 0.9] },
  { art: <Donut icing="#8ec5f2" />, face: [60, 90, 0.9] },
  { art: <IceCream scoop="#9cc9f5" />, face: [60, 52, 0.9] },
  { art: <Mushroom cap={GREEN} />, face: [60, 98, 0.8] },
  { art: <Rocket trim={GREEN} />, face: [60, 66, 0.7] },
  { art: <Mug body={GREEN} />, face: [56, 86, 1] },
  { art: <Cactus pot={BLUE} />, face: [60, 58, 0.85] },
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

// A burlap sack. Hides an author during voting, identical for both sides on purpose.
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

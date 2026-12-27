import { useEffect, useState } from 'react';

function useSecondsLeft(deadline) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [deadline]);
  return deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
}

// Black tag, white numbers. In the last 10 seconds it flips and starts shaking.
export function Timer({ deadline, urgent = true, light = false, className = '' }) {
  const left = useSecondsLeft(deadline);
  if (left === null) return null;
  const hurry = urgent && left <= 10;
  const white = hurry !== light;
  return (
    <div
      role="timer"
      className={`cut cut-2 grid place-content-center px-[0.45em] pb-[0.12em] pt-[0.2em] font-display leading-none tabular-nums [--depth:0px] [--skew:0.14em] ${
        white ? 'text-ink' : `text-white ${light ? '[--fill:var(--color-azure)]' : '[--fill:var(--color-ink)]'}`
      } ${hurry ? 'animate-tick' : ''} ${className}`}
    >
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
    </div>
  );
}

// A photo print with a white border.
export function Print({ src, alt = 'Photo to caption', className = '', imgClass = '' }) {
  return (
    <div className={`cut cut-2 w-fit p-[0.7em] [--depth:0.5em] ${className}`}>
      <img src={src} alt={alt} className={`block bg-ink object-contain ${imgClass}`} />
    </div>
  );
}

export function Badge({ label, className = '' }) {
  return (
    <span className={`cut grid size-[1.7em] place-content-center font-display leading-none text-white [--depth:0.12em] ${
      label === 'A' ? 'cut-a pt-[0.12em] [--fill:var(--color-leaf)]' : 'cut-b [--fill:var(--color-azure)]'
    } ${className}`}>
      {label}
    </span>
  );
}

// Small text that has to stay readable on top of the backdrop.
export function Note({ className = '', children }) {
  return (
    <p className={`cut cut-2 w-fit px-[0.8em] pb-[0.25em] pt-[0.45em] text-white [--depth:0px] [--fill:var(--color-ink)] [--skew:0.2em] ${className}`}>
      {children}
    </p>
  );
}

const TONES = {
  white: 'text-ink',
  ocean: 'text-white [--fill:var(--color-azure)] [--shade:var(--color-ink)]',
  green: 'text-white [--fill:var(--color-leaf)] [--shade:var(--color-ink)]',
  black: 'text-white [--fill:var(--color-ink)] [--shade:transparent]',
};

export function Button({ tone = 'white', className = '', ...props }) {
  return (
    <button
      type="button"
      className={`cut pressable min-h-15 px-6 pb-1 pt-2 font-display text-xl leading-none disabled:text-ink/60 disabled:[--fill:#c4c4c4] disabled:[--shade:#8a8a8a] ${TONES[tone]} ${className}`}
      {...props}
    />
  );
}

export function Field({ label, id, className = '', ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-bold">{label}</label>
      <input
        id={id}
        autoComplete="off"
        className={`h-15 w-full border-4 border-ink bg-white px-4 pt-1 text-xl font-bold text-ink placeholder:text-ink/45 focus-visible:outline-azure ${className}`}
        {...props}
      />
    </div>
  );
}

export function ErrorText({ children, className = '' }) {
  if (!children) return null;
  return <p role="alert" className={`bg-ink px-4 pb-2 pt-3 font-bold text-white ${className}`}>{children}</p>;
}

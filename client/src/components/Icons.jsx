const base = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

export const SearchIcon = (p) => (
  <svg {...base} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </svg>
);
export const CartIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M2 3h3l2.6 12.2a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6" />
    <circle cx="9" cy="20" r="1.3" />
    <circle cx="18" cy="20" r="1.3" />
  </svg>
);
export const MailIcon = (p) => (
  <svg {...base} {...p}>
    <rect x="2.5" y="5" width="19" height="14" rx="1.5" />
    <path d="M3 6l9 7 9-7M3 18l7-6.5M21 18l-7-6.5" />
  </svg>
);
export const Arrow = (p) => (
  <svg {...base} width="16" height="16" {...p}>
    <path d="M4 12h16M14 6l6 6-6 6" />
  </svg>
);
export const Sparkle = (p) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M12 1 C13 9 15 11 23 12 C15 13 13 15 12 23 C11 15 9 13 1 12 C9 11 11 9 12 1 Z" />
  </svg>
);
export const PlayIcon = (p) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M7 4.5v15l13-7.5z" />
  </svg>
);
export const PauseIcon = (p) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
    <rect x="6" y="4.5" width="4" height="15" rx="1" />
    <rect x="14" y="4.5" width="4" height="15" rx="1" />
  </svg>
);

export const YouTube = (p) => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.6 12 5.6 12 5.6s-6 0-7.9.5A3 3 0 0 0 2 8.2 31 31 0 0 0 1.6 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2.1 2.1c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .4-3.8 31 31 0 0 0-.4-3.8zM10 15V9l5.2 3z" />
  </svg>
);
export const Spotify = (p) => (
  <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <circle cx="12" cy="12" r="10.5" fill="currentColor" />
    <path
      d="M6.5 9.3c3.8-1.1 8-.7 11 1M7.2 12.5c3.2-.9 6.5-.5 9 .9M7.8 15.5c2.6-.7 5.1-.4 7.1.7"
      stroke="#0a0203"
      strokeWidth="1.6"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);
export const SoundCloud = (p) => (
  <svg width="36" height="28" viewBox="0 0 32 24" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M14 8.5c.9-.6 2-1 3.2-1 3.2 0 5.8 2.4 6 5.5a3.4 3.4 0 0 1 1.3-.3 3.6 3.6 0 0 1 0 7.3H14z" />
    {[2, 4.5, 7, 9.5, 12].map((x, i) => (
      <rect key={x} x={x} y={13 - i * 1.1} width="1.3" height={7 + i * 1.1} rx=".6" />
    ))}
  </svg>
);
export const Instagram = (p) => (
  <svg
    width="28"
    height="28"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    aria-hidden="true"
    {...p}
  >
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4.2" />
    <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
  </svg>
);
export const TikTok = (p) => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M16.6 2.5c.4 2.3 1.9 3.9 4.2 4.1v3.2c-1.6 0-3-.5-4.2-1.3v6.6a6 6 0 1 1-6-6c.3 0 .6 0 .9.1v3.3a2.8 2.8 0 1 0 2 2.7V2.5z" />
  </svg>
);
export const SOCIAL_ICONS = { Instagram, TikTok, YouTube, Spotify, SoundCloud };
export const AppleMusic = (p) => (
  <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill="currentColor" />
    <path d="M16.2 5.6v9.1a2.3 2.3 0 1 1-1.4-2.1V8.4l-5.2 1.2v6.5a2.3 2.3 0 1 1-1.4-2.1V7.5z" fill="#0a0203" />
  </svg>
);
SOCIAL_ICONS['Apple Music'] = AppleMusic;

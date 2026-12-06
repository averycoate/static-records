const SERVICES = [
  ['spotify', 'Spotify'],
  ['apple', 'Apple Music'],
  ['soundcloud', 'SoundCloud'],
];

// '#' = not set, skip it
export default function StreamLinks({ links, className, linkClass }) {
  const real = SERVICES.filter(([key]) => links?.[key] && links[key] !== '#');
  if (!real.length) return null;
  return (
    <div className={className}>
      {real.map(([key, label]) => (
        <a key={key} href={links[key]} target="_blank" rel="noreferrer" className={linkClass}>
          {label}
        </a>
      ))}
    </div>
  );
}

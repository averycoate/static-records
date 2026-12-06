import Unknown from './Unknown.jsx';

export default function CoverArt({ image, title }) {
  if (image) return <img className="cover" src={image} alt={`${title ?? 'Album'} cover`} loading="lazy" />;
  return <Unknown className="cover" label={`${title ?? 'Album'} (no cover yet)`} />;
}

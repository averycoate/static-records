// art is public/hero.webp
export default function HeroArt({ dim = false }) {
  return (
    <div className={`hero-art ${dim ? 'hero-art--dim' : ''}`} aria-hidden="true">
      <img src="/hero.webp" alt="" width="1200" height="960" draggable="false" />
    </div>
  );
}

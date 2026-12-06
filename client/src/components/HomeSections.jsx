import { Link } from 'react-router-dom';
import ReleaseGrid from './ReleaseGrid.jsx';
import ProductCard from './ProductCard.jsx';
import { SOCIAL_ICONS } from './Icons.jsx';
import { FEATURED_VIDEO, SOCIALS } from '../site.js';

function SectionHead({ title, to, linkText }) {
  return (
    <div className="block__head">
      <h2 className="block__title">{title}</h2>
      {to && (
        <Link to={to} className="block__link">
          {linkText}
        </Link>
      )}
    </div>
  );
}

export function FeaturedVideo() {
  const { youtubeId, title } = FEATURED_VIDEO;
  if (!youtubeId) return null;
  return (
    <section className="block">
      <SectionHead title="Video" />
      <div className="video panel">
        {youtubeId ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <div className="video__soon">
            <p className="video__title">{title}</p>
            <p className="muted">Coming soon.</p>
          </div>
        )}
      </div>
    </section>
  );
}

export function Discography({ releases }) {
  return (
    <section className="block">
      <SectionHead title="Discography" to="/music" linkText="All music" />
      <ReleaseGrid releases={releases.slice(0, 4)} />
    </section>
  );
}

export function MerchRow({ products }) {
  return (
    <section className="block">
      <SectionHead title="Merch" to="/store" linkText="Shop all" />
      <div className="merch-row">
        {products.slice(0, 4).map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

export function Socials() {
  return (
    <section className="block">
      <SectionHead title="Follow" />
      <ul className="socials">
        {SOCIALS.map(({ name, href, handle }) => {
          const Icon = SOCIAL_ICONS[name];
          return (
            <li key={name}>
              <a href={href} target="_blank" rel="noreferrer" className="social">
                <Icon width={22} height={22} />
                <span className="social__name">{name}</span>
                <span className="social__handle">{handle}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

import { Link } from 'react-router-dom';
import { SOCIALS } from '../site.js';
import { SOCIAL_ICONS } from './Icons.jsx';

export default function SiteFooter() {
  return (
    <footer className="footer">
      <p>© {new Date().getFullYear()} Static Records. All rights reserved.</p>
      <nav className="footer__links" aria-label="Policies">
        <Link to="/orders">Order lookup</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/refunds">Refunds</Link>
      </nav>
      <div className="footer__socials">
        {SOCIALS.map(({ name, href }) => {
          const Icon = SOCIAL_ICONS[name];
          return (
            <a key={name} href={href} target="_blank" rel="noreferrer" aria-label={name}>
              <Icon />
            </a>
          );
        })}
      </div>
      <p className="footer__demo">Portfolio project. Payments are in test mode.</p>
    </footer>
  );
}

import { Link } from 'react-router-dom';
import { TOUR_DATES } from '../site.js';

export default function Tour() {
  return (
    <section className="page">
      <h1 className="page-title">Tour</h1>
      {TOUR_DATES.length === 0 ? (
        <div className="tour-empty">
          <p className="tour-empty__title">No dates yet.</p>
          <p className="muted">Check back later.</p>
          <Link to="/#join" className="btn">
            Get notified
          </Link>
        </div>
      ) : (
        <ul className="tour">
          {TOUR_DATES.map((d) => (
            <li key={d.date + d.city} className="panel tour__row">
              <span className="tour__date">
                {new Date(d.date + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </span>
              <span className="tour__city">{d.city}</span>
              <span className="muted">{d.venue}</span>
              {d.tickets && (
                <a href={d.tickets} target="_blank" rel="noreferrer" className="btn btn--sm">
                  Tickets
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

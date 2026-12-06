import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useFetch } from '../useFetch.js';

const parts = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [
    ['days', Math.floor(s / 86400)],
    ['hrs', Math.floor(s / 3600) % 24],
    ['min', Math.floor(s / 60) % 60],
    ['sec', s % 60],
  ];
};

export default function Countdown() {
  const { data } = useFetch(api.nextRelease);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!data) return null;
  const left = new Date(data.date).getTime() - now;
  if (left <= -864e5) return null;

  return (
    <section className="countdown">
      <div>
        <p className="countdown__label">{left > 0 ? 'Next release' : 'Out now'}</p>
        <h2 className="countdown__title">{data.title}</h2>
      </div>
      {left > 0 && (
        <div
          className="countdown__clock"
          role="timer"
          aria-label={`${data.title} releases ${new Date(data.date).toLocaleString()}`}
        >
          {parts(left).map(([unit, n]) => (
            <div key={unit} className="countdown__unit">
              <strong>{String(n).padStart(2, '0')}</strong>
              <span>{unit}</span>
            </div>
          ))}
        </div>
      )}
      <Link to={left > 0 ? '/#join' : '/music'} className="btn btn--sm">
        {left > 0 ? 'Get notified' : 'Listen'}
      </Link>
    </section>
  );
}

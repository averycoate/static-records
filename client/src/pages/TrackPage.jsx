import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import CoverArt from '../components/CoverArt.jsx';
import { PauseIcon, PlayIcon } from '../components/Icons.jsx';
import StreamLinks from '../components/StreamLinks.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { api } from '../api.js';
import { useFetch } from '../useFetch.js';

const DEFAULT_CREDITS = 'Performed by Static Records\nWritten by Static Records\nProduced by Static Records';

export default function TrackPage() {
  const { id } = useParams();
  const { data: t, loading, error } = useFetch(() => api.track(id), [id]);
  const { track: current, playing, progress, toggle, seek } = usePlayer();

  useEffect(() => {
    if (t?.title) document.title = `${t?.title} · Static Records`;
  }, [t?.title]);

  if (loading)
    return (
      <section className="page">
        <p className="muted">Loading...</p>
      </section>
    );
  if (error)
    return (
      <section className="page">
        <p className="error">{error.message}</p>
        <Link to="/music">← Music</Link>
      </section>
    );

  const active = current?.id === t.id;
  return (
    <section className="page song">
      <Link to="/music" className="muted song__back">
        ← Music
      </Link>
      <div className="song__top">
        <div className="song__cover">
          <CoverArt image={t.coverImage} title={t.title} />
        </div>
        <div className="song__info">
          <p className="page-sub">
            {t.release ? (
              <Link to={`/music/release/${t.release.id}`}>
                {t.release.type === 'Single' ? 'Single' : `From ${t.release.title}`}
              </Link>
            ) : (
              'Single'
            )}{' '}
            · {t.year}
            {t.duration && ` · ${t.duration}`}
          </p>
          <h1 className="page-title">{t.title}</h1>
          <p className="song__artist">{t.artist}</p>
          <div className="song__player">
            <button
              className="track__play"
              onClick={() => toggle(t)}
              aria-label={active && playing ? 'Pause' : 'Play snippet'}
            >
              {active && playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <div
              className="track__bar"
              onClick={(e) => {
                if (!active) return;
                const r = e.currentTarget.getBoundingClientRect();
                seek((e.clientX - r.left) / r.width);
              }}
            >
              <div className="track__fill" style={{ width: active ? `${progress * 100}%` : 0 }} />
            </div>
            <span className="muted">Snippet</span>
          </div>
          <StreamLinks links={t.links} className="song__stream" linkClass="btn btn--sm btn--ghost" />
        </div>
      </div>
      <div className="song__body">
        <div>
          <h2 className="block__title">Lyrics</h2>
          {t.lyrics ? <pre className="song__lyrics">{t.lyrics}</pre> : <p className="muted">N/A</p>}
        </div>
        <aside>
          <h2 className="block__title">Credits</h2>
          <pre className="song__credits">{t.credits?.trim() || DEFAULT_CREDITS}</pre>
        </aside>
      </div>
    </section>
  );
}

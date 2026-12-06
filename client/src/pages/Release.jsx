import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import CoverArt from '../components/CoverArt.jsx';
import { PauseIcon, PlayIcon } from '../components/Icons.jsx';
import StreamLinks from '../components/StreamLinks.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { api } from '../api.js';
import { useFetch } from '../useFetch.js';
import { playable } from '../lib-release.js';

export default function Release() {
  const { id } = useParams();
  const { data: r, loading, error } = useFetch(() => api.release(id), [id]);
  const { track: current, playing, toggle } = usePlayer();
  useEffect(() => {
    if (r?.title) document.title = `${r.title} · Static Records`;
  }, [r?.title]);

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

  const songs = playable(r);
  const isPlaying = (t) => playing && current?.id === t.id;
  const anyPlaying = songs.some(isPlaying);
  const date = new Date(r.releaseDate).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC', // stored as noon UTC
  });

  return (
    <section className="page song release">
      <Link to="/music" className="muted song__back">
        ← Music
      </Link>
      <div className="song__top">
        <div className="song__cover">
          <CoverArt image={r.coverImage} title={r.title} />
        </div>
        <div className="song__info">
          <p className="page-sub">
            {r.type} · {date}
          </p>
          <h1 className="page-title">{r.title}</h1>
          <p className="song__artist">
            Static Records · {r.trackCount} song{r.trackCount === 1 ? '' : 's'}
          </p>
          {songs.length > 0 && (
            <button className="btn" onClick={() => toggle(anyPlaying ? current : songs[0])}>
              {anyPlaying ? (
                <>
                  <PauseIcon width={14} /> Pause
                </>
              ) : (
                <>
                  <PlayIcon width={14} /> Play
                </>
              )}
            </button>
          )}
          <StreamLinks links={r.links} className="song__stream" linkClass="btn btn--sm btn--ghost" />
        </div>
      </div>

      <ol className="tracklist">
        {r.tracks.map((t, i) => (
          <li key={t.id} className={`tracklist__row ${isPlaying(t) ? 'tracklist__row--on' : ''}`}>
            <button
              className="tracklist__play"
              disabled={!t.snippet}
              onClick={() => toggle(t)}
              aria-label={isPlaying(t) ? `Pause ${t.title}` : `Play ${t.title}`}
            >
              {isPlaying(t) ? <PauseIcon width={12} /> : t.snippet ? <PlayIcon width={12} /> : <span>{i + 1}</span>}
            </button>
            <Link to={`/music/${t.id}`} className="tracklist__title">
              {t.title}
            </Link>
            <span className="muted">{t.duration}</span>
          </li>
        ))}
      </ol>
      <p className="muted release__credits">
        All songs performed, written and produced by Static Records, unless noted on the song.
      </p>
    </section>
  );
}

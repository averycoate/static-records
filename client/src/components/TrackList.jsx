import { Link } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext.jsx';
import CoverArt from './CoverArt.jsx';
import { PauseIcon, PlayIcon } from './Icons.jsx';
import StreamLinks from './StreamLinks.jsx';

export default function TrackList({ tracks }) {
  const { track: current, playing, progress, toggle, seek } = usePlayer();

  return (
    <ol className="tracks">
      {tracks.map((t) => {
        const active = current?.id === t.id;
        return (
          <li key={t.id} className={`panel track ${active ? 'track--active' : ''}`}>
            <div className="track__cover">
              <CoverArt image={t.coverImage} title={t.title} />
              <button
                className="track__play"
                onClick={() => toggle(t)}
                aria-label={active && playing ? `Pause ${t.title}` : `Play ${t.title}`}
              >
                {active && playing ? <PauseIcon /> : <PlayIcon />}
              </button>
            </div>
            <div className="track__info">
              <h2 className="track__title">
                <Link to={`/music/${t.id}`} className="track__link">
                  {t.title}
                </Link>
              </h2>
              <p className="muted">
                {t.artist} · {t.release?.title ?? 'Single'} · {t.year}
              </p>
              <div
                className="track__bar"
                role="progressbar"
                aria-label={`${t.title} snippet progress`}
                aria-valuenow={Math.round((active ? progress : 0) * 100)}
                onClick={(e) => {
                  if (!active) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  seek((e.clientX - r.left) / r.width);
                }}
              >
                <div className="track__fill" style={{ width: active ? `${progress * 100}%` : 0 }} />
              </div>
              <StreamLinks links={t.links} className="track__links" />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

import { Link } from 'react-router-dom';
import CoverArt from './CoverArt.jsx';
import { PauseIcon, PlayIcon } from './Icons.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { playable, releaseMeta } from '../lib-release.js';

export default function ReleaseGrid({ releases, className = 'disco' }) {
  const { track: current, playing, toggle } = usePlayer();
  return (
    <div className={className}>
      {releases.map((r) => {
        const songs = playable(r);
        const active = playing && songs.some((t) => t.id === current?.id);
        return (
          <div key={r.id} className={`disco__item ${active ? 'disco__item--on' : ''}`}>
            <button
              className="disco__cover"
              disabled={!songs.length}
              onClick={() => toggle(active ? current : songs[0])}
              aria-label={active ? `Pause ${r.title}` : `Play ${r.title}`}
            >
              <CoverArt image={r.coverImage} title={r.title} />
              {songs.length > 0 && <span className="disco__play">{active ? <PauseIcon /> : <PlayIcon />}</span>}
            </button>
            <Link to={`/music/release/${r.id}`} className="disco__title">
              {r.title}
            </Link>
            <span className="disco__meta">{releaseMeta(r)}</span>
          </div>
        );
      })}
    </div>
  );
}

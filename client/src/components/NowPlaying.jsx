import { usePlayer } from '../context/PlayerContext.jsx';
import CoverArt from './CoverArt.jsx';
import { PauseIcon, PlayIcon } from './Icons.jsx';

export default function NowPlaying() {
  const { track, playing, progress, toggle, close } = usePlayer();
  if (!track) return null;
  return (
    <div className="now-playing">
      <CoverArt image={track.coverImage} title={track.title} />
      <div className="now-playing__text">
        <small>{playing ? 'Now playing' : 'Paused'} · snippet</small>
        <strong>{track.title}</strong>
      </div>
      <button className="track__play" onClick={() => toggle(track)} aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      <button className="now-playing__close" onClick={close} aria-label="Close player">
        ×
      </button>
      <div className="now-playing__bar">
        <div style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  );
}

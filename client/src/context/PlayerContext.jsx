import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

// one <audio> for the whole app so it keeps playing between pages
const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const audioRef = useRef(null);
  const [track, setTrack] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    const onTime = () => setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
    const onEnd = () => {
      setPlaying(false);
      setProgress(0);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnd);
    };
  }, []);

  const toggle = (t) => {
    if (!t?.snippet) return;
    const audio = audioRef.current;
    if (track?.id === t.id) {
      if (playing) {
        audio.pause();
        setPlaying(false);
      } else {
        audio.play();
        setPlaying(true);
      }
      return;
    }
    audio.src = t.snippet;
    audio.currentTime = 0;
    setTrack(t);
    setProgress(0);
    audio
      .play()
      .then(() => {
        setPlaying(true);
        api.playTrack(t.id);
      })
      .catch(() => setPlaying(false));
  };

  const close = () => {
    const audio = audioRef.current;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    setPlaying(false);
    setProgress(0);
    setTrack(null);
  };

  const seek = (fraction) => {
    const audio = audioRef.current;
    if (audio.duration) audio.currentTime = fraction * audio.duration;
  };

  return (
    <PlayerContext.Provider value={{ track, playing, progress, toggle, seek, close }}>
      {children}
    </PlayerContext.Provider>
  );
}

export const usePlayer = () => useContext(PlayerContext);

import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api.js';
import Honeypot from './Honeypot.jsx';
import Turnstile from './Turnstile.jsx';

const KEY = 'sr-popup';
const SNOOZE_DAYS = 14;
const DELAY_MS = 12000;
const SKIP_PATHS = ['/cart', '/checkout', '/order/success', '/terms', '/privacy', '/refunds'];

function readState() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}
function writeState(v) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* storage blocked: popup may reappear */
  }
}
function shouldShow() {
  const s = readState();
  if (s.subscribed) return false;
  if (s.closedAt && Date.now() - s.closedAt < SNOOZE_DAYS * 864e5) return false;
  return true;
}

export default function MailingPopup() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState({ state: 'idle', message: '' });
  const inputRef = useRef(null);
  const shown = useRef(false);
  const [token, setToken] = useState(null);
  const human = useRef(null);

  useEffect(() => {
    if (shown.current || SKIP_PATHS.includes(pathname) || !shouldShow()) return;
    const show = () => {
      if (shown.current) return;
      shown.current = true;
      setOpen(true);
    };
    const timer = setTimeout(show, DELAY_MS);
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      if (max > 0 && scrollY / max > 0.5) show();
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      removeEventListener('scroll', onScroll);
    };
  }, [pathname]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && close();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }); // no deps on purpose: close() needs the latest status

  const close = () => {
    setOpen(false);
    if (status.state !== 'done') writeState({ closedAt: Date.now() });
  };

  const submit = async (e) => {
    e.preventDefault();
    setStatus({ state: 'sending', message: '' });
    try {
      await api.subscribe(email, new FormData(e.target).get('website') ?? '', token);
      writeState({ subscribed: true });
      setStatus({ state: 'done', message: "You're on the list." });
      setTimeout(() => setOpen(false), 1800);
    } catch (err) {
      setStatus({ state: 'error', message: err.message });
      human.current?.reset();
    }
  };

  if (!open) return null;
  return (
    <div className="popup" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="popup__card panel" role="dialog" aria-modal="true" aria-labelledby="popup-title">
        <button className="popup__close" onClick={close} aria-label="Close">
          ×
        </button>
        <h2 id="popup-title">Newsletter</h2>
        <p>New music, merch drops and shows. No spam.</p>
        {status.state === 'done' ? (
          <p className="success">{status.message}</p>
        ) : (
          <form onSubmit={submit} className="popup__form">
            <Honeypot />
            <input
              ref={inputRef}
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-label="Email"
            />
            <button className="btn" disabled={status.state === 'sending'}>
              Sign up
            </button>
          </form>
        )}
        {status.state !== 'done' && <Turnstile ref={human} onToken={setToken} />}
        {status.state === 'error' && <p className="error">{status.message}</p>}
        <button className="popup__later" onClick={close}>
          Not now
        </button>
      </div>
    </div>
  );
}

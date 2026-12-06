// only shows if the server has keys. tokens are one-use, reset() after submit
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { api } from '../api.js';

let config;
let script;
const getConfig = () => (config ??= api.publicConfig().catch(() => ({})));
const loadScript = () =>
  (script ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve(window.turnstile);
    s.onerror = reject;
    document.head.appendChild(s);
  }));

const Turnstile = forwardRef(function Turnstile({ onToken }, ref) {
  const box = useRef(null);
  const widget = useRef(null);

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widget.current != null) {
        window.turnstile?.reset(widget.current);
        onToken(null);
      }
    },
  }));

  useEffect(() => {
    let gone = false;
    getConfig()
      .then(async ({ turnstileSiteKey }) => {
        if (!turnstileSiteKey || gone) return;
        const ts = await loadScript();
        if (gone || !box.current) return;
        widget.current = ts.render(box.current, {
          sitekey: turnstileSiteKey,
          theme: 'dark',
          appearance: 'always',
          callback: onToken,
          'expired-callback': () => onToken(null),
        });
      })
      .catch(() => {});
    return () => {
      gone = true;
      if (widget.current != null) window.turnstile?.remove(widget.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- render the widget once

  return <div ref={box} className="turnstile" />;
});

export default Turnstile;

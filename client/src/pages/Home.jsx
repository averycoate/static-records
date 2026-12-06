import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import CoverArt from '../components/CoverArt.jsx';
import ProductArt from '../components/ProductArt.jsx';
import { PauseIcon, PlayIcon } from '../components/Icons.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { api } from '../api.js';
import Honeypot from '../components/Honeypot.jsx';
import Turnstile from '../components/Turnstile.jsx';
import { useFetch } from '../useFetch.js';
import { Discography, FeaturedVideo, MerchRow, Socials } from '../components/HomeSections.jsx';
import Countdown from '../components/Countdown.jsx';
import { playable, releaseMeta } from '../lib-release.js';

export default function Home() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#join') setTimeout(() => document.getElementById('join')?.scrollIntoView(), 50);
  }, [hash]);
  const releases = useFetch(api.releases);
  const latestQuery = useFetch(api.latestRelease);
  const latest = latestQuery.data;
  const products = useFetch(api.products);
  const { track: current, playing, toggle } = usePlayer();

  const featured = products.data?.find((p) => !p.comingSoon) ?? products.data?.[0];
  const songs = latest ? playable(latest) : [];
  const latestPlaying = playing && songs.some((t) => t.id === current?.id);

  return (
    <div className="home">
      {/* first screen: title, button and the two feature cards, sized to fit the window */}
      <div className="fold">
        <section className="hero">
          <h1>
            <span className="hero__welcome">Welcome to</span>
            <span className="hero__title">Static Records</span>
          </h1>
          <Link to="/music" className="btn btn--lg">
            Explore Music
          </Link>
        </section>

        <div className="home__cards">
          <section className="feature">
            <h2 className="feature__label">Latest release</h2>
            {!latestQuery.loading && !latest && !latestQuery.error && <p className="muted">Nothing out yet.</p>}
            {latest && (
              <div className="feature__row">
                <Link to={`/music/release/${latest.id}`} className="feature__media" aria-label={latest.title}>
                  <CoverArt image={latest.coverImage} title={latest.title} />
                </Link>
                <div className="feature__text">
                  <h3>
                    <Link to={`/music/release/${latest.id}`}>{latest.title}</Link>
                  </h3>
                  <p className="muted">{releaseMeta(latest)}</p>
                  <div className="feature__btns">
                    {songs.length > 0 && (
                      <button className="btn btn--sm" onClick={() => toggle(latestPlaying ? current : songs[0])}>
                        {latestPlaying ? (
                          <>
                            <PauseIcon width={12} /> Pause
                          </>
                        ) : (
                          <>
                            <PlayIcon width={12} /> Play
                          </>
                        )}
                      </button>
                    )}
                    {latest.type !== 'Single' && (
                      <Link to={`/music/release/${latest.id}`} className="btn btn--sm btn--ghost">
                        Open {latest.type.toLowerCase()}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )}
            {releases.error && <p className="error">{releases.error.message}</p>}
          </section>

          <section className="feature">
            <h2 className="feature__label">Shop</h2>
            {featured && (
              <div className="feature__row">
                <Link to={`/store/${featured.id}`} className="feature__media" aria-label={featured.name}>
                  <ProductArt product={featured} />
                </Link>
                <div className="feature__text">
                  <h3>
                    <Link to={`/store/${featured.id}`}>{featured.name}</Link>
                  </h3>
                  <p className="muted">${featured.price}</p>
                  <Link to="/store" className="btn btn--sm">
                    Shop all
                  </Link>
                </div>
              </div>
            )}
          </section>
        </div>
        <Countdown />
      </div>

      <FeaturedVideo />
      {releases.data?.length > 0 && <Discography releases={releases.data} />}
      {products.data && <MerchRow products={products.data} />}
      <Socials />
      <Newsletter />
    </div>
  );
}

function Newsletter() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ status: 'idle', message: '' });
  const [token, setToken] = useState(null);
  const human = useRef(null);

  const submit = async (e) => {
    e.preventDefault();
    setState({ status: 'sending', message: '' });
    try {
      await api.subscribe(email, new FormData(e.target).get('website') ?? '', token);
      setEmail('');
      setState({ status: 'done', message: "You're on the list." });
    } catch (err) {
      setState({ status: 'error', message: err.message });
    }
    human.current?.reset();
  };

  return (
    <section className="block join" id="join">
      <div className="join__body">
        <h2 className="block__title">Newsletter</h2>
        <p className="muted">New music, merch drops and shows. No spam.</p>
        <form onSubmit={submit} className="join__form">
          <Honeypot />
          <input
            type="email"
            required
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email"
          />
          <button className="btn" disabled={state.status === 'sending'}>
            Sign up
          </button>
        </form>
        <Turnstile ref={human} onToken={setToken} />
        {state.message && <p className={state.status === 'error' ? 'error' : 'success'}>{state.message}</p>}
      </div>
    </section>
  );
}

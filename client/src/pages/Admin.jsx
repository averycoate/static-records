import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import Turnstile from '../components/Turnstile.jsx';

const TABS = ['Overview', 'Releases', 'Tracks', 'Products', 'Orders', 'Subscribers', 'Settings', 'Security'];

export default function Admin() {
  const [user, setUser] = useState(undefined); // undefined while checking
  const [tab, setTab] = useState('Overview');

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);
  // noindex instead of robots.txt, which would advertise the URL
  useEffect(() => {
    const m = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex, nofollow' });
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  if (user === undefined)
    return (
      <section className="page">
        <p className="muted">Loading...</p>
      </section>
    );
  if (!user) return <Login onLogin={setUser} />;

  return (
    <section className="page admin">
      <div className="admin__head">
        <h1 className="page-title">Admin</h1>
        <div className="admin__user">
          <span className="muted">{user.email}</span>
          <button
            className="btn btn--sm"
            onClick={async () => {
              await api.logout();
              setUser(null);
            }}
          >
            Log out
          </button>
        </div>
      </div>
      <nav
        className="admin__tabs"
        role="tablist"
        onKeyDown={(e) => {
          const n = TABS.indexOf(tab);
          const next = { ArrowRight: n + 1, ArrowLeft: n - 1, Home: 0, End: TABS.length - 1 }[e.key];
          if (next === undefined) return;
          e.preventDefault();
          const t = TABS[(next + TABS.length) % TABS.length];
          setTab(t);
          e.currentTarget.querySelector(`[data-tab="${t}"]`)?.focus();
        }}
      >
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            data-tab={t}
            aria-selected={tab === t}
            tabIndex={tab === t ? 0 : -1}
            className={tab === t ? 'on' : ''}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === 'Overview' && <Overview />}
      {tab === 'Products' && <Editor kind="products" />}
      {tab === 'Releases' && <Editor kind="releases" />}
      {tab === 'Tracks' && <Editor kind="tracks" />}
      {tab === 'Orders' && <Orders />}
      {tab === 'Subscribers' && <Subscribers />}
      {tab === 'Settings' && <Settings />}
      {tab === 'Security' && <Security user={user} onChange={setUser} />}
    </section>
  );
}

function Login({ onLogin }) {
  const [form, setForm] = useState({ email: '', password: '', code: '' });
  const [needCode, setNeedCode] = useState(false);
  const [token, setToken] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const human = useRef(null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onLogin(await api.login({ ...form, code: needCode ? form.code : undefined, turnstile: token }));
    } catch (err) {
      if (err.data?.needCode) setNeedCode(true);
      else setError(err.message);
      human.current?.reset();
      setBusy(false);
    }
  };
  return (
    <section className="page">
      <h1 className="page-title">Admin</h1>
      <form className="panel lookup" onSubmit={submit}>
        <input
          required
          type="email"
          autoComplete="username"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          required
          type="password"
          autoComplete="current-password"
          placeholder="Password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        {needCode && (
          <input
            required
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            placeholder="6-digit code from your app"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
          />
        )}
        <Turnstile ref={human} onToken={setToken} />
        <button className="btn" disabled={busy}>
          {busy ? 'Logging in...' : 'Log in'}
        </button>
        {error && <p className="error">{error}</p>}
      </form>
    </section>
  );
}

function useLoad(loader) {
  const [state, setState] = useState({ data: null, error: null });
  const load = useRef(loader);
  const reload = useCallback(
    () =>
      load
        .current()
        .then((data) => setState({ data, error: null }))
        .catch((error) => setState({ data: null, error })),
    [],
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return [state, reload];
}

function Overview() {
  const [{ data, error }] = useLoad(api.admin.stats);
  if (error) return <p className="error">{error.message}</p>;
  if (!data) return <p className="muted">Loading...</p>;
  return (
    <div className="admin__grid">
      <Stat label="Orders" value={data.orders} />
      <Stat label="Paid revenue" value={`$${data.revenue.toFixed(2)}`} />
      <Stat label="Subscribers" value={data.subscribers} />
      <div className="panel admin__card">
        <h3>Most played snippets</h3>
        <ol className="admin__rank">
          {data.topTracks.map((t) => (
            <li key={t.title}>
              <span>{t.title}</span>
              <span className="muted">{t.plays} plays</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
const Stat = ({ label, value }) => (
  <div className="panel admin__card admin__stat">
    <span className="muted">{label}</span>
    <strong>{value}</strong>
  </div>
);

const FIELDS = {
  products: [
    ['name', 'Name'],
    ['type', 'Type', ['tee', 'hoodie', 'beanie', 'poster', 'vinyl', 'cd']],
    ['price', 'Price ($)', 'number'],
    ['color', 'Color', ['black', 'white', 'navy', 'blue']],
    ['sizes', 'Sizes (S,M,L... blank = one size)'],
    ['stock', 'Stock (blank = unlimited)', 'number'],
    ['limited', 'Limited edition', 'checkbox'],
    ['active', 'Show in store', 'checkbox'],
    ['comingSoon', 'Coming soon (grayed out, not for sale)', 'checkbox'],
    ['description', 'Description', 'textarea'],
    ['printfulTemplateId', 'Printful template ID (the number in its URL)', 'number'],
    ['printfulProductId', 'Printful blank (438 = Gildan 5000 tee)', 'number'],
    ['printfulColor', 'Printful color (spelled like Printful has it, e.g. Black)'],
  ],
  releases: [
    ['title', 'Title'],
    ['type', 'Type', ['Single', 'EP', 'Album']],
    ['releaseDate', 'Release date (hidden till then)', 'date'],
    ['spotify', 'Spotify link'],
    ['apple', 'Apple Music link'],
    ['soundcloud', 'SoundCloud link'],
  ],
  tracks: [
    ['title', 'Title'],
    ['artist', 'Artist'],
    ['releaseId', 'Release', 'release'],
    ['trackNumber', 'Track #', 'number'],
    ['duration', 'Length (e.g. 2:58)'],
    ['spotify', 'Spotify (# = same as release)'],
    ['apple', 'Apple Music (# = same as release)'],
    ['soundcloud', 'SoundCloud (# = same as release)'],
    ['credits', 'Credits', 'textarea'],
    ['lyrics', 'Lyrics (blank = N/A)', 'textarea'],
  ],
};
const today = () => new Date().toISOString().slice(0, 10);
const BLANK = {
  products: {
    name: '',
    type: 'tee',
    price: '',
    color: 'black',
    sizes: 'S,M,L,XL,2XL,3XL,4XL,5XL',
    stock: '',
    limited: false,
    active: true,
    description: '',
    printfulTemplateId: '',
    printfulProductId: 438,
    printfulColor: 'Black',
  },
  releases: {
    title: '',
    type: 'Album',
    releaseDate: '',
    spotify: '#',
    apple: '#',
    soundcloud: '#',
  },
  tracks: {
    title: '',
    artist: 'Static Records',
    releaseId: 'new',
    trackNumber: 1,
    duration: '',
    spotify: '#',
    apple: '#',
    soundcloud: '#',
    credits: 'Performed by Static Records\nWritten by Static Records\nProduced by Static Records',
    lyrics: '',
  },
};
const toForm = (kind, item) => {
  if (kind === 'products')
    return {
      ...item,
      sizes: item.sizes.join(','),
      stock: item.stock ?? '',
      printfulTemplateId: item.printfulTemplateId ?? '',
      printfulProductId: item.printfulProductId ?? '',
      printfulColor: item.printfulColor ?? '',
    };
  if (kind === 'releases') return { ...item, ...item.links, releaseDate: String(item.releaseDate).slice(0, 10) };
  const { snippet: _snippet, links: _links, ...rest } = item;
  return { ...rest, ...item.ownLinks, releaseId: item.releaseId ?? 'new' };
};
const LABELS = { products: 'product', tracks: 'track', releases: 'release' };

function Editor({ kind }) {
  const [{ data, error }, reload] = useLoad(() => api.admin.list(kind));
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState(null);
  const [releases, setReleases] = useState([]);
  useEffect(() => {
    if (kind === 'tracks')
      api.admin
        .list('releases')
        .then(setReleases)
        .catch(() => {});
  }, [kind]);
  const label = LABELS[kind];

  const save = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      if (editing.id) {
        await api.admin.update(kind, editing.id, editing.form);
        setEditing(null);
        setMsg('Saved.');
      } else {
        const item = await api.admin.create(kind, editing.form);
        setEditing({ id: item.id, item, form: toForm(kind, item) }); // keep it open for uploads
        setMsg('Saved. Now add files below.');
      }
      reload();
    } catch (err) {
      setMsg(err.message);
    }
  };
  const remove = async (item) => {
    const extra =
      kind === 'releases' && item.trackCount
        ? ` Its ${item.trackCount} song(s) stay, but won't show on the site until you put them on another release.`
        : '';
    if (!confirm(`Delete "${item.name ?? item.title}"? This can't be undone.${extra}`)) return;
    try {
      await api.admin.remove(kind, item.id);
      setMsg(null);
    } catch (err) {
      setMsg(err.message);
    }
    reload();
  };

  if (error) return <p className="error">{error.message}</p>;
  if (!data) return <p className="muted">Loading...</p>;

  if (editing) {
    const set = (k, v) => setEditing({ ...editing, form: { ...editing.form, [k]: v } });
    return (
      <form className="panel admin__form" onSubmit={save}>
        <h3>{editing.id ? `Edit ${label}` : `New ${label}`}</h3>
        {FIELDS[kind].map(([k, text, type]) => (
          <label key={k} className={type === 'checkbox' ? 'admin__check' : type === 'textarea' ? 'admin__wide' : ''}>
            <span>{text}</span>
            {type === 'release' ? (
              <select value={editing.form[k] ?? 'new'} onChange={(e) => set(k, e.target.value)}>
                <option value="new">New single (out today)</option>
                {releases.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.type})
                  </option>
                ))}
              </select>
            ) : type === 'date' ? (
              <input type="date" required value={editing.form[k] ?? ''} onChange={(e) => set(k, e.target.value)} />
            ) : Array.isArray(type) ? (
              <select value={editing.form[k]} onChange={(e) => set(k, e.target.value)}>
                {type.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : type === 'checkbox' ? (
              <input type="checkbox" checked={Boolean(editing.form[k])} onChange={(e) => set(k, e.target.checked)} />
            ) : type === 'textarea' ? (
              <textarea
                rows={k === 'lyrics' ? 10 : 3}
                value={editing.form[k] ?? ''}
                onChange={(e) => set(k, e.target.value)}
              />
            ) : (
              <input
                type={type === 'number' ? 'number' : 'text'}
                step="any"
                value={editing.form[k] ?? ''}
                onChange={(e) => set(k, e.target.value)}
              />
            )}
          </label>
        ))}
        {editing.id ? (
          <Uploads
            kind={kind}
            item={editing.item}
            onChange={(item) => {
              setEditing({ ...editing, item });
              reload();
            }}
          />
        ) : (
          <p className="muted admin__wide">
            Save first, then you can add{' '}
            {kind === 'tracks' ? 'the song file' : kind === 'releases' ? 'the cover' : 'photos'}.
          </p>
        )}
        <div className="admin__actions">
          <button className="btn">Save</button>
          <button type="button" className="btn btn--ghost" onClick={() => setEditing(null)}>
            Cancel
          </button>
          {msg && <span className={msg.startsWith('Saved') ? 'success' : 'error'}>{msg}</span>}
        </div>
      </form>
    );
  }

  return (
    <>
      <div className="admin__bar">
        <button
          className="btn btn--sm"
          onClick={() =>
            setEditing({ form: { ...BLANK[kind], ...(kind === 'releases' ? { releaseDate: today() } : {}) } })
          }
        >
          + New {label}
        </button>
        {msg && <span className="success">{msg}</span>}
      </div>
      <table className="admin__table">
        <thead>
          {kind === 'products' && (
            <tr>
              <th />
              <th>Name</th>
              <th>Type</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Visible</th>
              <th />
            </tr>
          )}
          {kind === 'tracks' && (
            <tr>
              <th />
              <th>Title</th>
              <th>Release</th>
              <th>#</th>
              <th>Plays</th>
              <th>Snippet</th>
              <th />
            </tr>
          )}
          {kind === 'releases' && (
            <tr>
              <th />
              <th>Title</th>
              <th>Type</th>
              <th>Release date</th>
              <th>Songs</th>
              <th />
            </tr>
          )}
        </thead>
        <tbody>
          {data.map((item) => (
            <tr key={item.id}>
              {kind === 'products' && (
                <>
                  <td>
                    {item.image ? (
                      <img className="admin__thumb" src={item.image} alt="" />
                    ) : (
                      <span className="admin__thumb" />
                    )}
                  </td>
                  <td>{item.name}</td>
                  <td>{item.type}</td>
                  <td>${item.price.toFixed(2)}</td>
                  <td>{item.stock ?? '∞'}</td>
                  <td>{!item.active ? 'Hidden' : item.comingSoon ? 'Coming soon' : 'Yes'}</td>
                </>
              )}
              {kind === 'tracks' && (
                <>
                  <td>
                    {item.coverImage ? (
                      <img className="admin__thumb" src={item.coverImage} alt="" />
                    ) : (
                      <span className="admin__thumb" />
                    )}
                  </td>
                  <td>{item.title}</td>
                  <td>{item.release?.title ?? <span className="error">None (hidden)</span>}</td>
                  <td>{item.trackNumber}</td>
                  <td>{item.plays}</td>
                  <td>{item.snippet ? 'Yes' : <span className="error">Missing</span>}</td>
                </>
              )}
              {kind === 'releases' && (
                <>
                  <td>
                    {item.coverImage ? (
                      <img className="admin__thumb" src={item.coverImage} alt="" />
                    ) : (
                      <span className="admin__thumb" />
                    )}
                  </td>
                  <td>{item.title}</td>
                  <td>{item.type}</td>
                  <td>
                    {new Date(item.releaseDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}
                    {new Date(item.releaseDate) > new Date() && <span className="badge-stock">Scheduled</span>}
                  </td>
                  <td>{item.trackCount || <span className="error">0 (hidden)</span>}</td>
                </>
              )}
              <td className="admin__rowbtns">
                <button onClick={() => setEditing({ id: item.id, item, form: toForm(kind, item) })}>Edit</button>
                <button onClick={() => remove(item)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Orders() {
  const [{ data, error }] = useLoad(() => api.admin.list('orders'));
  if (error) return <p className="error">{error.message}</p>;
  if (!data) return <p className="muted">Loading...</p>;
  if (!data.length) return <p className="muted">No orders yet.</p>;
  return (
    <table className="admin__table">
      <thead>
        <tr>
          <th>Order</th>
          <th>Date</th>
          <th>Customer</th>
          <th>Items</th>
          <th>Total</th>
          <th>Status</th>
          <th>Printful</th>
        </tr>
      </thead>
      <tbody>
        {data.map((o) => (
          <tr key={o.id}>
            <td>#{o.id}</td>
            <td>{new Date(o.createdAt).toLocaleString()}</td>
            <td>
              {o.name}
              <br />
              <span className="muted">{o.email}</span>
            </td>
            <td>{o.items.map((l) => `${l.qty}× ${l.name}${l.size ? ` (${l.size})` : ''}`).join(', ')}</td>
            <td>${o.total.toFixed(2)}</td>
            <td>
              <span className={`badge-stock ${o.status === 'paid' ? 'badge-stock--paid' : ''}`}>{o.status}</span>
            </td>
            <td>
              {o.printfulOrderId ? (
                <a
                  href={`https://www.printful.com/dashboard/default/orders?id=${o.printfulOrderId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  #{o.printfulOrderId}
                </a>
              ) : null}{' '}
              <span className={o.fulfilment?.includes('failed') ? 'error' : 'muted'}>{o.fulfilment ?? '-'}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Subscribers() {
  const [{ data, error }, reload] = useLoad(() => api.admin.list('subscribers'));
  const [failed, setFailed] = useState('');
  const remove = async (sub) => {
    if (!confirm(`Remove ${sub.email} from the list? This can't be undone.`)) return;
    setFailed('');
    try {
      await api.admin.remove('subscribers', sub.id);
      reload();
    } catch (err) {
      setFailed(`Couldn't remove ${sub.email}: ${err.message}`);
    }
  };
  if (error) return <p className="error">{error.message}</p>;
  if (!data) return <p className="muted">Loading...</p>;
  return (
    <>
      <div className="admin__bar">
        <span className="muted">
          {data.length} subscriber{data.length === 1 ? '' : 's'}
        </span>
        <a className="btn btn--sm" href="/api/admin/subscribers.csv">
          Download CSV
        </a>
      </div>
      {failed && <p className="error">{failed}</p>}
      <table className="admin__table">
        <thead>
          <tr>
            <th>Email</th>
            <th>Joined</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {data.map((s) => (
            <tr key={s.id}>
              <td>{s.email}</td>
              <td>{new Date(s.createdAt).toLocaleDateString()}</td>
              <td>
                <button className="link-btn" onClick={() => remove(s)}>
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

const EVENT_NAMES = {
  login: 'Logged in',
  logout: 'Logged out',
  'login-failed': 'Failed login',
  'login-blocked': 'Login while locked',
  'account-locked': 'Account locked (5 wrong tries)',
  'two-step-on': 'Two-step login turned on',
  'two-step-off': 'Two-step login turned off',
  'two-step-off-failed': 'Failed attempt to turn off two-step',
  deleted: 'Deleted',
};

function Security({ user, onChange }) {
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState(null);
  const [{ data: log }, reloadLog] = useLoad(() => api.admin.list('security-log'));

  const start = async () => {
    setMsg(null);
    try {
      setSetup(await api.twoStep.setup());
    } catch (err) {
      setMsg(err.message);
    }
  };
  const enable = async (e) => {
    e.preventDefault();
    try {
      await api.twoStep.enable(code);
      setSetup(null);
      setCode('');
      setMsg("Two-step is on. You'll need a code from your app each login.");
      onChange({ ...user, twoStep: true });
      reloadLog();
    } catch (err) {
      setMsg(err.message);
    }
  };
  const disable = async (e) => {
    e.preventDefault();
    try {
      await api.twoStep.disable(password, code);
      setPassword('');
      setCode('');
      setMsg('Two-step login is off.');
      onChange({ ...user, twoStep: false });
      reloadLog();
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <>
      <div className="panel admin__form">
        <h3>Two-step login</h3>
        {user.twoStep ? (
          <form className="admin__wide" onSubmit={disable}>
            <p className="muted">On. You need your password plus a code from your app.</p>
            <p className="muted">To turn it off: password + current code.</p>
            <div className="admin__inline">
              <input
                type="password"
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <input
                inputMode="numeric"
                placeholder="6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
              <button className="btn btn--sm">Turn off</button>
            </div>
          </form>
        ) : setup ? (
          <form className="admin__wide" onSubmit={enable}>
            <p className="muted">1. Scan with an authenticator app, or type the key in.</p>
            <img className="qr" src={setup.qr} alt="QR code for your authenticator app" width="220" height="220" />
            <p>
              <code className="secret">{setup.secret.match(/.{1,4}/g).join(' ')}</code>
            </p>
            <p className="muted">2. Enter the code it gives you.</p>
            <div className="admin__inline">
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
              <button className="btn btn--sm">Turn on</button>
            </div>
          </form>
        ) : (
          <div className="admin__wide">
            <p className="muted">Off. Turn it on so a stolen password isn't enough.</p>
            <button className="btn btn--sm" onClick={start}>
              Set up
            </button>
          </div>
        )}
        {msg && <p className="muted admin__wide">{msg}</p>}
        <p className="muted admin__wide">
          Lost your phone? Run this on the server:{' '}
          <code>npm run create-admin --prefix server -- your@email "new password" --no-two-step</code>
        </p>
      </div>

      <h3 className="admin__subhead">Recent activity</h3>
      <p className="muted">Last 90 days.</p>
      <table className="admin__table">
        <thead>
          <tr>
            <th>When</th>
            <th>What</th>
            <th>Account</th>
            <th>Details</th>
            <th>IP</th>
          </tr>
        </thead>
        <tbody>
          {(log ?? []).map((e) => (
            <tr key={e.id} className={/fail|lock|block/.test(e.type) ? 'warn' : ''}>
              <td>{new Date(e.createdAt).toLocaleString()}</td>
              <td>{EVENT_NAMES[e.type] ?? e.type}</td>
              <td>{e.email ?? ''}</td>
              <td>{e.detail ?? ''}</td>
              <td>{e.ip ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Settings() {
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState(null);
  const [loadError, setLoadError] = useState(null);
  useEffect(() => {
    api
      .nextRelease()
      .then((r) => setForm({ title: r?.title ?? '', date: r ? r.date.slice(0, 16) : '' }))
      .catch((err) => setLoadError(`Couldn't load the countdown: ${err.message}`));
  }, []);
  const save = async (e) => {
    e.preventDefault();
    try {
      await api.admin.setNextRelease(form.title ? { title: form.title, date: new Date(form.date).toISOString() } : {});
      setMsg(form.title ? 'Countdown updated.' : 'Countdown removed.');
    } catch (err) {
      setMsg(err.message);
    }
  };
  if (loadError) return <p className="error">{loadError}</p>;
  if (!form) return <p className="muted">Loading...</p>;
  return (
    <form className="panel admin__form" onSubmit={save}>
      <h3>Next release countdown</h3>
      <p className="muted admin__wide">Shown on the home page. Clear the title to hide it.</p>
      <label>
        <span>Release title</span>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </label>
      <label>
        <span>Date and time</span>
        <input type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
      </label>
      <div className="admin__actions">
        <button className="btn">Save</button>
        {msg && <span className="muted">{msg}</span>}
      </div>
      <ProfilePicture />
      <p className="muted admin__wide">
        Discount codes: create them in the Stripe Dashboard under Products → Coupons, then add a customer-facing
        promotion code. Shoppers can enter it on the Stripe checkout page.
      </p>
    </form>
  );
}

function Uploads({ kind, item, onChange }) {
  if (kind === 'releases') {
    return (
      <>
        <ImageUpload
          label="Cover art"
          hint="Square JPG/PNG/WebP, 1000×1000 or bigger. Every song on the release uses it."
          url={item.coverImage}
          path={`releases/${item.id}/cover`}
          onChange={onChange}
        />
        <div className="admin__wide">
          <strong>Songs on this release</strong>
          {item.tracks?.length ? (
            <ol className="admin__tracklist">
              {item.tracks.map((t) => (
                <li key={t.id}>
                  {t.title}
                  {!t.snippet && <span className="error"> (no audio yet)</span>}
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">No songs yet. Add them in Tracks and pick "{item.title}" as the release.</p>
          )}
        </div>
      </>
    );
  }
  if (kind === 'tracks') {
    return (
      <>
        <AudioUpload track={item} onChange={onChange} />
        <ImageUpload
          label={item.release?.type === 'Single' ? 'Cover' : 'Song cover (optional)'}
          hint={
            item.release?.type === 'Single'
              ? 'Also used for the single on the home and Music pages.'
              : 'Only if this song gets its own cover.'
          }
          url={item.release?.type === 'Single' ? item.coverImage : item.ownCoverImage}
          path={`tracks/${item.id}/cover`}
          onChange={onChange}
        />
      </>
    );
  }
  return <PhotoGallery product={item} onChange={onChange} />;
}

function ImageUpload({ label, hint, url, path, onChange }) {
  const [state, setState] = useState({ busy: false, error: null });
  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setState({ busy: true, error: null });
    try {
      onChange(await api.admin.upload(path, file));
      setState({ busy: false, error: null });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };
  const remove = async () => {
    if (!confirm(`Remove the ${label.toLowerCase()}?`)) return;
    onChange(await api.admin.removeFile(path));
  };
  return (
    <div className="upload">
      {url ? <img className="upload__preview" src={url} alt="" /> : <span className="upload__preview">No image</span>}
      <div className="upload__body">
        <strong>{label}</strong>
        <span>{hint}</span>
        <div className="upload__row">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={pick}
            disabled={state.busy}
            aria-label={`Upload ${label}`}
          />
          {url && (
            <button type="button" className="btn btn--sm btn--ghost" onClick={remove}>
              Remove
            </button>
          )}
          {state.busy && <span>Uploading...</span>}
        </div>
        {state.error && <span className="error">{state.error}</span>}
      </div>
    </div>
  );
}

const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const parseTime = (v) => {
  const m = /^(\d+):(\d{1,2})$/.exec(String(v).trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : Number(v) || 0;
};

function AudioUpload({ track, onChange }) {
  const [start, setStart] = useState(fmt(track.snippetStart ?? 0));
  const [state, setState] = useState({ busy: false, error: null, note: null });
  const go = async (fn, note) => {
    setState({ busy: true, error: null, note: null });
    try {
      const t = await fn();
      onChange(t);
      setState({ busy: false, error: null, note: note(t) });
    } catch (err) {
      setState({ busy: false, error: err.message, note: null });
    }
  };
  const pick = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file)
      go(
        () => api.admin.upload(`tracks/${track.id}/audio`, file, { start: parseTime(start) }),
        (t) => `Clip starts at ${fmt(t.snippetStart)} (${fmt(t.duration)} total).`,
      );
  };
  return (
    <div className="upload upload--audio">
      <div className="upload__body">
        <strong>Song</strong>
        <span>WAV, FLAC or MP3, max 200 MB. The site only plays a 30 sec clip.</span>
        {track.snippet ? (
          <audio className="upload__audio" controls src={track.snippet} preload="metadata" />
        ) : (
          <span className="error">No audio yet.</span>
        )}
        <div className="upload__row">
          <label className="upload__start">
            Snippet starts at{' '}
            <input
              type="text"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              aria-label="Snippet start (m:ss)"
            />
          </label>
          <input
            type="file"
            accept=".wav,.flac,.mp3,audio/wav,audio/flac,audio/mpeg"
            onChange={pick}
            disabled={state.busy}
            aria-label="Upload song"
          />
          {track.hasOriginal && (
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              disabled={state.busy}
              onClick={() =>
                go(
                  () => api.admin.recut(track.id, parseTime(start)),
                  (t) => `Re-cut from ${fmt(t.snippetStart)}.`,
                )
              }
            >
              Re-cut snippet
            </button>
          )}
          {state.busy && <span>Working... big files take a minute</span>}
        </div>
        {state.note && <span className="success">{state.note}</span>}
        {state.error && <span className="error">{state.error}</span>}
      </div>
    </div>
  );
}

function ProfilePicture() {
  const [url, setUrl] = useState(undefined);
  const [error, setError] = useState(null);
  useEffect(() => {
    api
      .profileImage()
      .then((r) => setUrl(r.url))
      .catch((err) => setError(`Couldn't load the profile picture: ${err.message}`));
  }, []);
  if (error) return <p className="error admin__wide">{error}</p>;
  if (url === undefined) return null;
  return (
    <>
      <h3>Profile picture</h3>
      <ImageUpload
        label="Profile picture"
        hint="Goes on the About page. Square, 800×800+."
        url={url}
        path="profile-image"
        onChange={(r) => setUrl(r.url)}
      />
    </>
  );
}

// first photo is the main one
function PhotoGallery({ product, onChange }) {
  const [state, setState] = useState({ busy: false, progress: null, error: null, note: null });
  const [dragFrom, setDragFrom] = useState(null);
  const images = product.images ?? [];

  const add = async (fileList) => {
    const files = [...fileList].filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (!files.length) return;
    setState({ busy: true, progress: `0 of ${files.length}`, error: null, note: null });
    try {
      const updated = await api.admin.uploadPhotos(product.id, files, (done, total) =>
        setState((s) => ({ ...s, progress: `${done} of ${total}` })),
      );
      onChange(updated);
      setState({
        busy: false,
        progress: null,
        error: null,
        note: `${files.length - updated.skipped.length} photo(s) added.${updated.skipped.length ? ` Skipped (not JPG/PNG/WebP): ${updated.skipped.join(', ')}` : ''}`,
      });
    } catch (err) {
      setState({ busy: false, progress: null, error: err.message, note: null });
    }
  };
  const save = async (list) => {
    try {
      onChange(await api.admin.setPhotos(product.id, list));
    } catch (err) {
      setState((s) => ({ ...s, error: err.message }));
    }
  };
  const move = (from, to) => {
    if (to < 0 || to >= images.length || from === to) return;
    const list = [...images];
    const [x] = list.splice(from, 1);
    list.splice(to, 0, x);
    save(list);
  };
  const remove = (n) => {
    if (confirm('Remove this photo?')) save(images.filter((_, k) => k !== n));
  };

  return (
    <div className="admin__wide photos">
      <strong>Photos ({images.length})</strong>
      <span className="muted"> · Drag to reorder. First one is the main photo.</span>
      <label
        className={`photos__drop ${state.busy ? 'is-busy' : ''}`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) e.preventDefault();
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files.length) {
            e.preventDefault();
            add(e.dataTransfer.files);
          }
        }}
      >
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={state.busy}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = '';
          }}
          aria-label="Add photos"
        />
        {state.busy ? `Uploading... ${state.progress}` : 'Click or drop photos here'}
      </label>
      {state.note && <p className="success">{state.note}</p>}
      {state.error && <p className="error">{state.error}</p>}
      {images.length > 0 && (
        <ol className="photos__grid">
          {images.map((src, n) => (
            <li
              key={src}
              draggable
              onDragStart={() => setDragFrom(n)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom !== null) move(dragFrom, n);
                setDragFrom(null);
              }}
              className={n === 0 ? 'is-main' : ''}
            >
              <img src={src} alt={`Photo ${n + 1}`} />
              {n === 0 && <span className="photos__main">Main</span>}
              <div className="photos__btns">
                <button type="button" onClick={() => move(n, n - 1)} disabled={n === 0} aria-label="Move left">
                  ←
                </button>
                <button type="button" onClick={() => remove(n)} aria-label="Remove photo">
                  ×
                </button>
                <button
                  type="button"
                  onClick={() => move(n, n + 1)}
                  disabled={n === images.length - 1}
                  aria-label="Move right"
                >
                  →
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

import { api } from '../api.js';
import { useFetch } from '../useFetch.js';

const DEFAULT_PHOTO = '/about.webp';

export default function About() {
  const { data } = useFetch(api.profileImage);
  return (
    <section className="page about">
      <div className="about__art">
        <div className="avatar" style={{ width: 340 }}>
          <img
            src={data?.url ?? DEFAULT_PHOTO}
            alt={data?.url ? 'Static Records' : 'The moon at night, in blue'}
            width="340"
            height="340"
          />
        </div>
      </div>
      <div className="about__text">
        <h1 className="page-title">About</h1>
        <p className="about__lead">Static Records makes music.</p>
        <p>Static Records is the home for the music, the merch and whatever comes next.</p>
      </div>
    </section>
  );
}

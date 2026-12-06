// youtube.com/watch?v=<id>. null hides the section.
export const FEATURED_VIDEO = {
  youtubeId: null,
  title: 'Official Video',
};

export const SOCIALS = [
  { name: 'Instagram', href: '#', handle: '#####' },
  { name: 'TikTok', href: '#', handle: '#####' },
  { name: 'YouTube', href: '#', handle: '#####' },
  { name: 'Spotify', href: '#', handle: '#####' },
  { name: 'Apple Music', href: '#', handle: '#####' },
  { name: 'SoundCloud', href: '#', handle: '#####' },
];

// { date: '2027-03-14', city: 'Atlanta, GA', venue: 'The Masquerade', tickets: 'https://...' }
export const TOUR_DATES = [];

// not linked anywhere. Override with VITE_ADMIN_PATH in client/.env
export const ADMIN_PATH = import.meta.env.VITE_ADMIN_PATH || '/backstage';

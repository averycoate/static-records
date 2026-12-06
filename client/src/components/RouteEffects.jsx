import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ADMIN_PATH } from '../site.js';

const TITLES = {
  '/': 'Static Records',
  '/music': 'Music',
  '/store': 'Store',
  '/tour': 'Tour',
  '/about': 'About',
  '/cart': 'Cart',
  '/checkout': 'Checkout',
  '/orders': 'Find your order',
  [ADMIN_PATH]: 'Admin',
  '/terms': 'Terms',
  '/privacy': 'Privacy',
  '/refunds': 'Refunds',
  '/search': 'Search',
};

export default function RouteEffects() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    const t = TITLES[pathname];
    if (t) document.title = pathname === '/' ? t : `${t} · Static Records`;
    const main = document.querySelector('main');
    if (!main) return;
    main.classList.remove('route-in');
    void main.offsetWidth; // restart the fade-in
    main.classList.add('route-in');
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps -- not on #hash jumps
  return null;
}

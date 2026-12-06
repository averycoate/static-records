import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { ADMIN_PATH } from './site.js';

const Admin = lazy(() => import('./pages/Admin.jsx'));
const OrderLookup = lazy(() => import('./pages/OrderLookup.jsx'));
const Checkout = lazy(() => import('./pages/Checkout.jsx'));
import Navbar from './components/Navbar.jsx';
import SiteFooter from './components/SiteFooter.jsx';
import HeroArt from './components/HeroArt.jsx';
import NowPlaying from './components/NowPlaying.jsx';
import Home from './pages/Home.jsx';
import Music from './pages/Music.jsx';
import Store from './pages/Store.jsx';
import Product from './pages/Product.jsx';
import Cart from './pages/Cart.jsx';
import About from './pages/About.jsx';
import Search from './pages/Search.jsx';
import NotFound from './pages/NotFound.jsx';
import Legal from './pages/Legal.jsx';
import Tour from './pages/Tour.jsx';
import OrderSuccess from './pages/OrderSuccess.jsx';
import TrackPage from './pages/TrackPage.jsx';
import Release from './pages/Release.jsx';
import RouteEffects from './components/RouteEffects.jsx';
import MailingPopup from './components/MailingPopup.jsx';

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <div className="grain" aria-hidden="true" />
      <Navbar />
      <main>
        {!pathname.startsWith(ADMIN_PATH) && <HeroArt dim={pathname !== '/'} />}
        <Suspense fallback={<section className="page" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/music" element={<Music />} />
            <Route path="/music/release/:id" element={<Release />} />
            <Route path="/music/:id" element={<TrackPage />} />
            <Route path="/store" element={<Store />} />
            <Route path="/store/:id" element={<Product />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/order/success" element={<OrderSuccess />} />
            <Route path="/tour" element={<Tour />} />
            <Route path="/orders" element={<OrderLookup />} />
            <Route path={ADMIN_PATH} element={<Admin />} />
            <Route path="/about" element={<About />} />
            <Route path="/search" element={<Search />} />
            <Route path="/terms" element={<Legal page="terms" />} />
            <Route path="/privacy" element={<Legal page="privacy" />} />
            <Route path="/refunds" element={<Legal page="refunds" />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <SiteFooter />
      <NowPlaying />
      {!pathname.startsWith(ADMIN_PATH) && <MailingPopup />}
      <RouteEffects />
    </>
  );
}

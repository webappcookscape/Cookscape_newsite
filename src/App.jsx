import React, { useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import './App.css';
import './PremiumUI.css';
import Home from './pages/Home';
import BlogIndex from './pages/BlogIndex';
import BlogPost from './pages/BlogPost';
import Careers from './pages/Careers';
import CareersApply from './pages/CareersApply';
import Gallery from './pages/Gallery';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import ImageNamer from './pages/ImageNamer';
import GetQuote from './pages/GetQuote';
import ThankYou from './pages/ThankYou';
import Navbar from './components/Navbar';
import FloatingActions from './FloatingActions';
import OfferModal from './components/OfferModal';
import SegmentAutoScroll from './components/SegmentAutoScroll';

function AppContent() {
  const location = useLocation();
  const isFirstRender = useRef(true);
  const isStandaloneQuotePage =
    location.pathname === '/get-quote' ||
    location.pathname === '/quote' ||
    location.pathname === '/thank-you';

  // Scroll to top or specific anchor on route change (robust to lazy loaded components)
  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      let attempts = 0;
      const scrollToElement = () => {
        const element = document.getElementById(id);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        } else if (attempts < 30) { // Poll for up to 3 seconds (30 * 100ms)
          attempts++;
          setTimeout(scrollToElement, 100);
        }
      };
      // Short delay for the initial page load/transition
      setTimeout(scrollToElement, 100);
    } else {
      const queryParams = new URLSearchParams(location.search);
      if (location.pathname === '/portfolio' && queryParams.has('category')) {
        return;
      }
      window.scrollTo(0, 0);
    }

    // Google Tag (gtag.js) SPA pageview tracking
    if (typeof window.gtag === 'function') {
      window.gtag('config', 'AW-18450663698', {
        page_path: location.pathname + location.search,
      });
    }

    // Meta Pixel (fbq) SPA pageview tracking
    if (isFirstRender.current) {
      isFirstRender.current = false;
    } else if (typeof window.fbq === 'function') {
      window.fbq('track', 'PageView');
    }
  }, [location]);

  return (
    <div className="app-wrapper">
      {/* 4-Corner Mesh Gradient Background */}
      <div className="bg-mesh"></div>
      
      {!isStandaloneQuotePage && <Navbar />}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/blog" element={<BlogIndex />} />
        <Route path="/blog/:id" element={<BlogPost />} />
        <Route path="/careers" element={<Careers />} />
        <Route path="/careers/apply" element={<CareersApply />} />
        <Route path="/apply" element={<CareersApply />} />
        <Route path="/portfolio" element={<Gallery />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        {/* Development utility only: disabled on production builds */}
        {import.meta.env.DEV && <Route path="/rename-gallery" element={<ImageNamer />} />}
        <Route path="/get-quote" element={<GetQuote />} />
        <Route path="/quote" element={<GetQuote />} />
        <Route path="/thank-you" element={<ThankYou />} />
      </Routes>

      {!isStandaloneQuotePage && <SegmentAutoScroll threshold={0.85} />}
      {/* Hide lead consultation pop-up form on careers, application, and standalone get-quote pages */}
      {!location.pathname.startsWith('/careers') &&
        location.pathname !== '/apply' &&
        !isStandaloneQuotePage && (
          <OfferModal />
        )}
      {!isStandaloneQuotePage && <FloatingActions />}
    </div>
  );
}

function App() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '');

  return (
    <HelmetProvider>
      <Router basename={basename} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AppContent />
      </Router>
    </HelmetProvider>
  );
}

export default App;

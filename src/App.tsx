import React, { useCallback, useEffect, useState } from 'react';
import { AdminPrivacyShield } from './components/AdminPrivacyShield';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseProvider, useFirebase } from './contexts/FirebaseContext';
import { fetchPublishedPortfolio } from './lib/portfolioService';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import type { PortfolioData } from './types/portfolio';

interface PortfolioBridge {
  applyPublishedData: (data: PortfolioData, photoUrl: string) => void;
  setPaused: (paused: boolean) => void;
}

declare global {
  interface Window {
    __mohanPortfolioBridge?: PortfolioBridge;
    __onPortfolioBridgeReady?: () => void;
    __navigateApp?: (path: string) => void;
  }
}

function normalizePath(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean;
}

function RouterShell() {
  const { signingIn } = useFirebase();
  const [path, setPath] = useState<string>(() => normalizePath(window.location.pathname));
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    return attr === 'light' ? 'light' : 'dark';
  });

  const navigate = useCallback((nextPath: string) => {
    const clean = normalizePath(nextPath);
    if (normalizePath(window.location.pathname) !== clean) {
      window.history.pushState({}, '', clean);
    }
    setPath(clean);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    window.__navigateApp = navigate;
    const onPopState = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [navigate]);

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('mohan_ascii_theme', next);
    } catch {
      // ignore storage failure
    }
    const glyph = document.getElementById('theme-glyph');
    const label = document.getElementById('theme-label');
    if (glyph) glyph.textContent = next === 'light' ? '○' : '◐';
    if (label) label.textContent = next === 'light' ? 'LIGHT' : 'DARK';
  }, [theme]);

  const syncPublicPortfolio = useCallback(async () => {
    try {
      const published = await fetchPublishedPortfolio();
      if (published.hasRemote && window.__mohanPortfolioBridge) {
        window.__mohanPortfolioBridge.applyPublishedData(published.data, published.photoUrl);
      }
    } catch (error) {
      console.error('Failed to sync published portfolio:', error);
    }
  }, []);

  useEffect(() => {
    const isAdminRoute = path === '/admin' || path === '/admin/login';
    document.documentElement.classList.toggle('is-admin-route', isAdminRoute);
    const robotsContent = isAdminRoute
      ? 'noindex, nofollow'
      : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
    for (const name of ['robots', 'googlebot']) {
      const meta = document.querySelector(`meta[name="${name}"]`);
      if (meta) {
        meta.setAttribute('content', robotsContent);
      }
    }
    if (isAdminRoute) {
      document.body.classList.remove('is-preloading');
      document.title =
        path === '/admin/login'
          ? 'Owner Sign In — Mohan Rathod'
          : 'Admin Studio — Mohan Rathod';
      window.__mohanPortfolioBridge?.setPaused(true);
    } else {
      document.title = 'Mohan Rathod — AI/ML Engineer & Full-Stack Developer | SIT Tumkur';
      window.__mohanPortfolioBridge?.setPaused(false);
    }
  }, [path]);

  useEffect(() => {
    window.__onPortfolioBridgeReady = () => {
      void syncPublicPortfolio();
    };
    if (window.__mohanPortfolioBridge) {
      void syncPublicPortfolio();
    }
  }, [syncPublicPortfolio]);

  if (path === '/admin/login') {
    return (
      <AdminPrivacyShield suppressFocusBlur={signingIn}>
        <AdminLoginPage onNavigate={navigate} theme={theme} onToggleTheme={toggleTheme} />
      </AdminPrivacyShield>
    );
  }

  if (path === '/admin') {
    return (
      <AdminPrivacyShield suppressFocusBlur={signingIn}>
        <AdminDashboardPage
          onNavigate={navigate}
          theme={theme}
          onToggleTheme={toggleTheme}
          onPublishedChange={syncPublicPortfolio}
        />
      </AdminPrivacyShield>
    );
  }

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <RouterShell />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}

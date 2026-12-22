import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, clearTokens, hasSession, setUnauthorizedHandler } from './api.js';
import { Loading } from './components.jsx';
import { KarburLogo } from './brand.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import StationsPage from './pages/StationsPage.jsx';
import UsersPage from './pages/UsersPage.jsx';
import AgentsPage from './pages/AgentsPage.jsx';
import ReservationsPage from './pages/ReservationsPage.jsx';
import TransactionsPage from './pages/TransactionsPage.jsx';
import RefundsPage from './pages/RefundsPage.jsx';
import AuditPage from './pages/AuditPage.jsx';

const SUPER_ADMIN_NAV = [
  { id: 'dashboard', label: 'Tableau de bord', glyph: '▦' },
  { id: 'stations', label: 'Stations', glyph: '⌂' },
  { id: 'users', label: 'Utilisateurs', glyph: '◍' },
  { id: 'agents', label: 'Agents', glyph: '◎' },
  { id: 'reservations', label: 'Réservations', glyph: '✓' },
  { id: 'transactions', label: 'Transactions', glyph: '⇄' },
  { id: 'refunds', label: 'Remboursements', glyph: '↺' },
  { id: 'audit', label: "Journal d'audit", glyph: '≡' },
];

const STATION_ADMIN_NAV = [
  { id: 'dashboard', label: 'Tableau de bord', glyph: '▦' },
  { id: 'stations', label: 'Ma station', glyph: '⌂' },
  { id: 'users', label: 'Clients', glyph: '◍' },
  { id: 'agents', label: 'Agents', glyph: '◎' },
  { id: 'reservations', label: 'Réservations', glyph: '✓' },
  { id: 'transactions', label: 'Transactions', glyph: '⇄' },
  { id: 'refunds', label: 'Remboursements', glyph: '↺' },
];

const ADMIN_ROLES = ['ADMIN', 'STATION_ADMIN'];

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [page, setPage] = useState('dashboard');
  const [loginNotice, setLoginNotice] = useState(null);
  const [showLogin, setShowLogin] = useState(false);
  const [pendingRefunds, setPendingRefunds] = useState(null);

  const isSuper = user?.role === 'ADMIN';
  const nav = useMemo(() => (isSuper ? SUPER_ADMIN_NAV : STATION_ADMIN_NAV), [isSuper]);

  const handleUnauthorized = useCallback(() => {
    clearTokens();
    setUser(null);
    setShowLogin(true);
    setLoginNotice('Votre session a expiré. Veuillez vous reconnecter.');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleUnauthorized);
    let cancelled = false;
    (async () => {
      if (!hasSession()) {
        setBooting(false);
        return;
      }
      try {
        const me = await api.me();
        if (cancelled) return;
        if (ADMIN_ROLES.includes(me?.role)) setUser(me);
        else {
          clearTokens();
          setShowLogin(true);
          setLoginNotice('Ce compte n’a pas les droits d’administration.');
        }
      } catch {
        if (!cancelled) clearTokens();
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
    };
  }, [handleUnauthorized]);

  const refreshPendingRefunds = useCallback(() => {
    if (!user || !ADMIN_ROLES.includes(user.role)) return;
    api
      .refundRequests({ status: 'PENDING', limit: 1 })
      .then((result) => setPendingRefunds(result.meta?.total ?? 0))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    refreshPendingRefunds();
  }, [refreshPendingRefunds, page]);

  function logout() {
    api.logout();
    setUser(null);
    setPage('dashboard');
    setShowLogin(false);
    setLoginNotice(null);
  }

  if (booting) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Loading label="Vérification de la session…" />
      </div>
    );
  }

  if (!user) {
    if (!showLogin) {
      return <LandingPage onLoginClick={() => setShowLogin(true)} />;
    }
    return (
      <LoginPage
        notice={loginNotice}
        onBack={() => {
          setLoginNotice(null);
          setShowLogin(false);
        }}
        onLogin={(nextUser) => {
          setLoginNotice(null);
          setShowLogin(false);
          setUser(nextUser);
        }}
      />
    );
  }

  const stationLabel = user.station?.name || user.stationName || null;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-head">
          <span className="brand-mark">
            <KarburLogo size={30} />
            Karbur
          </span>
          <small>{isSuper ? 'Administration du réseau' : 'Espace de la station'}</small>
        </div>
        <nav className="sidebar-nav" aria-label="Navigation principale">
          {nav.map((item) => (
            <button
              key={item.id}
              type="button"
              className={page === item.id ? 'is-active' : ''}
              onClick={() => setPage(item.id)}
              aria-current={page === item.id ? 'page' : undefined}
            >
              <span className="nav-glyph" aria-hidden="true">
                {item.glyph}
              </span>
              {item.label}
              {item.id === 'refunds' && pendingRefunds > 0 ? (
                <span className="badge badge--filled" style={{ marginLeft: 'auto' }}>
                  {pendingRefunds}
                </span>
              ) : null}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="sidebar-user" title={user.fullName}>
            {user.fullName}
          </div>
          <div className="sidebar-role">
            {isSuper ? 'Super administrateur' : 'Administrateur de station'}
            {!isSuper && stationLabel ? ` · ${stationLabel}` : ''}
          </div>
          <div className="sidebar-role">{user.phone}</div>
          <button type="button" className="sidebar-logout" onClick={logout}>
            Se déconnecter
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="content">
          {page === 'dashboard' ? <DashboardPage onNavigate={setPage} user={user} /> : null}
          {page === 'stations' ? <StationsPage user={user} /> : null}
          {page === 'users' ? <UsersPage user={user} /> : null}
          {page === 'agents' ? <AgentsPage user={user} /> : null}
          {page === 'reservations' ? <ReservationsPage /> : null}
          {page === 'transactions' ? <TransactionsPage /> : null}
          {page === 'refunds' ? <RefundsPage user={user} onChanged={refreshPendingRefunds} /> : null}
          {page === 'audit' && isSuper ? <AuditPage /> : null}
        </div>
      </main>
    </div>
  );
}

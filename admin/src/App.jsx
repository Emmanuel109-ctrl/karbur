import { useCallback, useEffect, useState } from 'react';
import { api, clearTokens, hasSession, setUnauthorizedHandler } from './api.js';
import { Loading } from './components.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import StationsPage from './pages/StationsPage.jsx';
import AgentsPage from './pages/AgentsPage.jsx';
import ReservationsPage from './pages/ReservationsPage.jsx';
import TransactionsPage from './pages/TransactionsPage.jsx';
import RefundsPage from './pages/RefundsPage.jsx';
import AuditPage from './pages/AuditPage.jsx';

const NAV = [
  { id: 'dashboard', label: 'Tableau de bord', glyph: '▦' },
  { id: 'stations', label: 'Stations', glyph: '⌂' },
  { id: 'agents', label: 'Agents', glyph: '◎' },
  { id: 'reservations', label: 'Réservations', glyph: '✓' },
  { id: 'transactions', label: 'Transactions', glyph: '⇄' },
  { id: 'refunds', label: 'Remboursements', glyph: '↺' },
  { id: 'audit', label: "Journal d'audit", glyph: '≡' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [page, setPage] = useState('dashboard');
  const [loginNotice, setLoginNotice] = useState(null);
  const [pendingRefunds, setPendingRefunds] = useState(null);

  const handleUnauthorized = useCallback(() => {
    clearTokens();
    setUser(null);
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
        if (me?.role === 'ADMIN') setUser(me);
        else {
          clearTokens();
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
    if (!user) return;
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
    return (
      <LoginPage
        notice={loginNotice}
        onLogin={(nextUser) => {
          setLoginNotice(null);
          setUser(nextUser);
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-head">
          <span className="brand-mark">
            <span className="brand-glyph">S</span>
            Stations Carburant
          </span>
          <small>Administration</small>
        </div>
        <nav className="sidebar-nav" aria-label="Navigation principale">
          {NAV.map((item) => (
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
          <div className="sidebar-role">Administrateur · {user.phone}</div>
          <button type="button" className="sidebar-logout" onClick={logout}>
            Se déconnecter
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="content">
          {page === 'dashboard' ? <DashboardPage onNavigate={setPage} /> : null}
          {page === 'stations' ? <StationsPage /> : null}
          {page === 'agents' ? <AgentsPage /> : null}
          {page === 'reservations' ? <ReservationsPage /> : null}
          {page === 'transactions' ? <TransactionsPage /> : null}
          {page === 'refunds' ? <RefundsPage onChanged={refreshPendingRefunds} /> : null}
          {page === 'audit' ? <AuditPage /> : null}
        </div>
      </main>
    </div>
  );
}

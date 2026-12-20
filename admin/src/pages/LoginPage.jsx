import { useState } from 'react';
import { api, ApiError } from '../api.js';
import { ErrorBanner } from '../components.jsx';

export default function LoginPage({ onLogin, notice }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    setError(null);
    if (phone.trim().length < 8) {
      setError('Saisissez le numéro de téléphone du compte administrateur.');
      return;
    }
    if (!password) {
      setError('Saisissez votre mot de passe.');
      return;
    }
    setLoading(true);
    try {
      const user = await api.login(phone.trim(), password);
      onLogin(user);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'FORBIDDEN') setError(err.message);
        else if (err.status === 401) setError('Téléphone ou mot de passe incorrect.');
        else setError(err.displayMessage);
      } else {
        setError('Connexion impossible pour le moment.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-brand">
        <span className="brand-mark">
          <span className="brand-glyph">S</span>
          Stations Carburant
        </span>
        <div>
          <h1>Administration de la plateforme</h1>
          <p>
            Gérez les stations, les agents, les réservations et les transactions. Suivez l’activité et traitez les
            demandes de remboursement depuis un seul espace.
          </p>
        </div>
        <small>Stations Carburant — espace réservé aux administrateurs</small>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <h2>Connexion</h2>
          <p>Accédez à l’espace d’administration avec votre compte.</p>
          {notice ? <ErrorBanner message={notice} /> : null}
          <form onSubmit={submit} noValidate>
            <label className="field">
              <span className="field-label">Numéro de téléphone</span>
              <input
                className="input"
                type="tel"
                autoComplete="username"
                placeholder="+237 6 90 00 00 01"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                disabled={loading}
                autoFocus
              />
            </label>
            <label className="field">
              <span className="field-label">Mot de passe</span>
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loading}
              />
            </label>
            {error ? <ErrorBanner message={error} onClose={() => setError(null)} /> : null}
            <button type="submit" className="btn btn--primary btn--block" disabled={loading}>
              {loading ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
          <div className="login-demo">
            <strong>Compte de démonstration</strong>
            Administrateur : +237 6 90 00 00 01 — mot de passe : Passer123
          </div>
        </div>
      </section>
    </div>
  );
}

import { BrandScene } from '../illustrations.jsx';
import { KarburLogo } from '../brand.jsx';
import { useState } from 'react';
import { api, ApiError } from '../api.js';
import { ErrorBanner } from '../components.jsx';

export default function LoginPage({ onLogin, notice, onBack }) {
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
          <KarburLogo size={32} />
          Karbur
        </span>
        <div className="login-brand-copy">
          <h1>Administration de la plateforme</h1>
          <p>
            Super administrateur du réseau ou administrateur d’une station : gérez les stations, les agents, les clients, les
            réservations et les transactions depuis un espace adapté à votre rôle.
          </p>
        </div>
        <BrandScene />
        <small>Karbur · espace réservé aux administrateurs</small>
      </section>

      <section className="login-panel">
        <div className="login-card">
          {onBack ? (
            <button type="button" className="login-back" onClick={onBack}>
              ← Retour à l’accueil
            </button>
          ) : null}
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
                placeholder="+229 97 00 00 01"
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
            <strong>Comptes de démonstration</strong>
            <div>Super administrateur : +229 97 00 00 01</div>
            <div>Administrateur de station : +229 97 00 00 05 (Cotonou Centre)</div>
            <div>Mot de passe : Passer123</div>
          </div>
        </div>
      </section>
    </div>
  );
}

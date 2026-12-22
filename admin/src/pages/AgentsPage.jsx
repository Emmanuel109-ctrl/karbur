import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api.js';
import { ErrorBanner, Field, Loading, Notice, PageHeader } from '../components.jsx';
import { fmtDate } from '../format.js';

function normalizePhone(raw) {
  return raw.replace(/[\s.\-()]/g, '');
}

export default function AgentsPage({ user }) {
  const isSuper = user?.role === 'ADMIN';
  const [stations, setStations] = useState([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+229');
  const [stationId, setStationId] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null);
  const [agents, setAgents] = useState([]);
  const [agentsLoading, setAgentsLoading] = useState(true);
  const [agentsError, setAgentsError] = useState(null);

  const loadAgents = useCallback(async () => {
    setAgentsLoading(true);
    setAgentsError(null);
    try {
      const page = await api.agents({ limit: 100 });
      setAgents(page.data || []);
    } catch (err) {
      setAgentsError(err instanceof ApiError ? err.displayMessage : 'Chargement des agents impossible.');
    } finally {
      setAgentsLoading(false);
    }
  }, []);

  useEffect(() => {
    api
      .stations({ limit: 100 })
      .then((page) => {
        setStations(page.data);
        if (page.data.length && !stationId) setStationId(page.data[0].id);
      })
      .catch((err) => setError(err instanceof ApiError ? err.displayMessage : 'Chargement des stations impossible.'));
    loadAgents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setCreated(null);

    const cleanPhone = normalizePhone(phone);
    const cleanName = fullName.trim();
    if (cleanName.length < 2) return setError('Indiquez le nom complet de l’agent.');
    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone)) return setError('Numéro de téléphone invalide. Exemple : +229970000005.');
    if (!stationId) return setError('Choisissez la station rattachée à l’agent.');
    if (password && password.length < 6) return setError('Le mot de passe doit contenir au moins 6 caractères.');

    setBusy(true);
    try {
      const agent = await api.createAgent({
        phone: cleanPhone,
        fullName: cleanName,
        stationId,
        password: password || undefined,
      });
      const station = stations.find((item) => item.id === stationId);
      setCreated({ agent, stationName: station?.name || '—', password: password || 'Passer123' });
      setFullName('');
      setPhone('+229');
      setPassword('');
      loadAgents();
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Création de l’agent impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title={isSuper ? 'Agents du réseau' : 'Agents de la station'}
        subtitle={
          isSuper
            ? 'Consultez les agents de chaque station. Les comptes agents sont créés par l’administrateur de leur station.'
            : 'Créez les comptes des agents de votre station. Ils se connectent ensuite dans l’application mobile.'
        }
      />

      <ErrorBanner message={error} onClose={() => setError(null)} />

      {created ? (
        <div className="panel mb-16">
          <div className="panel-head">
            <div>
              <h2>Agent créé</h2>
              <p>Communiquez ces identifiants à l’agent.</p>
            </div>
            <button type="button" className="icon-btn" onClick={() => setCreated(null)} aria-label="Fermer">
              ✕
            </button>
          </div>
          <div className="panel-body">
            <div className="details-grid">
              <div className="detail">
                <span className="detail-label">Nom complet</span>
                <span className="detail-value detail-value--strong">{created.agent.fullName}</span>
              </div>
              <div className="detail">
                <span className="detail-label">Station</span>
                <span className="detail-value">{created.stationName}</span>
              </div>
              <div className="detail">
                <span className="detail-label">Téléphone (identifiant)</span>
                <span className="detail-value mono">{created.agent.phone}</span>
              </div>
              <div className="detail">
                <span className="detail-label">Mot de passe</span>
                <span className="detail-value mono">{created.password}</span>
              </div>
            </div>
            <Notice
              message="Sur l’application mobile, l’agent choisit « Mot de passe », saisit son téléphone et ce mot de passe."
            />
          </div>
        </div>
      ) : null}

      {!isSuper ? (
        <div className="two-col">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Nouvel agent de station</h2>
                <p>Le compte donne accès à la gestion de la station et à la validation des retraits.</p>
              </div>
            </div>
            <div className="panel-body">
            <form className="form-grid" onSubmit={submit} noValidate>
              <Field label="Nom complet *">
                <input className="input" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Ex. : Jean Mbappe" disabled={busy} />
              </Field>
              <Field label="Téléphone *" hint="Format international, ex. +229970000005">
                <input className="input" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} disabled={busy} />
              </Field>
              <Field label="Station rattachée *" hint={isSuper ? undefined : 'Les agents sont rattachés à votre station.'}>
                <select className="select" value={stationId} onChange={(event) => setStationId(event.target.value)} disabled={busy || !isSuper}>
                  {stations.length === 0 ? <option value="">Aucune station</option> : null}
                  {stations.map((station) => (
                    <option key={station.id} value={station.id}>
                      {station.name} — {station.city}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Mot de passe" hint="Laisser vide pour utiliser Passer123">
                <input
                  className="input"
                  type="text"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Passer123"
                  disabled={busy}
                />
              </Field>
              <div className="span-2" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn--primary" disabled={busy || stations.length === 0}>
                  {busy ? 'Création…' : 'Créer l’agent'}
                </button>
              </div>
            </form>
          </div>
        </section>

          <div className="info-box">
            <strong>Gestion d’une station.</strong> Depuis l’application mobile, un agent peut :
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, display: 'grid', gap: 4 }}>
              <li>déclarer un produit disponible ou indisponible ;</li>
              <li>modifier le prix par litre et la quantité réservable ;</li>
              <li>consulter les réservations de sa station ;</li>
              <li>valider un retrait en scannant le QR code du client ;</li>
              <li>refuser une réservation et libérer la quantité.</li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="info-box">
          <strong>Création réservée à l’administrateur de station.</strong> Chaque administrateur de station crée les comptes
          agents de sa station depuis son espace. En super administrateur, vous consultez ici l’ensemble des agents du réseau.
        </div>
      )}

      <section className="panel mt-16">
        <div className="panel-head">
          <div>
            <h2>Agents et stations</h2>
            <p>Chaque compte agent est rattaché à une seule station, celle qu’il gère dans l’application mobile.</p>
          </div>
          <button type="button" className="btn btn--ghost btn--small" onClick={loadAgents} disabled={agentsLoading}>
            {agentsLoading ? 'Chargement…' : 'Actualiser'}
          </button>
        </div>
        {agentsError ? <ErrorBanner message={agentsError} onClose={() => setAgentsError(null)} /> : null}
        {agentsLoading && agents.length === 0 ? (
          <Loading label="Chargement des agents…" />
        ) : agents.length === 0 ? (
          <div className="state-box">
            <strong>Aucun agent pour le moment</strong>
            <span>Les comptes créés par l’administrateur de la station apparaîtront dans cette liste.</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>Téléphone</th>
                  <th>Station rattachée</th>
                  <th>Compte créé le</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((agent) => (
                  <tr key={agent.id}>
                    <td className="cell-strong">{agent.fullName}</td>
                    <td className="cell-mono">{agent.phone}</td>
                    <td>
                      {agent.stationName ? (
                        <>
                          {agent.stationName}
                          {agent.stationCity ? <span className="cell-sub">{agent.stationCity}</span> : null}
                        </>
                      ) : (
                        <span className="muted">Aucune station</span>
                      )}
                    </td>
                    <td className="nowrap">{fmtDate(agent.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

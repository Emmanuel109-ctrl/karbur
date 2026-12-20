import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api.js';
import { ErrorBanner, Loading, PageHeader, StatusBadge, toneForReservation } from '../components.jsx';
import { RESERVATION_STATUS, fmtDateTime, fmtFcfa, toIsoEnd, toIsoStart } from '../format.js';

export default function DashboardPage({ onNavigate }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [applied, setApplied] = useState({ from: '', to: '' });
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [pendingRefunds, setPendingRefunds] = useState([]);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (range) => {
    setLoading(true);
    setError(null);
    const params = { from: toIsoStart(range.from), to: toIsoEnd(range.to) };
    try {
      const [statsData, reservationsPage, refundsPage] = await Promise.all([
        api.stats(params),
        api.reservations({ limit: 8 }),
        api.refundRequests({ status: 'PENDING', limit: 5 }),
      ]);
      setStats(statsData);
      setRecent(reservationsPage.data);
      setPendingRefunds(refundsPage.data);
      setPendingTotal(refundsPage.meta.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Chargement du tableau de bord impossible.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(applied);
  }, [load, applied]);

  function applyRange(event) {
    event.preventDefault();
    if (from && to && from > to) {
      setError('La date de début doit précéder la date de fin.');
      return;
    }
    setApplied({ from, to });
  }

  function resetRange() {
    setFrom('');
    setTo('');
    setApplied({ from: '', to: '' });
  }

  const rangeLabel = applied.from || applied.to
    ? `Du ${applied.from || 'début'} au ${applied.to || "aujourd'hui"}`
    : 'Depuis la création de la plateforme';

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        subtitle="Vue d’ensemble de l’activité des stations"
        actions={
          <button type="button" className="btn btn--ghost" onClick={() => load(applied)} disabled={loading}>
            Actualiser
          </button>
        }
      />

      <form className="toolbar" onSubmit={applyRange}>
        <label className="field">
          <span className="field-label">Du</span>
          <input className="input" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Au</span>
          <input className="input" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
        </label>
        <button type="submit" className="btn btn--primary" disabled={loading}>
          Appliquer
        </button>
        {applied.from || applied.to ? (
          <button type="button" className="btn btn--ghost" onClick={resetRange} disabled={loading}>
            Réinitialiser
          </button>
        ) : null}
        <span className="toolbar-spacer" />
        <span className="muted" style={{ fontSize: 12 }}>
          {rangeLabel}
        </span>
      </form>

      {error ? <ErrorBanner message={error} onClose={() => setError(null)} /> : null}

      {loading && !stats ? (
        <div className="panel">
          <Loading label="Chargement des statistiques…" />
        </div>
      ) : stats ? (
        <>
          <div className="stats-grid">
            <div className="stat-card stat-card--dark">
              <div className="stat-label">Retraits validés</div>
              <div className="stat-value">{fmtFcfa(stats.revenue)}</div>
              <div className="stat-hint">{stats.completed} réservation{stats.completed > 1 ? 's' : ''} retirée{stats.completed > 1 ? 's' : ''}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Réservations</div>
              <div className="stat-value">{stats.reservations}</div>
              <div className="stat-hint">Sur la période sélectionnée</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Non-présentations</div>
              <div className="stat-value">{Math.round((stats.noShowRate || 0) * 100)} %</div>
              <div className="stat-hint">{stats.expired} réservation{stats.expired > 1 ? 's' : ''} expirée{stats.expired > 1 ? 's' : ''}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Pénalités perçues</div>
              <div className="stat-value">{fmtFcfa(stats.penalties)}</div>
              <div className="stat-hint">Réservations non retirées</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Stations actives</div>
              <div className="stat-value">{stats.activeStations}</div>
              <div className="stat-hint">Visibles dans l’application</div>
            </div>
          </div>

          <div className="two-col">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Dernières réservations</h2>
                  <p>Les 8 réservations les plus récentes</p>
                </div>
                <button type="button" className="link-btn" onClick={() => onNavigate('reservations')}>
                  Tout voir
                </button>
              </div>
              {recent.length === 0 ? (
                <div className="state-box state-box--empty">
                  <strong>Aucune réservation</strong>
                  <span>Les réservations créées par les clients apparaîtront ici.</span>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>Référence</th>
                        <th>Station</th>
                        <th>Produit</th>
                        <th className="num">Montant</th>
                        <th>Statut</th>
                        <th>Créée le</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((item) => (
                        <tr key={item.id}>
                          <td className="cell-mono nowrap">{item.reference}</td>
                          <td>{item.stationName}</td>
                          <td className="nowrap">
                            {item.productName}
                            <span className="cell-sub">{item.quantityLiters} L</span>
                          </td>
                          <td className="num cell-strong">{fmtFcfa(item.totalAmount)}</td>
                          <td>
                            <StatusBadge label={RESERVATION_STATUS[item.status] || item.status} tone={toneForReservation(item.status)} />
                          </td>
                          <td className="nowrap">{fmtDateTime(item.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div>
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Demandes de remboursement</h2>
                    <p>{pendingTotal === 0 ? 'Aucune demande en attente' : `${pendingTotal} demande${pendingTotal > 1 ? 's' : ''} en attente`}</p>
                  </div>
                  <button type="button" className="link-btn" onClick={() => onNavigate('refunds')}>
                    Traiter
                  </button>
                </div>
                <div className="panel-body">
                  {pendingRefunds.length === 0 ? (
                    <p className="muted" style={{ fontSize: 13 }}>
                      Les demandes envoyées depuis l’application mobile apparaissent ici pour validation ou refus.
                    </p>
                  ) : (
                    <div className="side-list">
                      {pendingRefunds.map((item) => (
                        <div className="side-item" key={item.id}>
                          <div className="side-item-main">
                            <div className="side-item-title">{item.userName || 'Client'}</div>
                            <div className="side-item-sub">
                              {item.phoneNumber} · {fmtDateTime(item.createdAt)}
                            </div>
                          </div>
                          <div className="side-item-value">{fmtFcfa(item.amount)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <div className="info-box mt-16">
                <strong>Rappel.</strong> Le paiement est encaissé à la réservation. En cas d’annulation, le montant est
                crédité sur le portefeuille du client. En cas de non-retrait, une pénalité de 10 % (minimum 500 FCFA,
                maximum 3 000 FCFA) est retenue et le reste est crédité sur le portefeuille.
              </div>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}

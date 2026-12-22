import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api.js';
import { ErrorBanner, Loading, PageHeader, StatusBadge, toneForReservation } from '../components.jsx';
import { RESERVATION_STATUS, fmtDateTime, fmtFcfa, toIsoEnd, toIsoStart } from '../format.js';
import { BrandScene, EmptyArt, StatGlyph } from '../illustrations.jsx';

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function DashboardPage({ onNavigate, user }) {
  const isSuper = user?.role === 'ADMIN';
  const stationName = user?.station?.name || null;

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
      const requests = [api.stats(params), api.reservations({ limit: 8 })];
      if (isSuper) requests.push(api.refundRequests({ status: 'PENDING', limit: 5 }));
      const [statsData, reservationsPage, refundsPage] = await Promise.all(requests);
      setStats(statsData);
      setRecent(reservationsPage.data);
      if (isSuper && refundsPage) {
        setPendingRefunds(refundsPage.data);
        setPendingTotal(refundsPage.meta.total);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Chargement du tableau de bord impossible.');
    } finally {
      setLoading(false);
    }
  }, [isSuper]);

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

  const hasRange = Boolean(applied.from || applied.to);
  const rangeLabel = hasRange
    ? `Du ${applied.from || 'début'} au ${applied.to || "aujourd'hui"}`
    : 'Depuis la création de la plateforme';

  const statCards = stats
    ? [
        {
          label: 'Retraits validés',
          value: fmtFcfa(stats.revenue),
          hint: `${stats.completed} réservation${stats.completed > 1 ? 's' : ''} retirée${stats.completed > 1 ? 's' : ''}`,
          glyph: 'revenue',
          tone: 'sage',
          featured: true,
        },
        {
          label: 'Réservations',
          value: stats.reservations,
          hint: hasRange ? 'Sur la période choisie' : 'Depuis la création du compte',
          glyph: 'reservations',
          tone: 'slate',
        },
        {
          label: isSuper ? 'Clients' : 'Clients de la station',
          value: stats.clients ?? 0,
          hint: isSuper ? 'Comptes clients inscrits' : 'Clients ayant réservé ici',
          glyph: 'clients',
          tone: 'pine',
        },
        {
          label: 'Non-présentations',
          value: `${Math.round((stats.noShowRate || 0) * 100)} %`,
          hint: `${stats.expired} réservation${stats.expired > 1 ? 's' : ''} expirée${stats.expired > 1 ? 's' : ''}`,
          glyph: 'noshow',
          tone: 'sand',
        },
        {
          label: 'Pénalités perçues',
          value: fmtFcfa(stats.penalties),
          hint: 'Réservations non retirées',
          glyph: 'penalties',
          tone: 'blush',
        },
        ...(isSuper
          ? [
              {
                label: 'Stations actives',
                value: stats.activeStations,
                hint: 'Visibles dans l’application',
                glyph: 'station',
                tone: 'slate',
              },
            ]
          : []),
      ]
    : [];

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        subtitle={isSuper ? 'Vue d’ensemble de l’activité des stations' : `Vue d’ensemble de l’activité de ${stationName || 'votre station'}`}
        actions={
          <button type="button" className="btn btn--ghost" onClick={() => load(applied)} disabled={loading}>
            Actualiser
          </button>
        }
      />

      {error ? <ErrorBanner message={error} onClose={() => setError(null)} /> : null}

      {loading && !stats ? (
        <div className="panel">
          <Loading label="Chargement des statistiques…" />
        </div>
      ) : stats ? (
        <>
          <section className="dash-banner" aria-label="Résumé de l’activité">
            <div className="dash-banner-copy">
              <span className="dash-kicker">{isSuper ? 'Réseau Stations Carburant' : 'Espace de la station'}</span>
              <h2>{isSuper ? 'Le réseau en un coup d’œil' : 'Votre station en un coup d’œil'}</h2>
              <p>
                {isSuper
                  ? pendingTotal > 0
                    ? `${pendingTotal} demande${pendingTotal > 1 ? 's' : ''} de remboursement en attente de traitement. Les réservations et les paiements des stations sont regroupés ici.`
                    : 'Aucune demande de remboursement en attente. Tout est à jour. Les réservations et les paiements des stations sont regroupés ici.'
                  : `Les réservations, retraits et pénalités de ${stationName || 'votre station'} sont regroupés ici. Vous ne voyez que l’activité de votre station.`}
              </p>
              <div className="dash-banner-actions">
                <button type="button" className="pill-action" onClick={() => onNavigate('reservations')}>
                  Voir les réservations
                </button>
                {isSuper ? (
                  <button type="button" className="pill-action pill-action--sand" onClick={() => onNavigate('refunds')}>
                    {pendingTotal > 0 ? `Traiter ${pendingTotal} demande${pendingTotal > 1 ? 's' : ''}` : 'Voir les remboursements'}
                  </button>
                ) : (
                  <button type="button" className="pill-action pill-action--sand" onClick={() => onNavigate('users')}>
                    Voir mes clients
                  </button>
                )}
              </div>
            </div>
            <div className="dash-banner-art" aria-hidden="true">
              <BrandScene />
            </div>
          </section>

          <div className="stats-grid">
            {statCards.map((card) => (
              <div
                key={card.label}
                className={`stat-card stat-card--${card.tone}${card.featured ? ' stat-card--featured' : ''}`}
              >
                <div className="stat-top">
                  <span className="stat-label">{card.label}</span>
                  <span className="stat-icon" aria-hidden="true">
                    <StatGlyph name={card.glyph} />
                  </span>
                </div>
                <div className="stat-value">{card.value}</div>
                <div className="stat-hint">{card.hint}</div>
              </div>
            ))}
          </div>

          <div className={isSuper ? 'two-col' : ''}>
            <section className={isSuper ? 'panel panel--stretch' : 'panel'}>
              <div className="panel-head">
                <div className="panel-title">
                  <span className="panel-icon panel-icon--slate" aria-hidden="true">
                    <StatGlyph name="reservations" />
                  </span>
                  <div>
                    <h2>Dernières réservations</h2>
                    <p>{isSuper ? 'Les 8 réservations les plus récentes' : 'Les 8 réservations les plus récentes de votre station'}</p>
                  </div>
                </div>
                <button type="button" className="link-btn" onClick={() => onNavigate('reservations')}>
                  Tout voir
                </button>
              </div>
              {recent.length === 0 ? (
                <div className="state-box state-box--empty state-box--grow">
                  <EmptyArt variant="reservations" />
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

            {isSuper ? (
              <section className="panel panel--stretch panel--soft">
                <div className="panel-head">
                  <div className="panel-title">
                    <span className="panel-icon panel-icon--sand" aria-hidden="true">
                      <StatGlyph name="refunds" />
                    </span>
                    <div>
                      <h2>Demandes de remboursement</h2>
                      <p>{pendingTotal === 0 ? 'Aucune demande en attente' : `${pendingTotal} demande${pendingTotal > 1 ? 's' : ''} en attente`}</p>
                    </div>
                  </div>
                  <button type="button" className="link-btn" onClick={() => onNavigate('refunds')}>
                    Traiter
                  </button>
                </div>
                <div className="panel-body panel-body--fill">
                  {pendingRefunds.length === 0 ? (
                    <div className="state-box state-box--empty state-box--grow">
                      <EmptyArt variant="refunds" />
                      <strong>Aucune demande en attente</strong>
                      <span>Les demandes envoyées depuis l’application mobile apparaissent ici pour validation ou refus.</span>
                    </div>
                  ) : (
                    <>
                      <div className="side-list">
                        {pendingRefunds.map((item) => (
                          <div className="side-item" key={item.id}>
                            <span className="side-avatar" aria-hidden="true">{initialsOf(item.userName)}</span>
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
                      <p className="side-note">Chaque demande est étudiée puis validée ou refusée depuis l’onglet Remboursements.</p>
                    </>
                  )}
                </div>
              </section>
            ) : null}
          </div>

          <section className="panel mt-16 period-panel" aria-label="Période analysée">
            <div className="panel-head">
              <div className="panel-title">
                <span className="panel-icon panel-icon--slate" aria-hidden="true">
                  <StatGlyph name="noshow" />
                </span>
                <div>
                  <h2>Période analysée</h2>
                  <p>Choisissez une plage de dates pour recalculer les indicateurs affichés plus haut.</p>
                </div>
              </div>
              <span className={`badge ${hasRange ? 'badge--info' : 'badge--outline'}`}>{rangeLabel}</span>
            </div>
            <div className="panel-body">
              <form className="toolbar toolbar--flat" onSubmit={applyRange}>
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
                {hasRange ? (
                  <button type="button" className="btn btn--ghost" onClick={resetRange} disabled={loading}>
                    Réinitialiser
                  </button>
                ) : null}
              </form>
              <p className="period-help">
                À quoi servent ces dates ? Elles filtrent uniquement les chiffres du tableau de bord : réservations, retraits
                validés, non-présentations, pénalités et clients. Sans date choisie, les indicateurs couvrent toute l’activité
                depuis la création de la plateforme. Les listes ci-dessus restent les plus récentes, quelle que soit la période.
              </p>
            </div>
          </section>

          <div className="info-box mt-16">
            <strong>Rappel.</strong> Le paiement est encaissé à la réservation. En cas d’annulation, le montant est
            crédité sur le portefeuille du client. En cas de non-retrait, une pénalité de 10 % (minimum 500 FCFA,
            maximum 3 000 FCFA) est retenue et le reste est crédité sur le portefeuille.
          </div>
        </>
      ) : null}
    </>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api.js';
import { ErrorBanner, Loading, PageHeader, StatusBadge, toneForReservation } from '../components.jsx';
import { RESERVATION_STATUS, fmtDateTime, fmtFcfa, fmtNumber, toIsoEnd, toIsoStart, vehicleSummary } from '../format.js';
import { BrandScene, EmptyArt, StatGlyph } from '../illustrations.jsx';

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function plural(count, singular, pluralForm) {
  return count > 1 ? pluralForm || `${singular}s` : singular;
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
      const requests = [api.stats(params), api.reservations({ limit: 8 }), api.refundRequests({ status: 'PENDING', limit: 5 })];
      const [statsData, reservationsPage, refundsPage] = await Promise.all(requests);
      setStats(statsData);
      setRecent(reservationsPage.data);
      if (refundsPage) {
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
  const commissionRate = Number(stats?.commissionRate ?? 0);
  const rateLabel = `${fmtNumber(commissionRate, 2)} %`;

  const statCards = stats
    ? isSuper
      ? [
          {
            label: 'Commissions perçues',
            value: fmtFcfa(stats.commission),
            hint: `${stats.completed} ${plural(stats.completed, 'retrait validé', 'retraits validés')} · votre chiffre d’affaires`,
            glyph: 'commission',
            tone: 'sage',
            featured: true,
          },
          {
            label: 'Volume des stations',
            value: fmtFcfa(stats.revenue),
            hint: `${fmtFcfa(stats.stationNet)} revenus aux stations`,
            glyph: 'revenue',
            tone: 'pine',
          },
          {
            label: 'Réservations',
            value: stats.reservations,
            hint: hasRange ? 'Sur la période choisie' : 'Depuis la création du réseau',
            glyph: 'reservations',
            tone: 'slate',
          },
          {
            label: 'Clients',
            value: stats.clients ?? 0,
            hint: 'Comptes clients inscrits',
            glyph: 'clients',
            tone: 'sand',
          },
          {
            label: 'Non-présentations',
            value: `${Math.round((stats.noShowRate || 0) * 100)} %`,
            hint: `${stats.expired} ${plural(stats.expired, 'expirée', 'expirées')} · ${fmtFcfa(stats.penalties)} de pénalités aux stations`,
            glyph: 'noshow',
            tone: 'blush',
          },
        ]
      : [
          {
            label: 'Chiffre d’affaires',
            value: fmtFcfa(stats.revenue),
            hint: `${stats.completed} ${plural(stats.completed, 'retrait validé', 'retraits validés')}`,
            glyph: 'revenue',
            tone: 'sage',
            featured: true,
          },
          {
            label: 'Revenu net station',
            value: fmtFcfa(stats.stationNet),
            hint: `Après commission Karbur de ${rateLabel}`,
            glyph: 'commission',
            tone: 'pine',
          },
          {
            label: 'Réservations',
            value: stats.reservations,
            hint: hasRange ? 'Sur la période choisie' : 'Depuis la création de la station',
            glyph: 'reservations',
            tone: 'slate',
          },
          {
            label: 'Clients de la station',
            value: stats.clients ?? 0,
            hint: 'Clients ayant réservé ici',
            glyph: 'clients',
            tone: 'sand',
          },
          {
            label: 'Non-présentations',
            value: `${Math.round((stats.noShowRate || 0) * 100)} %`,
            hint: `${stats.expired} ${plural(stats.expired, 'expirée', 'expirées')} · ${fmtFcfa(stats.penalties)} de pénalités`,
            glyph: 'noshow',
            tone: 'blush',
          },
        ]
    : [];

  const breakdown = stats?.stationBreakdown || [];

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        subtitle={isSuper ? 'Vue réseau : commissions Karbur et activité des stations' : `Vue d’ensemble de l’activité de ${stationName || 'votre station'}`}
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
              <span className="dash-kicker">
                {isSuper
                  ? `Réseau Karbur · ${stats.activeStations} station${stats.activeStations > 1 ? 's' : ''} active${stats.activeStations > 1 ? 's' : ''}`
                  : `Espace de la station · Commission Karbur ${rateLabel}`}
              </span>
              <h2>{isSuper ? 'Le réseau en un coup d’œil' : 'Votre station en un coup d’œil'}</h2>
              <p>
                {isSuper
                  ? `Vous supervisez toutes les stations. Les encaissements des retraits validés reviennent aux stations ; votre chiffre d’affaires est la commission Karbur prélevée sur chaque retrait.${pendingTotal > 0 ? ` ${pendingTotal} demande${pendingTotal > 1 ? 's' : ''} de remboursement en attente de traitement.` : ' Aucune demande de remboursement en attente.'}`
                  : `Les réservations, retraits et pénalités de ${stationName || 'votre station'} sont regroupés ici. Vous ne voyez que l’activité de votre station ; la commission Karbur de ${rateLabel} est déduite du chiffre d’affaires.${pendingTotal > 0 ? ` ${pendingTotal} demande${pendingTotal > 1 ? 's' : ''} de remboursement de vos clients en attente de traitement.` : ' Aucune demande de remboursement en attente.'}`}
              </p>
              <div className="dash-banner-actions">
                <button type="button" className="pill-action" onClick={() => onNavigate('reservations')}>
                  Voir les réservations
                </button>
                <button type="button" className="pill-action pill-action--sand" onClick={() => onNavigate('refunds')}>
                  {pendingTotal > 0 ? `Traiter ${pendingTotal} demande${pendingTotal > 1 ? 's' : ''}` : 'Voir les remboursements'}
                </button>
                {isSuper ? null : (
                  <button type="button" className="pill-action" onClick={() => onNavigate('users')}>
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

          <div className="commission-strip" role="note">
            <span className="commission-strip-icon" aria-hidden="true">
              <StatGlyph name="commission" />
            </span>
            {isSuper ? (
              <p>
                <strong>Répartition des encaissements.</strong> Sur {fmtFcfa(stats.revenue)} de retraits validés,{' '}
                <strong>{fmtFcfa(stats.commission)}</strong> constituent la commission Karbur (votre chiffre d’affaires) et{' '}
                {fmtFcfa(stats.stationNet)} reviennent aux stations. Chaque station retrouve son propre chiffre d’affaires et
                sa commission dans son espace.
              </p>
            ) : (
              <p>
                <strong>Commission Karbur ({rateLabel}).</strong> Sur {fmtFcfa(stats.revenue)} de retraits validés,{' '}
                {fmtFcfa(stats.commission)} sont prélevés par la plateforme et <strong>{fmtFcfa(stats.stationNet)}</strong>{' '}
                constituent le revenu net de votre station. Les pénalités de non-présentation ({fmtFcfa(stats.penalties)})
                restent acquises à la station.
              </p>
            )}
          </div>

          {isSuper ? (
            <section className="panel mt-16" aria-label="Chiffre d’affaires par station">
              <div className="panel-head">
                <div className="panel-title">
                  <span className="panel-icon panel-icon--sage" aria-hidden="true">
                    <StatGlyph name="revenue" />
                  </span>
                  <div>
                    <h2>Chiffre d’affaires par station</h2>
                    <p>Retraits validés de chaque station, commission Karbur et revenu net qui lui revient</p>
                  </div>
                </div>
                <button type="button" className="link-btn" onClick={() => onNavigate('stations')}>
                  Voir les stations
                </button>
              </div>
              {breakdown.length === 0 ? (
                <div className="state-box state-box--empty">
                  <EmptyArt variant="generic" />
                  <strong>Aucune station enregistrée</strong>
                  <span>Enregistrez une station pour suivre son chiffre d’affaires et la commission Karbur.</span>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>Station</th>
                        <th className="num">Taux</th>
                        <th className="num">Retraits</th>
                        <th className="num">Chiffre d’affaires</th>
                        <th className="num">Commission Karbur</th>
                        <th className="num">Revenu net station</th>
                        <th className="num">Pénalités</th>
                      </tr>
                    </thead>
                    <tbody>
                      {breakdown.map((row) => (
                        <tr key={row.stationId}>
                          <td>
                            <span className="cell-strong">{row.stationName}</span>
                            <span className="cell-sub">
                              {row.city}
                              {row.isActive ? '' : ' · inactive'}
                            </span>
                          </td>
                          <td className="num">{fmtNumber(row.commissionRate, 2)} %</td>
                          <td className="num">{row.completed}</td>
                          <td className="num cell-strong">{fmtFcfa(row.revenue)}</td>
                          <td className="num commission-cell">{fmtFcfa(row.commission)}</td>
                          <td className="num">{fmtFcfa(row.stationNet)}</td>
                          <td className="num">{fmtFcfa(row.penalties)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={2}>Total réseau</td>
                        <td className="num">{stats.completed}</td>
                        <td className="num">{fmtFcfa(stats.revenue)}</td>
                        <td className="num commission-cell">{fmtFcfa(stats.commission)}</td>
                        <td className="num">{fmtFcfa(stats.stationNet)}</td>
                        <td className="num">{fmtFcfa(stats.penalties)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>
          ) : null}

          <section className="panel mt-16">
            <div className="panel-head">
              <div className="panel-title">
                <span className="panel-icon panel-icon--slate" aria-hidden="true">
                  <StatGlyph name="reservations" />
                </span>
                <div>
                  <h2>Dernières réservations</h2>
                  <p>{isSuper ? 'Les 8 réservations les plus récentes du réseau' : 'Les 8 réservations les plus récentes de votre station'}</p>
                </div>
              </div>
              <button type="button" className="link-btn" onClick={() => onNavigate('reservations')}>
                Tout voir
              </button>
            </div>
            {recent.length === 0 ? (
              <div className="state-box state-box--empty">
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
                      <th>Engin</th>
                      <th className="num">Montant</th>
                      <th className="num">Commission</th>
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
                        <td className="nowrap">{vehicleSummary(item.vehicleType, item.vehicleLabel)}</td>
                        <td className="num cell-strong">{fmtFcfa(item.totalAmount)}</td>
                        <td className="num commission-cell">
                          {item.status === 'COMPLETED' ? fmtFcfa(item.commissionAmount) : '—'}
                        </td>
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

          {pendingRefunds.length > 0 ? (
            <section className="panel panel--soft mt-16">
              <div className="panel-head">
                <div className="panel-title">
                  <span className="panel-icon panel-icon--sand" aria-hidden="true">
                    <StatGlyph name="refunds" />
                  </span>
                  <div>
                    <h2>Demandes de remboursement</h2>
                    <p>{`${pendingTotal} demande${pendingTotal > 1 ? 's' : ''} en attente de traitement`}</p>
                  </div>
                </div>
                <button type="button" className="link-btn" onClick={() => onNavigate('refunds')}>
                  Traiter
                </button>
              </div>
              <div className="panel-body">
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
              </div>
            </section>
          ) : null}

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
                validés, chiffre d’affaires, commission Karbur, revenu net des stations, non-présentations, pénalités et clients.
                Sans date choisie, les indicateurs couvrent toute l’activité depuis la création de la plateforme. Les listes
                ci-dessus restent les plus récentes, quelle que soit la période.
              </p>
            </div>
          </section>

          <div className="info-box mt-16">
            <strong>Rappel.</strong> Le paiement est encaissé à la réservation. En cas d’annulation, le montant est crédité sur le
            portefeuille du client. En cas de non-retrait, une pénalité de 10 % (minimum 500 FCFA, maximum 3 000 FCFA) est
            retenue au profit de la station et le reste est crédité sur le portefeuille. La commission Karbur n’est acquise
            qu’au retrait validé, sur le montant effectivement retiré.
          </div>
        </>
      ) : null}
    </>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, fetchAllPages } from '../api.js';
import { ErrorBanner, Loading, PageHeader, Pagination, StatusBadge, toneForPayment } from '../components.jsx';
import {
  PAYMENT_STATUS,
  PROVIDER_LABELS,
  downloadCsv,
  fmtDateTime,
  fmtFcfa,
  toIsoEnd,
  toIsoStart,
} from '../format.js';

export default function TransactionsPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.transactions({ page, limit: 20, from: toIsoStart(from), to: toIsoEnd(to) });
      setItems(result.data);
      setMeta(result.meta);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Chargement des transactions impossible.');
    } finally {
      setLoading(false);
    }
  }, [page, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      const rows = await fetchAllPages(api.transactions, { from: toIsoStart(from), to: toIsoEnd(to) });
      const headers = [
        { key: 'createdAtLabel', label: 'Date' },
        { key: 'reservationReference', label: 'Réservation' },
        { key: 'stationName', label: 'Station' },
        { key: 'amount', label: 'Montant (FCFA)' },
        { key: 'currency', label: 'Devise' },
        { key: 'providerLabel', label: 'Moyen de paiement' },
        { key: 'statusLabel', label: 'Statut' },
        { key: 'providerRef', label: 'Référence prestataire' },
        { key: 'id', label: 'Identifiant' },
      ];
      const data = rows.map((item) => ({
        ...item,
        createdAtLabel: fmtDateTime(item.createdAt),
        providerLabel: PROVIDER_LABELS[item.provider] || item.provider,
        statusLabel: PAYMENT_STATUS[item.status] || item.status,
      }));
      downloadCsv(`transactions_${new Date().toISOString().slice(0, 10)}.csv`, headers, data);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Export CSV impossible.');
    } finally {
      setExporting(false);
    }
  }

  const hasFilter = Boolean(from || to);

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle="Paiements Mobile Money encaissés lors des réservations."
        actions={
          <>
            <button type="button" className="btn btn--ghost" onClick={load} disabled={loading}>
              Actualiser
            </button>
            <button type="button" className="btn btn--primary" onClick={exportCsv} disabled={exporting}>
              {exporting ? 'Export…' : 'Exporter en CSV'}
            </button>
          </>
        }
      />

      <div className="toolbar">
        <label className="field">
          <span className="field-label">Du</span>
          <input
            className="input"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="field">
          <span className="field-label">Au</span>
          <input
            className="input"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
          />
        </label>
        {hasFilter ? (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setFrom('');
              setTo('');
              setPage(1);
            }}
          >
            Réinitialiser
          </button>
        ) : null}
      </div>

      <ErrorBanner message={error} onClose={() => setError(null)} />

      <div className="panel">
        {loading && items.length === 0 ? (
          <Loading label="Chargement des transactions…" />
        ) : items.length === 0 ? (
          <div className="state-box state-box--empty">
            <strong>Aucune transaction</strong>
            <span>Les paiements des réservations apparaîtront ici.</span>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Réservation</th>
                    <th>Station</th>
                    <th className="num">Montant</th>
                    <th>Moyen de paiement</th>
                    <th>Statut</th>
                    <th>Référence prestataire</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="nowrap">{fmtDateTime(item.createdAt)}</td>
                      <td className="cell-mono nowrap">{item.reservationReference || '—'}</td>
                      <td>{item.stationName || '—'}</td>
                      <td className="num cell-strong">{fmtFcfa(item.amount)}</td>
                      <td>{PROVIDER_LABELS[item.provider] || item.provider}</td>
                      <td>
                        <StatusBadge label={PAYMENT_STATUS[item.status] || item.status} tone={toneForPayment(item.status)} />
                      </td>
                      <td className="cell-mono nowrap">{item.providerRef || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </div>
    </>
  );
}

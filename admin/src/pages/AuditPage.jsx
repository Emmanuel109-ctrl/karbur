import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, fetchAllPages } from '../api.js';
import { ErrorBanner, Loading, PageHeader, Pagination } from '../components.jsx';
import { downloadCsv, fmtDateTime } from '../format.js';

const ACTION_LABELS = {
  STATION_CREATE: 'Création de station',
  STATION_UPDATE: 'Modification de station',
  AGENT_CREATE: 'Création d’agent',
  REFUND_REQUEST_UPDATE: 'Traitement d’un remboursement',
  PAYMENT_SUCCEEDED: 'Paiement encaissé',
  RESERVATION_CREATE: 'Création de réservation',
  RESERVATION_CANCEL: 'Annulation de réservation',
  RESERVATION_VALIDATED: 'Retrait validé',
  RESERVATION_EXPIRED: 'Expiration de réservation',
  RESERVATION_FAILED_UNPAID: 'Réservation échouée (non payée)',
  AVAILABILITY_UPDATE: 'Mise à jour d’un produit',
};

const ENTITY_LABELS = {
  Station: 'Station',
  StationProduct: 'Produit de station',
  User: 'Utilisateur',
  Reservation: 'Réservation',
  Payment: 'Paiement',
  RefundRequest: 'Demande de remboursement',
};

export default function AuditPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.audit({ page, limit: 30 });
      setItems(result.data);
      setMeta(result.meta);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : "Chargement du journal d’audit impossible.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      const rows = await fetchAllPages(api.audit);
      const headers = [
        { key: 'createdAtLabel', label: 'Date' },
        { key: 'actorName', label: 'Acteur' },
        { key: 'actionLabel', label: 'Action' },
        { key: 'action', label: 'Code action' },
        { key: 'entityLabel', label: 'Entité' },
        { key: 'entityId', label: 'Identifiant entité' },
      ];
      const data = rows.map((item) => ({
        ...item,
        createdAtLabel: fmtDateTime(item.createdAt),
        actionLabel: ACTION_LABELS[item.action] || item.action,
        entityLabel: ENTITY_LABELS[item.entity] || item.entity,
      }));
      downloadCsv(`journal_audit_${new Date().toISOString().slice(0, 10)}.csv`, headers, data);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Export CSV impossible.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Journal d’audit"
        subtitle="Historique des actions sensibles réalisées sur la plateforme."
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

      <ErrorBanner message={error} onClose={() => setError(null)} />

      <div className="panel">
        {loading && items.length === 0 ? (
          <Loading label="Chargement du journal…" />
        ) : items.length === 0 ? (
          <div className="state-box state-box--empty">
            <strong>Journal vide</strong>
            <span>Les actions des administrateurs, agents et clients seront enregistrées ici.</span>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Acteur</th>
                    <th>Action</th>
                    <th>Entité</th>
                    <th>Identifiant</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="nowrap">{fmtDateTime(item.createdAt)}</td>
                      <td>
                        <span className="cell-strong">{item.actorName || 'Système'}</span>
                      </td>
                      <td>
                        {ACTION_LABELS[item.action] || item.action}
                        <span className="cell-sub mono">{item.action}</span>
                      </td>
                      <td>{ENTITY_LABELS[item.entity] || item.entity}</td>
                      <td className="cell-mono nowrap" title={item.entityId}>
                        {item.entityId || '—'}
                      </td>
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

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, fetchAllPages } from '../api.js';
import { ConfirmDialog, EmptyState, ErrorBanner, Loading, Notice, PageHeader, Pagination, StatusBadge, toneForRefund } from '../components.jsx';
import { REFUND_STATUS, downloadCsv, fmtDateTime, fmtFcfa } from '../format.js';

const STATUS_OPTIONS = [
  ['', 'Tous les statuts'],
  ['PENDING', 'En attente'],
  ['PROCESSED', 'Traitées'],
  ['REJECTED', 'Refusées'],
];

export default function RefundsPage({ user, onChanged }) {
  const isSuper = user?.role === 'ADMIN';
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('PENDING');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [confirm, setConfirm] = useState(null); // { request, nextStatus }
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.refundRequests({ page, limit: 20, status: status || undefined });
      setItems(result.data);
      setMeta(result.meta);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Chargement des remboursements impossible.');
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    load();
  }, [load]);

  async function processRequest() {
    if (!confirm) return;
    const { request, nextStatus } = confirm;
    setBusy(true);
    setError(null);
    try {
      await api.updateRefundRequest(request.id, nextStatus);
      setConfirm(null);
      setNotice(
        nextStatus === 'PROCESSED'
          ? `Demande de ${fmtFcfa(request.amount)} marquée comme traitée.`
          : `Demande refusée : ${fmtFcfa(request.amount)} restitués sur le portefeuille de ${request.userName || 'le client'}.`,
      );
      await load();
      onChanged?.();
    } catch (err) {
      setConfirm(null);
      setError(err instanceof ApiError ? err.displayMessage : 'Traitement de la demande impossible.');
      await load();
      onChanged?.();
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      const rows = await fetchAllPages(api.refundRequests, { status: status || undefined });
      const headers = [
        { key: 'createdAtLabel', label: 'Demandée le' },
        { key: 'userName', label: 'Client' },
        { key: 'phoneNumber', label: 'Numéro Mobile Money' },
        { key: 'amount', label: 'Montant (FCFA)' },
        { key: 'statusLabel', label: 'Statut' },
        { key: 'processedAtLabel', label: 'Traitée le' },
      ];
      const data = rows.map((item) => ({
        ...item,
        userName: item.userName || '',
        createdAtLabel: fmtDateTime(item.createdAt),
        processedAtLabel: item.processedAt ? fmtDateTime(item.processedAt) : '',
        statusLabel: REFUND_STATUS[item.status] || item.status,
      }));
      downloadCsv(`remboursements_${new Date().toISOString().slice(0, 10)}.csv`, headers, data);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Export CSV impossible.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Remboursements"
        subtitle={
          isSuper
            ? 'Demandes de remboursement du portefeuille client, traitées manuellement.'
            : 'Demandes de remboursement des clients ayant réservé dans votre station.'
        }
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

      <div className="info-box mb-16">
        <strong>Fonctionnement.</strong> Lorsqu’un client demande un remboursement depuis l’application, le montant est
        immédiatement réservé sur son solde. Vous effectuez le transfert Mobile Money vers le numéro indiqué, puis vous
        marquez la demande comme <strong>traitée</strong>. En cas de <strong>refus</strong>, le montant est automatiquement
        restitué sur le portefeuille du client.
        {isSuper ? null : ' Vous ne voyez et ne traitez que les demandes des clients de votre station.'}
      </div>

      <div className="toolbar">
        <label className="field">
          <span className="field-label">Statut</span>
          <select
            className="select"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            {STATUS_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Notice message={notice} onClose={() => setNotice(null)} />
      <ErrorBanner message={error} onClose={() => setError(null)} />

      <div className="panel">
        {loading && items.length === 0 ? (
          <Loading label="Chargement des demandes…" />
        ) : items.length === 0 ? (
          <EmptyState
            art="refunds"
            title="Aucune demande de remboursement"
            hint={
              status === 'PENDING'
                ? 'Toutes les demandes en attente ont été traitées.'
                : 'Aucune demande ne correspond à ce filtre.'
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Demandée le</th>
                    <th>Client</th>
                    <th>Numéro Mobile Money</th>
                    <th className="num">Montant</th>
                    <th>Statut</th>
                    <th>Traitée le</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="nowrap">{fmtDateTime(item.createdAt)}</td>
                      <td>{item.userName || '—'}</td>
                      <td className="cell-mono nowrap">{item.phoneNumber}</td>
                      <td className="num cell-strong">{fmtFcfa(item.amount)}</td>
                      <td>
                        <StatusBadge label={REFUND_STATUS[item.status] || item.status} tone={toneForRefund(item.status)} />
                      </td>
                      <td className="nowrap">{item.processedAt ? fmtDateTime(item.processedAt) : '—'}</td>
                      <td className="num">
                        {item.status === 'PENDING' ? (
                          <div className="actions-row">
                            <button
                              type="button"
                              className="btn btn--primary btn--small"
                              onClick={() => setConfirm({ request: item, nextStatus: 'PROCESSED' })}
                            >
                              Marquer traitée
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--small"
                              onClick={() => setConfirm({ request: item, nextStatus: 'REJECTED' })}
                            >
                              Refuser
                            </button>
                          </div>
                        ) : null}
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

      {confirm ? (
        <ConfirmDialog
          title={confirm.nextStatus === 'PROCESSED' ? 'Marquer la demande comme traitée ?' : 'Refuser la demande ?'}
          message={
            confirm.nextStatus === 'PROCESSED'
              ? `Confirmez-vous avoir transféré ${fmtFcfa(confirm.request.amount)} par Mobile Money au ${confirm.request.phoneNumber} (${confirm.request.userName || 'client'}) ? La demande sera clôturée.`
              : `La demande de ${confirm.request.userName || 'ce client'} sera refusée et ${fmtFcfa(confirm.request.amount)} seront restitués sur son portefeuille.`
          }
          confirmLabel={confirm.nextStatus === 'PROCESSED' ? 'Oui, marquer traitée' : 'Oui, refuser'}
          cancelLabel="Annuler"
          busy={busy}
          onConfirm={processRequest}
          onCancel={() => (busy ? null : setConfirm(null))}
        />
      ) : null}
    </>
  );
}

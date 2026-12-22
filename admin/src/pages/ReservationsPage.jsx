import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, fetchAllPages } from '../api.js';
import { Detail, EmptyState, ErrorBanner, Loading, Modal, PageHeader, Pagination, StatusBadge, toneForReservation } from '../components.jsx';
import { RESERVATION_STATUS, VEHICLE_TYPE_LABELS, downloadCsv, fmtDateTime, fmtFcfa, fmtNumber, vehicleSummary } from '../format.js';

const STATUS_OPTIONS = [
  ['', 'Tous les statuts'],
  ['PENDING_PAYMENT', 'En attente de paiement'],
  ['CONFIRMED', 'Confirmées'],
  ['COMPLETED', 'Retirées'],
  ['CANCELLED', 'Annulées'],
  ['EXPIRED', 'Expirées'],
  ['FAILED', 'Échouées'],
];

export default function ReservationsPage() {
  const [stations, setStations] = useState([]);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [stationId, setStationId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    api
      .stations({ limit: 100 })
      .then((result) => setStations(result.data))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.reservations({
        page,
        limit: 20,
        status: status || undefined,
        stationId: stationId || undefined,
      });
      setItems(result.data);
      setMeta(result.meta);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Chargement des réservations impossible.');
    } finally {
      setLoading(false);
    }
  }, [page, status, stationId]);

  useEffect(() => {
    load();
  }, [load]);

  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      const rows = await fetchAllPages(api.reservations, { status: status || undefined, stationId: stationId || undefined });
      const headers = [
        { key: 'reference', label: 'Référence' },
        { key: 'stationName', label: 'Station' },
        { key: 'productName', label: 'Produit' },
        { key: 'vehicleTypeLabel', label: "Type d'engin" },
        { key: 'vehicleLabel', label: 'Engin (description)' },
        { key: 'quantityLiters', label: 'Quantité (L)' },
        { key: 'unitPrice', label: 'Prix unitaire (FCFA)' },
        { key: 'totalAmount', label: 'Montant total (FCFA)' },
        { key: 'commissionRate', label: 'Taux de commission Karbur (%)' },
        { key: 'commissionAmount', label: 'Commission Karbur (FCFA)' },
        { key: 'stationNetAmount', label: 'Revenu net station (FCFA)' },
        { key: 'statusLabel', label: 'Statut' },
        { key: 'penaltyAmount', label: 'Pénalité (FCFA)' },
        { key: 'creditedAmount', label: 'Crédité portefeuille (FCFA)' },
        { key: 'pickupAtLabel', label: 'Retrait prévu' },
        { key: 'expiresAtLabel', label: 'Fin de validité' },
        { key: 'createdAtLabel', label: 'Créée le' },
        { key: 'pickedUpAtLabel', label: 'Retirée le' },
      ];
      const data = rows.map((item) => ({
        ...item,
        statusLabel: RESERVATION_STATUS[item.status] || item.status,
        vehicleTypeLabel: item.vehicleType ? VEHICLE_TYPE_LABELS[item.vehicleType] || item.vehicleType : '',
        vehicleLabel: item.vehicleLabel || '',
        pickupAtLabel: fmtDateTime(item.pickupAt),
        expiresAtLabel: fmtDateTime(item.expiresAt),
        createdAtLabel: fmtDateTime(item.createdAt),
        pickedUpAtLabel: item.pickedUpAt ? fmtDateTime(item.pickedUpAt) : '',
        penaltyAmount: item.penaltyAmount ?? '',
        creditedAmount: item.creditedAmount ?? '',
      }));
      downloadCsv(`reservations_${new Date().toISOString().slice(0, 10)}.csv`, headers, data);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Export CSV impossible.');
    } finally {
      setExporting(false);
    }
  }

  const hasFilter = Boolean(status || stationId);

  return (
    <>
      <PageHeader
        title="Réservations"
        subtitle="Suivez toutes les réservations créées sur la plateforme."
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
        <label className="field">
          <span className="field-label">Station</span>
          <select
            className="select"
            value={stationId}
            onChange={(event) => {
              setStationId(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Toutes les stations</option>
            {stations.map((station) => (
              <option key={station.id} value={station.id}>
                {station.name}
              </option>
            ))}
          </select>
        </label>
        {hasFilter ? (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setStatus('');
              setStationId('');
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
          <Loading label="Chargement des réservations…" />
        ) : items.length === 0 ? (
          <EmptyState
            art="reservations"
            title="Aucune réservation"
            hint={hasFilter ? 'Aucune réservation ne correspond à ces filtres.' : 'Les réservations des clients apparaîtront ici.'}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Référence</th>
                    <th>Station</th>
                    <th>Produit</th>
                    <th>Engin</th>
                    <th className="num">Quantité</th>
                    <th className="num">Montant</th>
                    <th className="num">Commission</th>
                    <th>Statut</th>
                    <th>Retrait prévu</th>
                    <th>Créée le</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="cell-mono nowrap">{item.reference}</td>
                      <td>{item.stationName}</td>
                      <td className="nowrap">{item.productName}</td>
                      <td className="nowrap">
                        {item.vehicleType || item.vehicleLabel
                          ? vehicleSummary(item.vehicleType, item.vehicleLabel)
                          : <span className="muted">—</span>}
                      </td>
                      <td className="num">{fmtNumber(item.quantityLiters)} L</td>
                      <td className="num cell-strong">{fmtFcfa(item.totalAmount)}</td>
                      <td className="num">
                        {item.status === 'COMPLETED' ? (
                          <span className="commission-cell">{fmtFcfa(item.commissionAmount)}</span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge label={RESERVATION_STATUS[item.status] || item.status} tone={toneForReservation(item.status)} />
                      </td>
                      <td className="nowrap">{fmtDateTime(item.pickupAt)}</td>
                      <td className="nowrap">{fmtDateTime(item.createdAt)}</td>
                      <td className="num">
                        <button type="button" className="btn btn--ghost btn--small" onClick={() => setDetail(item)}>
                          Détail
                        </button>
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

      {detail ? (
        <Modal
          title={`Réservation ${detail.reference}`}
          subtitle={`${detail.stationName || 'Station'} · ${RESERVATION_STATUS[detail.status] || detail.status}`}
          onClose={() => setDetail(null)}
          size="wide"
          footer={
            <button type="button" className="btn btn--ghost" onClick={() => setDetail(null)}>
              Fermer
            </button>
          }
        >
          <div className="details-grid">
            <Detail label="Référence">{detail.reference}</Detail>
            <Detail label="Statut">
              <StatusBadge label={RESERVATION_STATUS[detail.status] || detail.status} tone={toneForReservation(detail.status)} />
            </Detail>
            <Detail label="Station">{detail.stationName}</Detail>
            <Detail label="Produit">{detail.productName}</Detail>
            <Detail label="Engin">
              {detail.vehicleType || detail.vehicleLabel
                ? vehicleSummary(detail.vehicleType, detail.vehicleLabel)
                : 'Non précisé'}
            </Detail>
            <Detail label="Quantité">{fmtNumber(detail.quantityLiters)} L</Detail>
            <Detail label="Prix unitaire">{fmtFcfa(detail.unitPrice)} / L</Detail>
            <Detail label="Montant total" strong>
              {fmtFcfa(detail.totalAmount)}
            </Detail>
            <Detail label="Devise">{detail.currency}</Detail>
            <Detail label={`Commission Karbur (${fmtNumber(detail.commissionRate ?? 0, 2)} %)`}>
              {fmtFcfa(detail.commissionAmount ?? 0)}
            </Detail>
            <Detail label="Revenu net de la station">{fmtFcfa(detail.stationNetAmount ?? 0)}</Detail>
            <Detail label="Créée le">{fmtDateTime(detail.createdAt)}</Detail>
            <Detail label="Retrait prévu">{fmtDateTime(detail.pickupAt)}</Detail>
            <Detail label="Fin de validité (grâce incluse)">{fmtDateTime(detail.expiresAt)}</Detail>
            <Detail label="Retirée le">{detail.pickedUpAt ? fmtDateTime(detail.pickedUpAt) : '—'}</Detail>
            <Detail label="Pénalité de non-présentation">{detail.penaltyAmount != null ? fmtFcfa(detail.penaltyAmount) : '—'}</Detail>
            <Detail label="Montant crédité au portefeuille">{detail.creditedAmount != null ? fmtFcfa(detail.creditedAmount) : '—'}</Detail>
            <Detail label="Dernière mise à jour">{fmtDateTime(detail.updatedAt)}</Detail>
            <Detail label="Identifiant interne">
              <span className="mono">{detail.id}</span>
            </Detail>
          </div>
          {detail.status === 'EXPIRED' ? (
            <div className="info-box mt-16">
              Réservation non retirée dans le délai de grâce : la pénalité de non-présentation reste acquise à la
              station et le reste du montant a été crédité sur le portefeuille du client.
            </div>
          ) : null}
        </Modal>
      ) : null}
    </>
  );
}

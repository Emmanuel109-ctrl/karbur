import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api.js';
import { EmptyState, ErrorBanner, Field, Loading, Modal, Notice, PageHeader } from '../components.jsx';
import { fmtDateTime, fmtNumber } from '../format.js';

function emptyForm() {
  return {
    name: '',
    brand: '',
    address: '',
    city: 'Cotonou',
    district: '',
    latitude: '',
    longitude: '',
    phone: '',
    openingHours: '',
    services: '',
    commissionRate: '5',
    isActive: true,
  };
}

function stationToForm(station) {
  return {
    name: station.name || '',
    brand: station.brand || '',
    address: station.address || '',
    city: station.city || '',
    district: station.district || '',
    latitude: String(station.latitude ?? ''),
    longitude: String(station.longitude ?? ''),
    phone: station.phone || '',
    openingHours: station.openingHours || '',
    services: (station.services || []).join(', '),
    commissionRate: String(station.commissionRate ?? 5),
    isActive: Boolean(station.isActive),
  };
}

export default function StationsPage({ user }) {
  const isSuper = user?.role === 'ADMIN';
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [editing, setEditing] = useState(null); // { mode: 'create' | 'edit', station? }
  const [productsFor, setProductsFor] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await api.stations({ limit: 100 });
      setStations(page.data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Chargement des stations impossible.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSaved(saved, mode) {
    setEditing(null);
    setNotice(mode === 'create' ? `Station « ${saved.name} » enregistrée.` : `Station « ${saved.name} » mise à jour.`);
    await load();
  }

  return (
    <>
      <PageHeader
        title={isSuper ? 'Stations' : 'Ma station'}
        subtitle={
          isSuper
            ? 'Enregistrez les stations du réseau, fixez leur taux de commission et mettez à jour leurs coordonnées et produits.'
            : 'Mettez à jour les coordonnées, les produits, les prix et les disponibilités de votre station.'
        }
        actions={
          <>
            <button type="button" className="btn btn--ghost" onClick={load} disabled={loading}>
              Actualiser
            </button>
            {isSuper ? (
              <button type="button" className="btn btn--primary" onClick={() => setEditing({ mode: 'create' })}>
                + Enregistrer une station
              </button>
            ) : null}
          </>
        }
      />

      <Notice message={notice} onClose={() => setNotice(null)} />
      <ErrorBanner message={error} onClose={() => setError(null)} />

      {loading && stations.length === 0 ? (
        <div className="panel">
          <Loading label="Chargement des stations…" />
        </div>
      ) : stations.length === 0 ? (
        <div className="panel">
          <EmptyState
            title="Aucune station"
            hint="Enregistrez une première station pour qu’elle apparaisse dans l’application mobile."
          />
        </div>
      ) : (
        <div className="station-list">
          {stations.map((station) => (
            <article className="station-card" key={station.id}>
              <div className="station-card-top">
                <div>
                  {station.brand ? <div className="station-brand">{station.brand}</div> : null}
                  <div className="station-title">{station.name}</div>
                  <div className="station-meta">
                    {station.address} · {station.city}
                    {station.district ? ` (${station.district})` : ''}
                  </div>
                  <div className="station-meta">
                    {station.phone ? `Tél. ${station.phone}` : 'Téléphone non renseigné'}
                    {station.openingHours ? ` · Horaires : ${station.openingHours}` : ''}
                    {` · ${Number(station.latitude).toFixed(4)}, ${Number(station.longitude).toFixed(4)}`}
                  </div>
                </div>
                <div className="actions-row" style={{ alignItems: 'center' }}>
                  <span className={`badge ${station.isActive ? 'badge--filled' : 'badge--dashed'}`}>
                    {station.isActive ? 'Active' : 'Inactive'}
                  </span>
                  <span className="station-commission">Commission Karbur : {fmtNumber(station.commissionRate ?? 0, 2)} %</span>
                  <button type="button" className="btn btn--ghost btn--small" onClick={() => setProductsFor(station)}>
                    Produits
                  </button>
                  <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing({ mode: 'edit', station })}>
                    Modifier
                  </button>
                </div>
              </div>

              <div className="chips" style={{ marginTop: 12 }}>
                {(station.products || []).map((product) => (
                  <span key={product.productId} className={`chip ${product.available && Number(product.availableLiters) > 0 ? 'chip--active' : 'chip--off'}`}>
                    {product.name} · {fmtNumber(product.price, 0)} FCFA/{product.unit}
                    {product.available ? ` · ${fmtNumber(product.availableLiters)} ${product.unit}` : ' · indisponible'}
                  </span>
                ))}
                {!station.products?.length ? <span className="muted">Aucun produit rattaché à cette station.</span> : null}
              </div>
            </article>
          ))}
        </div>
      )}

      {editing ? (
        <StationFormModal
          mode={editing.mode}
          station={editing.station}
          canEditCommission={isSuper}
          onClose={() => setEditing(null)}
          onSaved={(saved) => handleSaved(saved, editing.mode)}
        />
      ) : null}

      {productsFor ? (
        <ProductsModal
          station={productsFor}
          onClose={() => setProductsFor(null)}
          onChanged={() => {
            setNotice('Produits de la station mis à jour.');
            load();
          }}
        />
      ) : null}
    </>
  );
}

function StationFormModal({ mode, station, onClose, onSaved, canEditCommission = false }) {
  const [form, setForm] = useState(() => (mode === 'edit' ? stationToForm(station) : emptyForm()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError(null);

    const latitude = Number(String(form.latitude).replace(',', '.'));
    const longitude = Number(String(form.longitude).replace(',', '.'));
    if (form.name.trim().length < 2) return setError('Indiquez le nom de la station.');
    if (!form.address.trim()) return setError('Indiquez l’adresse de la station.');
    if (!form.city.trim()) return setError('Indiquez la ville.');
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return setError('La latitude doit être un nombre entre -90 et 90.');
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return setError('La longitude doit être un nombre entre -180 et 180.');
    const commissionRate = Number(String(form.commissionRate).replace(',', '.'));
    if (canEditCommission && (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 50)) {
      return setError('Le taux de commission doit être un nombre entre 0 et 50 (%).');
    }

    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      district: form.district.trim(),
      latitude,
      longitude,
      phone: form.phone.trim(),
      openingHours: form.openingHours.trim(),
      services: form.services
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      ...(canEditCommission ? { commissionRate } : {}),
      isActive: form.isActive,
    };

    setBusy(true);
    try {
      const saved = mode === 'edit' ? await api.updateStation(station.id, payload) : await api.createStation(payload);
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Enregistrement impossible.');
      setBusy(false);
    }
  }

  return (
    <Modal
      title={mode === 'edit' ? 'Modifier la station' : 'Enregistrer une station'}
      subtitle={mode === 'edit' ? station.name : 'La station sera immédiatement visible dans l’application mobile.'}
      onClose={busy ? undefined : onClose}
      size="wide"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="submit" form="station-form" className="btn btn--primary" disabled={busy}>
            {busy ? 'Enregistrement…' : mode === 'edit' ? 'Enregistrer les modifications' : 'Enregistrer la station'}
          </button>
        </>
      }
    >
      <form id="station-form" className="form-grid" onSubmit={submit} noValidate>
        <Field label="Nom de la station *">
          <input className="input" value={form.name} onChange={(event) => set('name', event.target.value)} placeholder="Station Cotonou Centre" disabled={busy} />
        </Field>
        <Field label="Enseigne">
          <input className="input" value={form.brand} onChange={(event) => set('brand', event.target.value)} placeholder="Ex. : TotalEnergies" disabled={busy} />
        </Field>
        <Field label="Adresse *" wide>
          <input className="input" value={form.address} onChange={(event) => set('address', event.target.value)} placeholder="Rue, quartier" disabled={busy} />
        </Field>
        <Field label="Ville *">
          <input className="input" value={form.city} onChange={(event) => set('city', event.target.value)} placeholder="Cotonou" disabled={busy} />
        </Field>
        <Field label="Quartier">
          <input className="input" value={form.district} onChange={(event) => set('district', event.target.value)} placeholder="Akpakpa" disabled={busy} />
        </Field>
        <Field label="Latitude *" hint="Entre -90 et 90 (ex. 4.0511)">
          <input className="input" inputMode="decimal" value={form.latitude} onChange={(event) => set('latitude', event.target.value)} placeholder="4.0511" disabled={busy} />
        </Field>
        <Field label="Longitude *" hint="Entre -180 et 180 (ex. 9.7679)">
          <input className="input" inputMode="decimal" value={form.longitude} onChange={(event) => set('longitude', event.target.value)} placeholder="9.7679" disabled={busy} />
        </Field>
        <Field label="Téléphone">
          <input className="input" value={form.phone} onChange={(event) => set('phone', event.target.value)} placeholder="+229 97 00 00 02" disabled={busy} />
        </Field>
        <Field label="Horaires d’ouverture">
          <input className="input" value={form.openingHours} onChange={(event) => set('openingHours', event.target.value)} placeholder="Ouvert 24h/24" disabled={busy} />
        </Field>
        <Field label="Services" hint="Séparez par des virgules (ex. : Lavage, Gonflage, Boutique)" wide>
          <input className="input" value={form.services} onChange={(event) => set('services', event.target.value)} placeholder="Lavage, Gonflage" disabled={busy} />
        </Field>
        {canEditCommission ? (
          <Field label="Taux de commission Karbur (%)" hint="Entre 0 et 50. Prélevé par Karbur sur chaque retrait validé ; 5 % par défaut. Les réservations existantes conservent leur taux.">
            <input
              className="input"
              inputMode="decimal"
              value={form.commissionRate}
              onChange={(event) => set('commissionRate', event.target.value)}
              placeholder="5"
              disabled={busy}
            />
          </Field>
        ) : (
          <div className="field">
            <span className="field-label">Commission Karbur</span>
            <div className="commission-field-note">
              {fmtNumber(station?.commissionRate ?? 0, 2)} % des retraits validés, fixée par le super administrateur. Le reste
              constitue le revenu net de votre station.
            </div>
          </div>
        )}
        <div className="checkbox-row span-2">
          <input id="station-active" type="checkbox" checked={form.isActive} onChange={(event) => set('isActive', event.target.checked)} disabled={busy} />
          <label htmlFor="station-active">Station active (visible par les clients)</label>
        </div>
        {error ? (
          <div className="span-2">
            <ErrorBanner message={error} onClose={() => setError(null)} />
          </div>
        ) : null}
      </form>
    </Modal>
  );
}

function ProductsModal({ station, onClose, onChanged }) {
  const [rows, setRows] = useState(() =>
    (station.products || []).map((product) => ({
      productId: product.productId,
      name: product.name,
      unit: product.unit,
      price: String(product.price ?? ''),
      liters: String(product.availableLiters ?? ''),
      available: Boolean(product.available),
      updatedAt: product.updatedAt,
      busy: false,
      error: null,
      saved: false,
    })),
  );
  const [changed, setChanged] = useState(false);

  function updateRow(productId, patch) {
    setRows((prev) =>
      prev.map((row) =>
        row.productId === productId
          ? { ...row, ...patch, saved: patch.saved !== undefined ? patch.saved : false }
          : row,
      ),
    );
  }

  async function saveRow(row) {
    const price = Number(String(row.price).trim());
    const liters = Number(String(row.liters).replace(',', '.'));
    if (!Number.isInteger(price) || price < 0) {
      updateRow(row.productId, { error: 'Le prix doit être un nombre entier positif (en FCFA).' });
      return;
    }
    if (!Number.isFinite(liters) || liters < 0) {
      updateRow(row.productId, { error: 'La quantité réservable doit être un nombre positif.' });
      return;
    }
    updateRow(row.productId, { busy: true, error: null });
    try {
      const updated = await api.updateStationProduct(station.id, row.productId, {
        price,
        availableLiters: liters,
        available: row.available,
      });
      updateRow(row.productId, {
        busy: false,
        saved: true,
        price: String(updated.price),
        liters: String(updated.availableLiters),
        available: Boolean(updated.available),
        updatedAt: updated.updatedAt,
      });
      setChanged(true);
    } catch (err) {
      updateRow(row.productId, {
        busy: false,
        error: err instanceof ApiError ? err.displayMessage : 'Mise à jour impossible.',
      });
    }
  }

  function close() {
    if (changed) onChanged();
    onClose();
  }

  return (
    <Modal
      title={`Produits — ${station.name}`}
      subtitle="Prix, disponibilité et quantité réservable. Les réservations déjà payées conservent leur prix figé."
      onClose={close}
      size="wide"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={close}>
            Fermer
          </button>
        </>
      }
    >
      {rows.length === 0 ? (
        <p className="muted">Aucun produit n’est rattaché à cette station.</p>
      ) : (
        <div>
          {rows.map((row) => (
            <div
              key={row.productId}
              style={{ padding: '14px 0', borderBottom: '1px solid #efefed' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
                <div>
                  <div className="product-name">{row.name}</div>
                  <div className="product-unit">
                    Dernière mise à jour : {fmtDateTime(row.updatedAt)}
                  </div>
                </div>
                <label className="checkbox-row" style={{ minHeight: 0 }}>
                  <input
                    type="checkbox"
                    checked={row.available}
                    onChange={(event) => updateRow(row.productId, { available: event.target.checked })}
                    disabled={row.busy}
                  />
                  Disponible
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 10, alignItems: 'end' }}>
                <Field label={`Prix par ${row.unit} (FCFA)`}>
                  <input
                    className="input"
                    inputMode="numeric"
                    value={row.price}
                    onChange={(event) => updateRow(row.productId, { price: event.target.value })}
                    disabled={row.busy}
                  />
                </Field>
                <Field label={`Stock réservable (${row.unit})`}>
                  <input
                    className="input"
                    inputMode="decimal"
                    value={row.liters}
                    onChange={(event) => updateRow(row.productId, { liters: event.target.value })}
                    disabled={row.busy}
                  />
                </Field>
                <button type="button" className="btn btn--primary" onClick={() => saveRow(row)} disabled={row.busy}>
                  {row.busy ? '…' : row.saved ? 'Enregistré ✓' : 'Enregistrer'}
                </button>
              </div>
              {row.error ? (
                <div style={{ marginTop: 8 }}>
                  <ErrorBanner message={row.error} onClose={() => updateRow(row.productId, { error: null })} />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
      <div className="info-box mt-16">
        <strong>Note.</strong> Désactiver un produit le rend immédiatement non réservable dans l’application. Le
        catalogue des carburants (Essence, Gasoil, Gaz) est commun à toutes les stations.
      </div>
    </Modal>
  );
}

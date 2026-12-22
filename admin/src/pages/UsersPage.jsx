import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, fetchAllPages } from '../api.js';
import {
  ConfirmDialog,
  Detail,
  EmptyState,
  ErrorBanner,
  Field,
  Loading,
  Modal,
  Notice,
  PageHeader,
  Pagination,
  StatusBadge,
  toneForReservation,
} from '../components.jsx';
import {
  RESERVATION_STATUS,
  ROLE_LABELS,
  VEHICLE_TYPE_LABELS,
  downloadCsv,
  fmtDate,
  fmtDateTime,
  fmtFcfa,
  fmtNumber,
  vehicleSummary,
} from '../format.js';

const ROLE_OPTIONS = [
  ['', 'Tous les rôles'],
  ['CLIENT', 'Clients'],
  ['STATION_ADMIN', 'Administrateurs de station'],
  ['AGENT', 'Agents'],
  ['ADMIN', 'Super administrateurs'],
];

const STATUS_OPTIONS = [
  ['', 'Tous les statuts'],
  ['active', 'Comptes actifs'],
  ['inactive', 'Comptes bloqués'],
];

function normalizePhone(raw) {
  return raw.replace(/[\s.\-()]/g, '');
}

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function roleTone(role) {
  switch (role) {
    case 'ADMIN':
      return 'success';
    case 'STATION_ADMIN':
      return 'info';
    case 'AGENT':
      return 'warn';
    default:
      return 'outline';
  }
}

function avatarClass(role) {
  if (role === 'ADMIN' || role === 'STATION_ADMIN') return 'user-avatar user-avatar--admin';
  if (role === 'AGENT') return 'user-avatar user-avatar--agent';
  return 'user-avatar';
}

export default function UsersPage({ user }) {
  const isSuper = user?.role === 'ADMIN';

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [stations, setStations] = useState([]);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [exporting, setExporting] = useState(false);

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [newStationId, setNewStationId] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [createdInfo, setCreatedInfo] = useState(null);
  const [form, setForm] = useState({
    role: 'STATION_ADMIN',
    fullName: '',
    phone: '+229',
    email: '',
    stationId: '',
    password: '',
    vehicleType: '',
    vehicleLabel: '',
  });

  const [confirm, setConfirm] = useState(null); // { target, nextActive }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.users({
        page,
        limit: 20,
        q: q || undefined,
        role: isSuper ? role || undefined : undefined,
        status: status || undefined,
      });
      setItems(result.data);
      setMeta(result.meta);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Chargement des utilisateurs impossible.');
    } finally {
      setLoading(false);
    }
  }, [page, q, role, status, isSuper]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isSuper) return;
    api
      .stations({ limit: 100 })
      .then((result) => {
        setStations(result.data);
        setForm((prev) => (prev.stationId ? prev : { ...prev, stationId: result.data[0]?.id || '' }));
      })
      .catch(() => {});
  }, [isSuper]);

  async function openDetail(target) {
    setDetail({ ...target });
    setDetailError(null);
    setNewPassword('');
    setNewStationId(target.stationId || '');
    setDetailLoading(true);
    try {
      const full = await api.user(target.id);
      setDetail(full);
    } catch (err) {
      setDetailError(err instanceof ApiError ? err.displayMessage : 'Chargement de la fiche impossible.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function refreshDetail() {
    if (!detail) return;
    try {
      const full = await api.user(detail.id);
      setDetail(full);
    } catch {
      /* la liste sera rechargee */
    }
    load();
  }

  async function toggleActive() {
    if (!confirm) return;
    const { target, nextActive } = confirm;
    setDetailBusy(true);
    try {
      await api.updateUser(target.id, { isActive: nextActive });
      setNotice(nextActive ? `Le compte de ${target.fullName} est réactivé.` : `Le compte de ${target.fullName} est bloqué : il ne peut plus se connecter.`);
      setConfirm(null);
      await refreshDetail();
    } catch (err) {
      setDetailError(err instanceof ApiError ? err.displayMessage : 'Mise à jour du compte impossible.');
      setConfirm(null);
    } finally {
      setDetailBusy(false);
    }
  }

  async function resetPassword() {
    if (!detail) return;
    if (newPassword.length < 6) {
      setDetailError('Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setDetailBusy(true);
    setDetailError(null);
    try {
      await api.updateUser(detail.id, { password: newPassword });
      setNewPassword('');
      setNotice(`Mot de passe réinitialisé pour ${detail.fullName}.`);
      load();
    } catch (err) {
      setDetailError(err instanceof ApiError ? err.displayMessage : 'Réinitialisation impossible.');
    } finally {
      setDetailBusy(false);
    }
  }

  async function changeStation() {
    if (!detail || !newStationId) return;
    setDetailBusy(true);
    setDetailError(null);
    try {
      await api.updateUser(detail.id, { stationId: newStationId });
      setNotice(`Station mise à jour pour ${detail.fullName}.`);
      await refreshDetail();
    } catch (err) {
      setDetailError(err instanceof ApiError ? err.displayMessage : 'Changement de station impossible.');
    } finally {
      setDetailBusy(false);
    }
  }

  async function submitCreate(event) {
    event.preventDefault();
    setCreateError(null);
    const cleanPhone = normalizePhone(form.phone);
    const cleanName = form.fullName.trim();
    if (cleanName.length < 2) return setCreateError('Indiquez le nom complet.');
    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone)) return setCreateError('Numéro de téléphone invalide. Exemple : +22997000005.');
    if (form.role === 'STATION_ADMIN' && !form.stationId) return setCreateError('Choisissez la station de cet administrateur.');
    if (form.password && form.password.length < 6) return setCreateError('Le mot de passe doit contenir au moins 6 caractères.');

    setCreateBusy(true);
    try {
      const created = await api.createUser({
        role: form.role,
        fullName: cleanName,
        phone: cleanPhone,
        email: form.email.trim() || undefined,
        stationId: form.role === 'STATION_ADMIN' ? form.stationId : undefined,
        password: form.password || undefined,
        vehicleType: form.role === 'CLIENT' && form.vehicleType ? form.vehicleType : undefined,
        vehicleLabel: form.role === 'CLIENT' && form.vehicleLabel.trim() ? form.vehicleLabel.trim() : undefined,
      });
      setCreateOpen(false);
      setCreatedInfo({
        user: created,
        password: form.password || 'Passer123',
        role: form.role,
      });
      setForm((prev) => ({ ...prev, fullName: '', phone: '+229', email: '', password: '', vehicleType: '', vehicleLabel: '' }));
      setPage(1);
      load();
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.displayMessage : 'Création du compte impossible.');
    } finally {
      setCreateBusy(false);
    }
  }

  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      const rows = await fetchAllPages(api.users, {
        q: q || undefined,
        role: isSuper ? role || undefined : undefined,
        status: status || undefined,
      });
      const headers = [
        { key: 'fullName', label: 'Nom complet' },
        { key: 'phone', label: 'Téléphone' },
        { key: 'email', label: 'E-mail' },
        { key: 'roleLabel', label: 'Rôle' },
        { key: 'vehicleTypeLabel', label: "Type d'engin" },
        { key: 'vehicleLabel', label: "Engin (description)" },
        { key: 'stationName', label: 'Station' },
        { key: 'walletBalance', label: 'Portefeuille (FCFA)' },
        { key: 'reservationsCount', label: 'Réservations' },
        { key: 'statusLabel', label: 'Statut' },
        { key: 'createdLabel', label: 'Compte créé le' },
      ];
      downloadCsv(
        `utilisateurs_${new Date().toISOString().slice(0, 10)}.csv`,
        headers,
        rows.map((item) => ({
          ...item,
          roleLabel: ROLE_LABELS[item.role] || item.role,
          vehicleTypeLabel: item.vehicleType ? VEHICLE_TYPE_LABELS[item.vehicleType] || item.vehicleType : '',
          vehicleLabel: item.role === 'CLIENT' ? item.vehicleLabel || '' : '',
          statusLabel: item.isActive ? 'Actif' : 'Bloqué',
          createdLabel: fmtDateTime(item.createdAt),
        })),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.displayMessage : 'Export CSV impossible.');
    } finally {
      setExporting(false);
    }
  }

  function applySearch(event) {
    event.preventDefault();
    setPage(1);
    setQ(searchInput.trim());
  }

  function resetFilters() {
    setSearchInput('');
    setQ('');
    setRole('');
    setStatus('');
    setPage(1);
  }

  const hasFilter = Boolean(q || role || status);
  const stationOptions = stations;

  return (
    <>
      <PageHeader
        title={isSuper ? 'Utilisateurs & clients' : 'Clients de la station'}
        subtitle={
          isSuper
            ? 'Consultez les comptes clients, agents et administrateurs. Créez les administrateurs de chaque station, bloquez ou réactivez un compte.'
            : 'Retrouvez les clients qui ont réservé dans votre station, leur activité et leur portefeuille.'
        }
        actions={
          <>
            <button type="button" className="btn btn--ghost" onClick={load} disabled={loading}>
              Actualiser
            </button>
            <button type="button" className="btn btn--ghost" onClick={exportCsv} disabled={exporting}>
              {exporting ? 'Export…' : 'Exporter en CSV'}
            </button>
            {isSuper ? (
              <button type="button" className="btn btn--primary" onClick={() => { setCreateError(null); setCreateOpen(true); }}>
                + Nouvel utilisateur
              </button>
            ) : null}
          </>
        }
      />

      <Notice message={notice} onClose={() => setNotice(null)} />
      <ErrorBanner message={error} onClose={() => setError(null)} />

      {createdInfo ? (
        <div className="panel mb-16">
          <div className="panel-head">
            <div>
              <h2>Compte créé</h2>
              <p>Communiquez ces identifiants à la personne concernée.</p>
            </div>
            <button type="button" className="icon-btn" onClick={() => setCreatedInfo(null)} aria-label="Fermer">
              ✕
            </button>
          </div>
          <div className="panel-body">
            <div className="details-grid">
              <Detail label="Nom complet" strong>{createdInfo.user.fullName}</Detail>
              <Detail label="Rôle">{ROLE_LABELS[createdInfo.user.role] || createdInfo.user.role}</Detail>
              {createdInfo.user.stationName ? <Detail label="Station">{createdInfo.user.stationName}</Detail> : null}
              <Detail label="Téléphone (identifiant)">{createdInfo.user.phone}</Detail>
              <Detail label="Mot de passe">{createdInfo.password}</Detail>
            </div>
            <Notice
              message={
                createdInfo.role === 'STATION_ADMIN'
                  ? 'Cet administrateur se connecte au tableau de bord web avec ce numéro et ce mot de passe : il ne voit que sa station.'
                  : 'Ce client se connecte dans l’application mobile avec ce numéro et ce mot de passe.'
              }
            />
          </div>
        </div>
      ) : null}

      <form className="toolbar" onSubmit={applySearch}>
        <label className="field" style={{ minWidth: 220 }}>
          <span className="field-label">Rechercher</span>
          <input
            className="input"
            type="search"
            placeholder="Nom, téléphone ou e-mail"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </label>
        {isSuper ? (
          <label className="field">
            <span className="field-label">Rôle</span>
            <select
              className="select"
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                setPage(1);
              }}
            >
              {ROLE_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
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
        <button type="submit" className="btn btn--primary">
          Rechercher
        </button>
        {hasFilter ? (
          <button type="button" className="btn btn--ghost" onClick={resetFilters}>
            Réinitialiser
          </button>
        ) : null}
      </form>

      <section className="panel">
        {loading && items.length === 0 ? (
          <Loading label="Chargement des utilisateurs…" />
        ) : items.length === 0 ? (
          <EmptyState
            title="Aucun utilisateur trouvé"
            hint={
              hasFilter
                ? 'Aucun compte ne correspond à ces critères. Modifiez la recherche ou réinitialisez les filtres.'
                : isSuper
                  ? 'Les comptes créés depuis le tableau de bord ou inscrits dans l’application mobile apparaîtront ici.'
                  : 'Les clients qui réservent dans votre station apparaîtront ici.'
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Utilisateur</th>
                    <th>Téléphone</th>
                    <th>Rôle</th>
                    <th>Engin</th>
                    <th>Station</th>
                    <th className="num">Portefeuille</th>
                    <th className="num">Réservations</th>
                    <th>Statut</th>
                    <th>Créé le</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="user-name-cell">
                          <span className={avatarClass(item.role)} aria-hidden="true">
                            {initialsOf(item.fullName)}
                          </span>
                          <span>
                            <span className="cell-strong">{item.fullName}</span>
                            {item.email ? <span className="cell-sub">{item.email}</span> : null}
                          </span>
                        </div>
                      </td>
                      <td className="cell-mono nowrap">{item.phone}</td>
                      <td>
                        <StatusBadge label={ROLE_LABELS[item.role] || item.role} tone={roleTone(item.role)} />
                      </td>
                      <td className="nowrap">
                        {item.role === 'CLIENT' && (item.vehicleType || item.vehicleLabel)
                          ? vehicleSummary(item.vehicleType, item.vehicleLabel)
                          : <span className="muted">—</span>}
                      </td>
                      <td>{item.stationName || <span className="muted">-</span>}</td>
                      <td className="num nowrap">{fmtFcfa(item.walletBalance)}</td>
                      <td className="num">{item.reservationsCount}</td>
                      <td>
                        <StatusBadge label={item.isActive ? 'Actif' : 'Bloqué'} tone={item.isActive ? 'success' : 'dashed'} />
                      </td>
                      <td className="nowrap">{fmtDate(item.createdAt)}</td>
                      <td className="nowrap">
                        <div className="actions-row actions-row--nowrap">
                          <button type="button" className="btn btn--ghost btn--small" onClick={() => openDetail(item)}>
                            Voir
                          </button>
                          {item.id !== user?.id && (isSuper || item.role === 'CLIENT') ? (
                            <button
                              type="button"
                              className="btn btn--ghost btn--small"
                              onClick={() => setConfirm({ target: item, nextActive: !item.isActive })}
                            >
                              {item.isActive ? 'Bloquer' : 'Réactiver'}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </section>

      {createOpen ? (
        <Modal
          title="Nouvel utilisateur"
          subtitle="Créez un administrateur de station ou un compte client."
          onClose={createBusy ? undefined : () => setCreateOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn--ghost" onClick={() => setCreateOpen(false)} disabled={createBusy}>
                Annuler
              </button>
              <button type="submit" form="user-create-form" className="btn btn--primary" disabled={createBusy}>
                {createBusy ? 'Création…' : 'Créer le compte'}
              </button>
            </>
          }
        >
          <form id="user-create-form" className="form-grid" onSubmit={submitCreate} noValidate>
            <Field label="Type de compte *" wide>
              <select
                className="select"
                value={form.role}
                onChange={(event) => setForm((prev) => ({ ...prev, role: event.target.value }))}
                disabled={createBusy}
              >
                <option value="STATION_ADMIN">Administrateur de station</option>
                <option value="CLIENT">Client</option>
              </select>
            </Field>
            <Field label="Nom complet *">
              <input
                className="input"
                value={form.fullName}
                onChange={(event) => setForm((prev) => ({ ...prev, fullName: event.target.value }))}
                placeholder={form.role === 'STATION_ADMIN' ? 'Ex. : Admin Station Akpakpa' : 'Ex. : Awa Soglo'}
                disabled={createBusy}
              />
            </Field>
            <Field label="Téléphone *" hint="Format international, ex. +22997000005">
              <input
                className="input"
                inputMode="tel"
                value={form.phone}
                onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
                disabled={createBusy}
              />
            </Field>
            <Field label="E-mail (facultatif)">
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                placeholder="contact@exemple.bj"
                disabled={createBusy}
              />
            </Field>
            <Field label="Mot de passe" hint="Laisser vide pour utiliser Passer123">
              <input
                className="input"
                type="text"
                autoComplete="new-password"
                value={form.password}
                onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                placeholder="Passer123"
                disabled={createBusy}
              />
            </Field>
            {form.role === 'CLIENT' ? (
              <>
                <Field label="Engin du client (facultatif)" hint="Le client pourra le modifier depuis son profil mobile.">
                  <select
                    className="select"
                    value={form.vehicleType}
                    onChange={(event) => setForm((prev) => ({ ...prev, vehicleType: event.target.value, vehicleLabel: event.target.value ? prev.vehicleLabel : '' }))}
                    disabled={createBusy}
                  >
                    <option value="">Non renseigné</option>
                    {Object.entries(VEHICLE_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Modèle ou description (facultatif)">
                  <input
                    className="input"
                    value={form.vehicleLabel}
                    onChange={(event) => setForm((prev) => ({ ...prev, vehicleLabel: event.target.value }))}
                    placeholder="Ex. : Toyota Corolla — 1234 AB"
                    disabled={createBusy || !form.vehicleType}
                  />
                </Field>
              </>
            ) : null}
            {form.role === 'STATION_ADMIN' ? (
              <Field label="Station gérée *" wide hint="Cet administrateur ne verra que l’activité de cette station.">
                <select
                  className="select"
                  value={form.stationId}
                  onChange={(event) => setForm((prev) => ({ ...prev, stationId: event.target.value }))}
                  disabled={createBusy}
                >
                  {stationOptions.length === 0 ? <option value="">Aucune station</option> : null}
                  {stationOptions.map((station) => (
                    <option key={station.id} value={station.id}>
                      {station.name} — {station.city}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            {createError ? (
              <div className="span-2">
                <ErrorBanner message={createError} onClose={() => setCreateError(null)} />
              </div>
            ) : null}
          </form>
        </Modal>
      ) : null}

      {detail ? (
        <Modal
          title={detail.fullName}
          subtitle={`${ROLE_LABELS[detail.role] || detail.role}${detail.stationName ? ` · ${detail.stationName}` : ''}`}
          size="wide"
          onClose={detailBusy ? undefined : () => setDetail(null)}
        >
          {detailError ? <ErrorBanner message={detailError} onClose={() => setDetailError(null)} /> : null}
          {detailLoading && !detail.recentReservations ? (
            <Loading label="Chargement de la fiche…" />
          ) : (
            <>
              <div className="user-summary">
                <div className="user-summary-card">
                  <span>Portefeuille</span>
                  <strong>{fmtFcfa(detail.walletBalance)}</strong>
                </div>
                <div className="user-summary-card">
                  <span>Réservations</span>
                  <strong>{detail.reservationsCount}</strong>
                </div>
                <div className="user-summary-card">
                  <span>Total retiré</span>
                  <strong>{fmtFcfa(detail.totalSpent ?? 0)}</strong>
                </div>
                <div className="user-summary-card">
                  <span>Dernière activité</span>
                  <strong>{detail.lastActivityAt ? fmtDate(detail.lastActivityAt) : '—'}</strong>
                </div>
              </div>

              <div className="details-grid">
                <Detail label="Téléphone">{detail.phone}</Detail>
                <Detail label="E-mail">{detail.email || '—'}</Detail>
                <Detail label="Statut">
                  <StatusBadge label={detail.isActive ? 'Actif' : 'Bloqué'} tone={detail.isActive ? 'success' : 'dashed'} />
                </Detail>
                <Detail label="Compte créé le">{fmtDateTime(detail.createdAt)}</Detail>
                {detail.role === 'CLIENT' ? (
                  <Detail label="Engin">
                    {detail.vehicleType || detail.vehicleLabel
                      ? vehicleSummary(detail.vehicleType, detail.vehicleLabel)
                      : 'Non renseigné'}
                  </Detail>
                ) : null}
                {detail.stationName ? <Detail label="Station">{detail.stationName}{detail.stationCity ? ` · ${detail.stationCity}` : ''}</Detail> : null}
              </div>

              <div className="user-actions">
                {detail.id !== user?.id ? (
                  <button
                    type="button"
                    className={`btn ${detail.isActive ? 'btn--ghost' : 'btn--primary'}`}
                    onClick={() => setConfirm({ target: detail, nextActive: !detail.isActive })}
                    disabled={detailBusy}
                  >
                    {detail.isActive ? 'Bloquer ce compte' : 'Réactiver ce compte'}
                  </button>
                ) : null}
              </div>

              {isSuper && detail.role !== 'CLIENT' ? (
                <div className="panel mt-16">
                  <div className="panel-head">
                    <div>
                      <h2>Station de rattachement</h2>
                      <p>Déplacez ce compte vers une autre station si nécessaire.</p>
                    </div>
                  </div>
                  <div className="panel-body">
                    <div className="toolbar toolbar--flat">
                      <label className="field" style={{ minWidth: 240 }}>
                        <span className="field-label">Station</span>
                        <select className="select" value={newStationId} onChange={(event) => setNewStationId(event.target.value)} disabled={detailBusy}>
                          {stationOptions.map((station) => (
                            <option key={station.id} value={station.id}>
                              {station.name} — {station.city}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={changeStation}
                        disabled={detailBusy || !newStationId || newStationId === detail.stationId}
                      >
                        Changer de station
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {isSuper ? (
                <div className="panel mt-16">
                  <div className="panel-head">
                    <div>
                      <h2>Réinitialiser le mot de passe</h2>
                      <p>Communiquez le nouveau mot de passe à l’utilisateur après l’opération.</p>
                    </div>
                  </div>
                  <div className="panel-body">
                    <div className="toolbar toolbar--flat">
                      <label className="field" style={{ minWidth: 240 }}>
                        <span className="field-label">Nouveau mot de passe</span>
                        <input
                          className="input"
                          type="text"
                          autoComplete="new-password"
                          placeholder="6 caractères minimum"
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                          disabled={detailBusy}
                        />
                      </label>
                      <button type="button" className="btn btn--primary" onClick={resetPassword} disabled={detailBusy || newPassword.length < 6}>
                        Réinitialiser
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              <h3 className="mt-16" style={{ fontSize: 14, marginBottom: 8 }}>Réservations récentes</h3>
              {(detail.recentReservations || []).length === 0 ? (
                <div className="state-box">
                  <strong>Aucune réservation</strong>
                  <span>Ce compte n’a encore passé aucune réservation.</span>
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
                      {detail.recentReservations.map((item) => (
                        <tr key={item.id}>
                          <td className="cell-mono nowrap">{item.reference}</td>
                          <td>{item.stationName}</td>
                          <td className="nowrap">
                            {item.productName}
                            <span className="cell-sub">{fmtNumber(item.quantityLiters)} L</span>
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
            </>
          )}
        </Modal>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={confirm.nextActive ? 'Réactiver ce compte ?' : 'Bloquer ce compte ?'}
          message={
            confirm.nextActive
              ? `${confirm.target.fullName} pourra de nouveau se connecter et utiliser la plateforme.`
              : `${confirm.target.fullName} ne pourra plus se connecter. Ses réservations et son portefeuille sont conservés.`
          }
          confirmLabel={confirm.nextActive ? 'Réactiver' : 'Bloquer'}
          cancelLabel="Annuler"
          busy={detailBusy}
          onCancel={() => setConfirm(null)}
          onConfirm={toggleActive}
        />
      ) : null}
    </>
  );
}

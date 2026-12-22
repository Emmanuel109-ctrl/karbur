export function fmtFcfa(value) {
  const amount = Number(value || 0);
  return `${amount.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;
}

export function fmtNumber(value, digits = 2) {
  const number = Number(value || 0);
  return number.toLocaleString('fr-FR', { maximumFractionDigits: digits }).replace(/\u202f|\u00a0/g, ' ');
}

export function fmtDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fmtDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export const RESERVATION_STATUS = {
  PENDING_PAYMENT: 'En attente de paiement',
  CONFIRMED: 'Confirmée',
  COMPLETED: 'Retirée',
  CANCELLED: 'Annulée',
  EXPIRED: 'Expirée',
  FAILED: 'Échouée',
};

export const PAYMENT_STATUS = {
  PENDING: 'En attente',
  SUCCESS: 'Réussie',
  FAILED: 'Échouée',
  REFUNDED: 'Remboursée',
};

export const REFUND_STATUS = {
  PENDING: 'En attente',
  PROCESSED: 'Traitée',
  REJECTED: 'Refusée',
};

export const PROVIDER_LABELS = {
  MOCK: 'Mobile Money (simulation)',
  MTN_MOMO: 'MTN Mobile Money',
  ORANGE_MONEY: 'Orange Money',
};

export const ROLE_LABELS = {
  CLIENT: 'Client',
  AGENT: 'Agent',
  STATION_ADMIN: 'Administrateur de station',
  ADMIN: 'Super administrateur',
};

// Types d'engins proposes aux clients (inscription, profil et reservation).
export const VEHICLE_TYPE_LABELS = {
  MOTO: 'Moto',
  TRICYCLE: 'Tricycle',
  VOITURE: 'Voiture',
  PICKUP: 'Pick-up',
  CAMION: 'Camion',
  JERRICAN: 'Jerricans',
  AUTRE: 'Autre engin',
};

// Libelle lisible d'un engin : type et description facultative ("Moto - Zémidjan").
export function vehicleSummary(type, label) {
  const typeLabel = VEHICLE_TYPE_LABELS[type] || type || '';
  const detail = String(label || '').trim();
  if (typeLabel && detail) return `${typeLabel} - ${detail}`;
  return typeLabel || detail || '—';
}

// Telechargement CSV (separateur point-virgule et BOM pour Excel).
export function downloadCsv(filename, headers, rows) {
  const escape = (value) => {
    if (value === null || value === undefined) return '';
    const text = String(value).replace(/"/g, '""');
    return /[";\n\r]/.test(text) ? `"${text}"` : text;
  };
  const lines = [headers.map((h) => escape(h.label ?? h)).join(';')];
  for (const row of rows) {
    if (Array.isArray(row)) lines.push(row.map(escape).join(';'));
    else lines.push((headers.map((h) => h.key)).map((key) => escape(row[key])).join(';'));
  }
  const blob = new Blob([`\ufeff${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function toIsoStart(dateText) {
  if (!dateText) return undefined;
  const date = new Date(`${dateText}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function toIsoEnd(dateText) {
  if (!dateText) return undefined;
  const date = new Date(`${dateText}T23:59:59`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

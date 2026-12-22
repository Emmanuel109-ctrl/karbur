// Verifie la tache planifiee d'expiration : reservation payee non retiree -> EXPIRED,
// penalite 10 % (min 500, max 3000) pour la station, reste credite au wallet ;
// reservation non payee -> FAILED. Les quantites sont liberees dans les deux cas.
// Usage : node scripts/test-expiry.mjs   (API demarree, duree ~40 s max)

import { PrismaClient } from '@prisma/client';

process.env.DATABASE_URL ||= 'file:./dev.db';
const prisma = new PrismaClient();
const BASE = process.env.API_URL || 'http://localhost:3000/api/v1';
let failures = 0;

function check(condition, label, detail) {
  if (condition) {
    console.log(`OK   ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL ${label}`, detail !== undefined ? JSON.stringify(detail).slice(0, 400) : '');
  }
}

async function call(method, path, { token, body, headers } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: response.status, body: json };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const futureIso = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();

const run = async () => {
  const login = await call('POST', '/auth/login', { body: { phone: '+22997000003', password: 'Passer123' } });
  const token = login.body.tokens.accessToken;

  // Libere les reservations actives du compte de test (dont la reservation de demo).
  const existing = await call('GET', '/reservations?limit=50', { token });
  for (const item of existing.body.data) {
    if (['CONFIRMED', 'PENDING_PAYMENT'].includes(item.status)) {
      await call('POST', `/reservations/${item.id}/cancel`, { token, body: { reason: 'test expiration' } });
    }
  }

  const stations = await call('GET', '/stations?q=Cotonou&limit=10', { token });
  const station = stations.body.data.find((s) => s.name === 'Station Cotonou Centre');
  const products = await call('GET', `/stations/${station.id}/products`, { token });
  const essence = products.body.data.find((p) => p.name === 'Essence');

  const stockBefore = essence.availableLiters;
  const walletBefore = (await call('GET', '/wallet', { token })).body.balance;

  // Reservation payee (20 L) et reservation non payee (10 L).
  const paid = await call('POST', '/reservations', {
    token,
    body: { stationId: station.id, productId: essence.productId, quantityLiters: 20, pickupAt: futureIso(30) },
  });
  check(paid.status === 201, 'Reservation payee creee', paid.body);
  const payment = await call('POST', '/payments', {
    token,
    body: { reservationId: paid.body.id, phoneNumber: '+22997000003', provider: 'MOCK' },
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
  check(payment.status === 201, 'Reservation payee payee', payment.body);

  const unpaid = await call('POST', '/reservations', {
    token,
    body: { stationId: station.id, productId: essence.productId, quantityLiters: 10, pickupAt: futureIso(30) },
  });
  check(unpaid.status === 201, 'Reservation non payee creee', unpaid.body);

  const stockReserved = (await call('GET', `/stations/${station.id}/products`, { token })).body.data.find(
    (p) => p.productId === essence.productId,
  ).availableLiters;
  check(stockReserved === stockBefore - 30, 'Quantites bloquees (20 + 10 L)', { stockBefore, stockReserved });

  // On force la date limite dans le passe pour ne pas attendre 30 minutes.
  await prisma.reservation.updateMany({
    where: { id: { in: [paid.body.id, unpaid.body.id] } },
    data: { expiresAt: new Date(Date.now() - 5000) },
  });

  let paidRow = null;
  let unpaidRow = null;
  const deadline = Date.now() + 50_000;
  while (Date.now() < deadline) {
    paidRow = await prisma.reservation.findUnique({ where: { id: paid.body.id } });
    unpaidRow = await prisma.reservation.findUnique({ where: { id: unpaid.body.id } });
    if (paidRow.status === 'EXPIRED' && unpaidRow.status === 'FAILED') break;
    await sleep(2000);
  }

  check(paidRow.status === 'EXPIRED', 'Reservation payee non retiree -> EXPIRED', paidRow.status);
  check(unpaidRow.status === 'FAILED', 'Reservation non payee -> FAILED', unpaidRow.status);

  // Montant paye = quantite x prix fige ; penalite 10 % (500 a 3 000 FCFA), reste credite.
  const paidTotal = paid.body.totalAmount;
  const expectedPenalty = Math.min(3000, Math.max(500, Math.round(paidTotal * 0.1)));
  const expectedCredit = paidTotal - expectedPenalty;
  check(paidRow.penaltyAmount === expectedPenalty, `Penalite = ${expectedPenalty} FCFA`, paidRow.penaltyAmount);
  check(paidRow.creditedAmount === expectedCredit, `Credit = ${expectedCredit} FCFA`, paidRow.creditedAmount);
  check(unpaidRow.penaltyAmount === null, 'Aucune penalite pour une reservation non payee');

  const walletAfter = (await call('GET', '/wallet', { token })).body.balance;
  check(walletAfter === walletBefore + expectedCredit, 'Wallet credite du reste', { walletBefore, walletAfter });

  const transactions = await call('GET', '/wallet/transactions?limit=5', { token });
  const creditTx = transactions.body.data.find((t) => t.reservationId === paid.body.id && t.type === 'CREDIT_NO_SHOW');
  check(!!creditTx && creditTx.amount === expectedCredit, 'Transaction CREDIT_NO_SHOW tracee', transactions.body.data);

  const stockAfter = (await call('GET', `/stations/${station.id}/products`, { token })).body.data.find(
    (p) => p.productId === essence.productId,
  ).availableLiters;
  check(stockAfter === stockBefore, 'Quantites liberees apres expiration', { stockBefore, stockAfter });

  console.log(failures === 0 ? '\nEXPIRATION : TOUS LES TESTS PASSENT' : `\n${failures} TEST(S) EN ECHEC`);
  await prisma.$disconnect();
  process.exit(failures === 0 ? 0 : 1);
};

run().catch(async (error) => {
  console.error('Erreur du script :', error);
  await prisma.$disconnect();
  process.exit(1);
});

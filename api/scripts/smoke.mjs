// Test de fumee de bout en bout : parcours reservation -> paiement -> retrait,
// annulation avec credit, demande de remboursement, controles d'acces.
// Usage : node scripts/smoke.mjs   (API demarree sur http://localhost:3000)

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

const futureIso = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();

const run = async () => {
  // 1. Sante
  const health = await call('GET', '/health');
  check(health.status === 200 && health.body.status === 'ok', 'GET /health');

  // 2. Connexion client
  const clientLogin = await call('POST', '/auth/login', {
    body: { phone: '+22997000003', password: 'Passer123' },
  });
  check(clientLogin.status === 200 && !!clientLogin.body.tokens?.accessToken, 'POST /auth/login client');
  const client = clientLogin.body.tokens.accessToken;

  // 3. Stations proches
  const stations = await call('GET', '/stations?lat=6.3654&lng=2.4183&radius=30&limit=50', { token: client });
  check(stations.status === 200 && stations.body.data.length >= 5, 'GET /stations retourne les stations', stations.body);
  const distances = stations.body.data.map((s) => s.distanceKm);
  check(
    distances.every((d, i) => i === 0 || d >= distances[i - 1]),
    'Stations triees par distance croissante',
    distances,
  );
  const cotonou = stations.body.data.find((s) => s.name === 'Station Cotonou Centre');
  check(!!cotonou, 'Station Cotonou Centre presente');

  // 4. Produits de la station
  const products = await call('GET', `/stations/${cotonou.id}/products`, { token: client });
  const essence = products.body.data?.find((p) => p.name === 'Essence');
  check(!!essence && essence.available && essence.availableLiters > 0, 'Essence disponible a Cotonou Centre', products.body);
  const stockBefore = essence.availableLiters;

  // 5. Reservation avec cle d'idempotence
  const idemKey = crypto.randomUUID();
  const reservationBody = {
    stationId: cotonou.id,
    productId: essence.productId,
    quantityLiters: 20,
    pickupAt: futureIso(30),
  };
  const reservation = await call('POST', '/reservations', {
    token: client,
    body: reservationBody,
    headers: { 'Idempotency-Key': idemKey },
  });
  check(reservation.status === 201 && reservation.body.status === 'PENDING_PAYMENT', 'POST /reservations', reservation.body);
  check(reservation.body.totalAmount === 20 * essence.price, 'Montant total = quantite x prix', reservation.body);

  const replay = await call('POST', '/reservations', {
    token: client,
    body: reservationBody,
    headers: { 'Idempotency-Key': idemKey },
  });
  check(replay.body.id === reservation.body.id, 'Rejeu idempotent : meme reservation');

  const productsAfter = await call('GET', `/stations/${cotonou.id}/products`, { token: client });
  const essenceAfter = productsAfter.body.data.find((p) => p.productId === essence.productId);
  check(essenceAfter.availableLiters === stockBefore - 20, 'Quantite decrementee de 20 L', essenceAfter);

  // 6. Paiement : un montant envoye par le client est ignore
  const payKey = crypto.randomUUID();
  const payment = await call('POST', '/payments', {
    token: client,
    body: { reservationId: reservation.body.id, phoneNumber: '+22997000003', provider: 'MOCK', amount: 1 },
    headers: { 'Idempotency-Key': payKey },
  });
  check(payment.status === 201 && payment.body.status === 'SUCCEEDED', 'POST /payments', payment.body);
  check(payment.body.amount === reservation.body.totalAmount, 'Montant impose par le serveur (amount client ignore)', payment.body);

  const payReplay = await call('POST', '/payments', {
    token: client,
    body: { reservationId: reservation.body.id, phoneNumber: '+22997000003', provider: 'MOCK' },
    headers: { 'Idempotency-Key': payKey },
  });
  check(payReplay.body.id === payment.body.id, 'Rejeu idempotent : meme paiement');

  const paid = await call('GET', `/reservations/${reservation.body.id}`, { token: client });
  check(paid.body.status === 'CONFIRMED' && !!paid.body.qrToken, 'Reservation confirmee avec QR', paid.body);

  // 7. QR puis validation par l'agent
  const qr = await call('GET', `/reservations/${reservation.body.id}/qr`, { token: client });
  check(qr.status === 200 && !!qr.body.qrToken, 'GET /reservations/:id/qr');

  const agentLogin = await call('POST', '/auth/login', {
    body: { phone: '+22997000002', password: 'Passer123' },
  });
  check(agentLogin.status === 200, 'POST /auth/login agent');
  const agent = agentLogin.body.tokens.accessToken;

  const badQr = await call('POST', `/reservations/${reservation.body.id}/validate`, {
    token: agent,
    body: { qrToken: 'mauvais-code' },
  });
  check(badQr.status === 409 && badQr.body.code === 'INVALID_QR_CODE', 'QR invalide refuse', badQr.body);

  const validated = await call('POST', `/reservations/${reservation.body.id}/validate`, {
    token: agent,
    body: { qrToken: qr.body.qrToken },
  });
  check(validated.status === 200 && validated.body.status === 'COMPLETED', 'Validation du retrait par l agent', validated.body);

  // 8. Annulation avant echeance -> credit integral du wallet
  const second = await call('POST', '/reservations', {
    token: client,
    body: { stationId: cotonou.id, productId: essence.productId, quantityLiters: 5, pickupAt: futureIso(60) },
  });
  check(second.status === 201, 'Deuxieme reservation creee', second.body);
  const secondPay = await call('POST', '/payments', {
    token: client,
    body: { reservationId: second.body.id, phoneNumber: '+22997000003', provider: 'MOCK' },
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
  check(secondPay.status === 201, 'Deuxieme paiement', secondPay.body);
  const cancelled = await call('POST', `/reservations/${second.body.id}/cancel`, {
    token: client,
    body: { reason: 'empechement' },
  });
  check(cancelled.status === 200 && cancelled.body.status === 'CANCELLED', 'Annulation avant echeance', cancelled.body);

  const wallet = await call('GET', '/wallet', { token: client });
  check(wallet.status === 200 && wallet.body.balance === second.body.totalAmount, 'Wallet credite du montant annule', wallet.body);
  const walletAfterCancel = wallet.body.balance;

  // 9. Demande de remboursement puis rejet par l'admin -> credit restitue
  const refund = await call('POST', '/wallet/refund-requests', {
    token: client,
    body: { amount: 2000, phoneNumber: '+22997000003' },
  });
  check(refund.status === 201 && refund.body.status === 'PENDING', 'POST /wallet/refund-requests', refund.body);
  const walletDebited = await call('GET', '/wallet', { token: client });
  check(walletDebited.body.balance === walletAfterCancel - 2000, 'Wallet debite a la demande', walletDebited.body);

  const adminLogin = await call('POST', '/auth/login', {
    body: { phone: '+22997000001', password: 'Passer123' },
  });
  const admin = adminLogin.body.tokens.accessToken;
  const forbidden = await call('GET', '/admin/stats', { token: client });
  check(forbidden.status === 403, 'Client interdit sur /admin/stats', forbidden.body);

  const rejected = await call('PATCH', `/admin/refund-requests/${refund.body.id}`, {
    token: admin,
    body: { status: 'REJECTED', comment: 'test' },
  });
  check(rejected.status === 200 && rejected.body.status === 'REJECTED', 'Rejet de la demande par l admin', rejected.body);
  const walletRestored = await call('GET', '/wallet', { token: client });
  check(walletRestored.body.balance === walletAfterCancel, 'Wallet restitue apres rejet', walletRestored.body);

  // 10. Statistiques et audit admin
  const stats = await call('GET', '/admin/stats', { token: admin });
  check(stats.status === 200 && stats.body.completed >= 1 && stats.body.revenue >= reservation.body.totalAmount, 'GET /admin/stats', stats.body);
  const audit = await call('GET', '/admin/audit', { token: admin });
  check(audit.status === 200 && audit.body.data.length > 0, 'GET /admin/audit');

  // 11. Endpoint public avec cle API
  const noKey = await call('GET', '/public/stations');
  check(noKey.status === 401, 'GET /public/stations sans cle -> 401');
  const withKey = await call('GET', '/public/stations', { headers: { 'X-API-Key': 'demo-public-key' } });
  check(withKey.status === 200 && withKey.body.data.length >= 5, 'GET /public/stations avec cle');

  // 12. Erreur metier : produit declare indisponible
  const fidjrosse = stations.body.data.find((s) => s.name === 'Station Fidjrossè');
  const fidjrosseProducts = await call('GET', `/stations/${fidjrosse.id}/products`, { token: client });
  const unavailable = fidjrosseProducts.body.data.find((p) => !p.available);
  if (unavailable) {
    const refused = await call('POST', '/reservations', {
      token: client,
      body: {
        stationId: fidjrosse.id,
        productId: unavailable.productId,
        quantityLiters: 5,
        pickupAt: futureIso(30),
      },
    });
    check(
      refused.status === 422 && refused.body.code === 'PRODUCT_UNAVAILABLE',
      'Refus 422 PRODUCT_UNAVAILABLE',
      refused.body,
    );
  } else {
    check(false, 'Un produit indisponible attendu a Fidjrossè');
  }

  console.log(failures === 0 ? '\nTOUS LES TESTS PASSENT' : `\n${failures} TEST(S) EN ECHEC`);
  process.exit(failures === 0 ? 0 : 1);
};

run().catch((error) => {
  console.error('Erreur du script :', error);
  process.exit(1);
});

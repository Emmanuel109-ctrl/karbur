// Test de bout en bout du systeme de commissions Karbur, de l'enregistrement des
// stations par le super administrateur et du cloisonnement des chiffres par station.
// Usage : node scripts/commissions-test.mjs  (API fraichement initialisee par le seed)

const BASE = process.env.API_URL || 'http://localhost:3000/api/v1';
let failures = 0;

function check(condition, label, detail) {
  if (condition) {
    console.log(`OK   ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL ${label}`, detail !== undefined ? JSON.stringify(detail).slice(0, 420) : '');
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

async function login(phone) {
  const res = await call('POST', '/auth/login', { body: { phone, password: 'Passer123' } });
  if (res.status >= 400) throw new Error(`Connexion impossible pour ${phone}: ${JSON.stringify(res.body)}`);
  return res.body.tokens.accessToken;
}

const run = async () => {
  const [superToken, cotonouAdminToken, portoAdminToken, agentCotonouToken, clientToken] = await Promise.all([
    login('+22997000001'),
    login('+22997000005'),
    login('+22997000006'),
    login('+22997000002'),
    login('+22997000003'),
  ]);

  // ---------------------------------------------------------- Etat initial (seed)
  const health = await call('GET', '/health');
  check(health.body?.version === '1.4.0', 'GET /health expose la version 1.4.0', health.body);

  const superStats0 = await call('GET', '/admin/stats', { token: superToken });
  check(
    superStats0.body?.scope === 'NETWORK' && superStats0.body.revenue === 10650 && superStats0.body.commission === 639 && superStats0.body.stationNet === 10011,
    'Super administrateur : commission Karbur = 639 FCFA sur le retrait de demo (6 % a Porto-Novo)',
    superStats0.body,
  );
  check(
    Array.isArray(superStats0.body?.stationBreakdown) && superStats0.body.stationBreakdown.length === 6,
    'Super administrateur : detail par station (6 stations)',
    superStats0.body?.stationBreakdown?.length,
  );
  const portoRow0 = superStats0.body.stationBreakdown.find((row) => row.stationName === 'Station Porto-Novo');
  check(
    portoRow0?.revenue === 10650 && portoRow0.commission === 639 && portoRow0.stationNet === 10011 && portoRow0.commissionRate === 6,
    'Detail par station : Porto-Novo (CA 10 650, commission 639, net 10 011, taux 6 %)',
    portoRow0,
  );

  const portoStats0 = await call('GET', '/admin/stats', { token: portoAdminToken });
  check(
    portoStats0.body?.scope === 'STATION' && portoStats0.body.revenue === 10650 && portoStats0.body.commission === 639 && portoStats0.body.stationNet === 10011 && portoStats0.body.commissionRate === 6,
    'Admin Porto-Novo : chiffre d affaires de sa station, commission et revenu net',
    portoStats0.body,
  );
  check(portoStats0.body?.stationBreakdown === undefined, 'Admin de station : pas de detail des autres stations', portoStats0.body?.stationBreakdown);

  const cotonouStats0 = await call('GET', '/admin/stats', { token: cotonouAdminToken });
  check(
    cotonouStats0.body?.revenue === 0 && cotonouStats0.body.commission === 0 && cotonouStats0.body.commissionRate === 5,
    'Admin Cotonou Centre : chiffre d affaires isole (0 FCFA, taux 5 %)',
    cotonouStats0.body,
  );

  // ---------------------------------------------------- Enregistrement des stations
  const stationsAsSuper = await call('GET', '/admin/stations?limit=50', { token: superToken });
  const cotonou = stationsAsSuper.body.data.find((s) => s.name === 'Station Cotonou Centre');
  const porto = stationsAsSuper.body.data.find((s) => s.name === 'Station Porto-Novo');
  check(cotonou?.commissionRate === 5 && porto?.commissionRate === 6, 'GET /admin/stations expose le taux de commission', { cotonou: cotonou?.commissionRate, porto: porto?.commissionRate });

  const newStationPayload = {
    name: 'Station Test Commission',
    address: 'Rue de test, Cotonou',
    city: 'Cotonou',
    latitude: 6.37,
    longitude: 2.42,
    commissionRate: 10,
  };
  const stationAdminCreates = await call('POST', '/admin/stations', { token: cotonouAdminToken, body: newStationPayload });
  check(stationAdminCreates.status === 403, 'Admin de station : ne peut pas enregistrer de station (403)', stationAdminCreates.body);

  const superCreates = await call('POST', '/admin/stations', { token: superToken, body: newStationPayload });
  check(
    superCreates.status === 201 && superCreates.body.commissionRate === 10 && superCreates.body.products?.length === 3,
    'Super administrateur : enregistre une station avec commission 10 % et catalogue complet',
    superCreates.body,
  );

  const defaultStationPayload = {
    name: 'Station Test Defaut',
    address: 'Rue du defaut, Cotonou',
    city: 'Cotonou',
    latitude: 6.38,
    longitude: 2.43,
  };
  const superCreatesDefault = await call('POST', '/admin/stations', { token: superToken, body: defaultStationPayload });
  check(superCreatesDefault.status === 201 && superCreatesDefault.body.commissionRate === 5, 'Super administrateur : commission par defaut de 5 %', superCreatesDefault.body);

  const invalidRate = await call('POST', '/admin/stations', {
    token: superToken,
    body: { ...newStationPayload, name: 'Station Taux Invalide', commissionRate: 80 },
  });
  check(invalidRate.status === 400, 'Taux de commission hors limites refuse (400)', invalidRate.body);

  // ------------------------------------------ Modification du taux de commission
  const stationAdminChangesRate = await call('PATCH', `/admin/stations/${cotonou.id}`, {
    token: cotonouAdminToken,
    body: { commissionRate: 12 },
  });
  check(stationAdminChangesRate.status === 403, 'Admin de station : ne peut pas modifier le taux de commission (403)', stationAdminChangesRate.body);

  const stationAdminSameRate = await call('PATCH', `/admin/stations/${cotonou.id}`, {
    token: cotonouAdminToken,
    body: { openingHours: cotonou.openingHours, commissionRate: 5 },
  });
  check(stationAdminSameRate.status === 200 && stationAdminSameRate.body.commissionRate === 5, 'Admin de station : peut modifier sa station sans toucher au taux', stationAdminSameRate.body);

  const superInvalidRate = await call('PATCH', `/admin/stations/${cotonou.id}`, { token: superToken, body: { commissionRate: 51 } });
  check(superInvalidRate.status === 400, 'Super administrateur : taux superieur a 50 refuse (400)', superInvalidRate.body);

  const superSetsRate = await call('PATCH', `/admin/stations/${cotonou.id}`, { token: superToken, body: { commissionRate: 10 } });
  check(superSetsRate.status === 200 && superSetsRate.body.commissionRate === 10, 'Super administrateur : fixe la commission de Cotonou Centre a 10 %', superSetsRate.body);

  // ----------------------------- Reservation, paiement, retrait et commission
  const station = await call('GET', `/stations/${cotonou.id}`, { token: clientToken });
  const essence = station.body.products.find((p) => p.name === 'Essence' && p.available && p.availableLiters > 10);
  const reservation = await call('POST', '/reservations', {
    token: clientToken,
    headers: { 'Idempotency-Key': `comm-test-${Date.now()}` },
    body: {
      stationId: cotonou.id,
      productId: essence.productId,
      quantityLiters: 10,
      pickupAt: futureIso(45),
      vehicleType: 'VOITURE',
      vehicleLabel: 'Toyota Corolla',
    },
  });
  check(
    reservation.status === 201 && reservation.body.totalAmount === 7300 && reservation.body.commissionRate === 10 && reservation.body.commissionAmount === 730 && reservation.body.stationNetAmount === 6570,
    'Reservation : commission figee a la creation (7 300 FCFA, 10 % = 730 FCFA, net station 6 570 FCFA)',
    reservation.body,
  );

  const payment = await call('POST', '/payments', {
    token: clientToken,
    headers: { 'Idempotency-Key': `comm-pay-${Date.now()}` },
    body: { reservationId: reservation.body.id, phoneNumber: '+22997000003', provider: 'MOCK' },
  });
  check(payment.status === 201 && payment.body.status === 'SUCCEEDED', 'Paiement Mobile Money simule reussi', payment.body);

  const cotonouBeforePickup = await call('GET', '/admin/stats', { token: cotonouAdminToken });
  check(
    cotonouBeforePickup.body?.revenue === 0 && cotonouBeforePickup.body.commission === 0,
    'Commission non acquise avant le retrait valide',
    cotonouBeforePickup.body,
  );

  const qr = await call('GET', `/reservations/${reservation.body.id}/qr`, { token: clientToken });
  const validated = await call('POST', `/reservations/${reservation.body.id}/validate`, {
    token: agentCotonouToken,
    body: { qrToken: qr.body.qrToken },
  });
  check(
    validated.status === 200 && validated.body.status === 'COMPLETED' && validated.body.commissionAmount === 730 && validated.body.stationNetAmount === 6570,
    'Retrait valide : reservation COMPLETED avec commission 730 FCFA et net station 6 570 FCFA',
    validated.body,
  );

  const cotonouAfter = await call('GET', '/admin/stats', { token: cotonouAdminToken });
  check(
    cotonouAfter.body?.revenue === 7300 && cotonouAfter.body.commission === 730 && cotonouAfter.body.stationNet === 6570 && cotonouAfter.body.completed === 1 && cotonouAfter.body.commissionRate === 10,
    'Admin Cotonou Centre : CA 7 300, commission 730, revenu net 6 570 FCFA',
    cotonouAfter.body,
  );

  const portoAfter = await call('GET', '/admin/stats', { token: portoAdminToken });
  check(
    portoAfter.body?.revenue === 10650 && portoAfter.body.commission === 639 && portoAfter.body.completed === 1,
    'Admin Porto-Novo : ses chiffres restent inchanges (cloisonnement)',
    portoAfter.body,
  );

  const superAfter = await call('GET', '/admin/stats', { token: superToken });
  const cotonouRow = superAfter.body.stationBreakdown.find((row) => row.stationId === cotonou.id);
  check(
    superAfter.body?.revenue === 17950 && superAfter.body.commission === 1369 && superAfter.body.stationNet === 16581 && superAfter.body.completed === 2,
    'Super administrateur : total reseau (CA 17 950, commission 1 369, net stations 16 581 FCFA)',
    superAfter.body,
  );
  check(
    cotonouRow?.revenue === 7300 && cotonouRow.commission === 730 && cotonouRow.stationNet === 6570 && cotonouRow.completed === 1,
    'Detail par station : Cotonou Centre (CA 7 300, commission 730, net 6 570)',
    cotonouRow,
  );

  // ------------------- Changement de taux : les reservations existantes figent
  const superRaisesRate = await call('PATCH', `/admin/stations/${cotonou.id}`, { token: superToken, body: { commissionRate: 7 } });
  check(superRaisesRate.status === 200 && superRaisesRate.body.commissionRate === 7, 'Super administrateur : taux de Cotonou Centre porte a 7 %', superRaisesRate.body);

  const cotonouAfterRateChange = await call('GET', '/admin/stats', { token: cotonouAdminToken });
  check(
    cotonouAfterRateChange.body?.commission === 730 && cotonouAfterRateChange.body.commissionRate === 7,
    'Changement de taux : la commission deja acquise reste figee (730 FCFA), le nouveau taux (7 %) sapplique aux prochaines reservations',
    cotonouAfterRateChange.body,
  );

  const nextReservation = await call('POST', '/reservations', {
    token: clientToken,
    headers: { 'Idempotency-Key': `comm-test-next-${Date.now()}` },
    body: { stationId: cotonou.id, productId: essence.productId, quantityLiters: 2, pickupAt: futureIso(60) },
  });
  check(
    nextReservation.status === 201 && nextReservation.body.totalAmount === 1460 && nextReservation.body.commissionRate === 7 && nextReservation.body.commissionAmount === 102 && nextReservation.body.stationNetAmount === 1358,
    'Nouvelle reservation : taux de 7 % applique (1 460 FCFA, commission 102 FCFA, net 1 358 FCFA)',
    nextReservation.body,
  );
  const cancelled = await call('POST', `/reservations/${nextReservation.body.id}/cancel`, { token: clientToken });
  check(cancelled.status === 200 || cancelled.status === 201, 'Annulation de la reservation de controle (aucune commission)', cancelled.body);

  console.log(failures === 0 ? '\nTOUS LES TESTS COMMISSIONS PASSENT' : `\n${failures} TEST(S) EN ECHEC`);
  process.exit(failures === 0 ? 0 : 1);
};

run().catch((error) => {
  console.error('Erreur du script :', error);
  process.exit(1);
});

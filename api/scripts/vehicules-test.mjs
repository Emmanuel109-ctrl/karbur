// Test de bout en bout des engins clients, de l'inscription publique et de la
// creation des agents par l'administrateur de station.
// Usage : node scripts/vehicules-test.mjs  (API fraichement initialisee par le seed)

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

const run = async () => {
  // ---------------------------------------------------------------- Inscription publique
  const registerClient = await call('POST', '/auth/register', {
    body: {
      phone: '+22997000101',
      fullName: 'Test Engin Moto',
      password: 'Passer123',
      vehicleType: 'MOTO',
      vehicleLabel: 'Zemidjan rouge',
    },
  });
  check(
    registerClient.status === 201 && registerClient.body.user?.role === 'CLIENT',
    'Inscription publique : compte client cree',
    registerClient.body,
  );
  check(
    registerClient.body.user?.vehicleType === 'MOTO' && registerClient.body.user?.vehicleLabel === 'Zemidjan rouge',
    'Inscription publique : engin enregistre (MOTO + libelle)',
    registerClient.body.user,
  );
  const clientToken = registerClient.body.tokens?.accessToken;

  const registerAgent = await call('POST', '/auth/register', {
    body: { phone: '+22997000102', fullName: 'Agent Pirate', password: 'Passer123', role: 'AGENT', stationId: 'x' },
  });
  check(
    registerAgent.status === 403 && registerAgent.body.code === 'AGENT_SELF_REGISTRATION_DISABLED',
    'Auto-inscription agent refusee (403 AGENT_SELF_REGISTRATION_DISABLED)',
    registerAgent.body,
  );

  const registerStationAdmin = await call('POST', '/auth/register', {
    body: { phone: '+22997000103', fullName: 'Admin Pirate', password: 'Passer123', role: 'STATION_ADMIN' },
  });
  check(registerStationAdmin.status === 403, 'Auto-inscription administrateur refusee', registerStationAdmin.body);

  const registerBadVehicle = await call('POST', '/auth/register', {
    body: { phone: '+22997000104', fullName: 'Engin Inconnu', password: 'Passer123', vehicleType: 'AVION' },
  });
  check(registerBadVehicle.status === 400, 'Type d engin invalide refuse', registerBadVehicle.body);

  const oldStations = await call('GET', '/auth/stations');
  check(oldStations.status === 404, 'Ancienne route publique /auth/stations supprimee', oldStations.status);

  // ---------------------------------------------------------------- Profil client (seed)
  const seeded = await call('POST', '/auth/login', { body: { phone: '+22997000003', password: 'Passer123' } });
  check(
    seeded.body.user?.vehicleType === 'VOITURE' && seeded.body.user?.vehicleLabel === 'Toyota Corolla',
    'Client de demonstration : engin VOITURE + Toyota Corolla',
    seeded.body.user,
  );
  const seededToken = seeded.body.tokens.accessToken;
  const updatedProfile = await call('PATCH', '/me', {
    token: seededToken,
    body: { vehicleType: 'MOTO', vehicleLabel: 'Zemidjan bleu' },
  });
  check(
    updatedProfile.status === 200 && updatedProfile.body.vehicleType === 'MOTO' && updatedProfile.body.vehicleLabel === 'Zemidjan bleu',
    'PATCH /me : modification de l engin du profil',
    updatedProfile.body,
  );

  // ---------------------------------------------------------------- Reservation et engin
  const stations = await call('GET', '/stations?lat=6.3654&lng=2.4183&radius=30&limit=50', { token: seededToken });
  const cotonou = stations.body.data.find((s) => s.name === 'Station Cotonou Centre');
  const products = await call('GET', `/stations/${cotonou.id}/products`, { token: seededToken });
  const essence = products.body.data.find((p) => p.name === 'Essence' && p.available);
  check(!!essence, 'Produit disponible trouve a Cotonou Centre', products.body);

  const inherit = await call('POST', '/reservations', {
    token: seededToken,
    body: { stationId: cotonou.id, productId: essence.productId, quantityLiters: 5, pickupAt: futureIso(30) },
  });
  check(
    inherit.status === 201 && inherit.body.vehicleType === 'MOTO' && inherit.body.vehicleLabel === 'Zemidjan bleu',
    'Reservation sans engin : reprise de l engin du profil',
    inherit.body,
  );

  // Le client de demonstration a deja une reservation de demo en attente : on solde
  // la reservation heritee avant d'en creer une autre avec un engin explicite.
  const cancelled = await call('POST', `/reservations/${inherit.body.id}/cancel`, { token: seededToken });
  check(cancelled.status === 200 || cancelled.status === 201, 'Annulation de la reservation heritee (libere un creneau actif)', cancelled.body);

  const explicit = await call('POST', '/reservations', {
    token: seededToken,
    body: {
      stationId: cotonou.id,
      productId: essence.productId,
      quantityLiters: 5,
      pickupAt: futureIso(45),
      vehicleType: 'TRICYCLE',
      vehicleLabel: 'Tricycle jaune',
    },
  });
  check(
    explicit.status === 201 && explicit.body.vehicleType === 'TRICYCLE' && explicit.body.vehicleLabel === 'Tricycle jaune',
    'Reservation avec engin explicite : snapshot sur la reservation',
    explicit.body,
  );

  // ---------------------------------------------------------------- Comptes crees par l'administration
  const superLogin = await call('POST', '/auth/login', { body: { phone: '+22997000001', password: 'Passer123' } });
  const superToken = superLogin.body.tokens.accessToken;
  const stationLogin = await call('POST', '/auth/login', { body: { phone: '+22997000005', password: 'Passer123' } });
  const stationToken = stationLogin.body.tokens.accessToken;

  const adminUsers = await call('GET', '/admin/users?limit=50', { token: superToken });
  const demoClient = adminUsers.body.data.find((u) => u.phone === '+22997000003');
  check(
    demoClient?.vehicleType === 'MOTO' && demoClient?.vehicleLabel === 'Zemidjan bleu',
    'GET /admin/users expose l engin du client',
    demoClient,
  );

  const createdByAdmin = await call('POST', '/admin/users', {
    token: superToken,
    body: {
      phone: '+22997000105',
      fullName: 'Client Cree Admin',
      role: 'CLIENT',
      password: 'Passer123',
      vehicleType: 'PICKUP',
      vehicleLabel: 'Hilux blanche',
    },
  });
  check(
    createdByAdmin.status === 201 && createdByAdmin.body.vehicleType === 'PICKUP' && createdByAdmin.body.vehicleLabel === 'Hilux blanche',
    'POST /admin/users : client cree avec son engin',
    createdByAdmin.body,
  );

  const updatedByAdmin = await call('PATCH', `/admin/users/${createdByAdmin.body.id}`, {
    token: superToken,
    body: { vehicleType: 'CAMION', vehicleLabel: 'Camion 10 roues' },
  });
  check(
    updatedByAdmin.status === 200 && updatedByAdmin.body.vehicleType === 'CAMION' && updatedByAdmin.body.vehicleLabel === 'Camion 10 roues',
    'PATCH /admin/users/:id : engin mis a jour',
    updatedByAdmin.body,
  );

  const superCreatesAgent = await call('POST', '/admin/agents', {
    token: superToken,
    body: { phone: '+22997000106', fullName: 'Agent Super', stationId: cotonou.id },
  });
  check(
    superCreatesAgent.status === 403,
    'Super administrateur ne cree pas d agent (reserve a l administrateur de station)',
    superCreatesAgent.body,
  );

  const stationCreatesAgent = await call('POST', '/admin/agents', {
    token: stationToken,
    body: { phone: '+22997000107', fullName: 'Agent Cotonou Test', stationId: cotonou.id },
  });
  check(
    stationCreatesAgent.status === 201 && stationCreatesAgent.body.role === 'AGENT' && stationCreatesAgent.body.stationId === cotonou.id,
    'Administrateur de station cree son agent',
    stationCreatesAgent.body,
  );

  // Reservation de l'agent / des engins dans la liste admin
  const adminReservations = await call('GET', '/admin/reservations?limit=50', { token: superToken });
  const explicitInAdmin = adminReservations.body.data.find((r) => r.id === explicit.body.id);
  check(
    explicitInAdmin?.vehicleType === 'TRICYCLE' && explicitInAdmin?.vehicleLabel === 'Tricycle jaune',
    'GET /admin/reservations expose l engin de la reservation',
    explicitInAdmin,
  );

  console.log(failures === 0 ? '\nTOUS LES TESTS ENGINS PASSENT' : `\n${failures} TEST(S) EN ECHEC`);
  process.exit(failures === 0 ? 0 : 1);
};

run().catch((error) => {
  console.error('Erreur du script :', error);
  process.exit(1);
});

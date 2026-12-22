// Test de bout en bout de la gestion des remboursements par station :
// chaque administrateur de station ne voit et ne traite que les demandes des
// clients ayant reserve chez lui ; le super administrateur garde la vue reseau.
// Usage : node scripts/refunds-test.mjs  (API initialisee par le seed)

import { PrismaClient } from '@prisma/client';

process.env.DATABASE_URL ||= 'file:./dev.db';
const prisma = new PrismaClient();
const BASE = process.env.API_URL || 'http://localhost:3000/api/v1';
let failures = 0;

function check(label, condition, detail) {
  if (condition) {
    console.log(`OK   ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL ${label}`, detail !== undefined ? JSON.stringify(detail).slice(0, 420) : '');
  }
}

async function call(method, path, { token, body } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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

async function login(phone) {
  const res = await call('POST', '/auth/login', { body: { phone, password: 'Passer123' } });
  if (res.status >= 400) throw new Error(`Connexion impossible pour ${phone}: ${JSON.stringify(res.body)}`);
  return res.body.tokens.accessToken;
}

async function creditWallet(phone, amount) {
  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user) throw new Error(`Compte introuvable : ${phone}`);
  const wallet = await prisma.wallet.upsert({
    where: { userId: user.id },
    update: { balance: { increment: amount } },
    create: { userId: user.id, balance: amount },
  });
  await prisma.walletTransaction.create({
    data: {
      walletId: wallet.id,
      type: 'CREDIT_TOPUP',
      amount,
      balanceAfter: wallet.balance,
      reason: 'Test remboursements',
    },
  });
  return user;
}

const run = async () => {
  const [superToken, cotonouToken, portoToken, agentToken, demoToken, awaToken] = await Promise.all([
    login('+22997000001'),
    login('+22997000005'),
    login('+22997000006'),
    login('+22997000002'),
    login('+22997000003'),
    login('+22997000007'),
  ]);

  // Mise en place : deux clients disposant d'un solde de 5 000 FCFA.
  const demo = await creditWallet('+22997000003', 5000);
  const awa = await creditWallet('+22997000007', 5000);

  // Client Demo (Cotonou Centre) demande 2 000 FCFA de remboursement.
  const demoRequest = await call('POST', '/wallet/refund-requests', {
    token: demoToken,
    body: { amount: 2000, phoneNumber: '+22997000003' },
  });
  check('Client Demo : demande de remboursement creee (201, PENDING)', demoRequest.status === 201 && demoRequest.body.status === 'PENDING', demoRequest);

  // Awa Soglo (Porto-Novo) demande 1 500 FCFA de remboursement.
  const awaRequest = await call('POST', '/wallet/refund-requests', {
    token: awaToken,
    body: { amount: 1500, phoneNumber: '+22997000007' },
  });
  check('Awa Soglo : demande de remboursement creee (201, PENDING)', awaRequest.status === 201 && awaRequest.body.status === 'PENDING', awaRequest);

  // ----- Consultation : cloisonnement par station
  const cotonouList = await call('GET', '/admin/refund-requests?status=PENDING&limit=20', { token: cotonouToken });
  check('Admin Cotonou Centre : liste 200 et voit uniquement la demande de son client', cotonouList.status === 200 && cotonouList.body.meta?.total === 1 && cotonouList.body.data?.[0]?.userName === 'Client Demo', cotonouList.body);
  const portoList = await call('GET', '/admin/refund-requests?status=PENDING&limit=20', { token: portoToken });
  check('Admin Porto-Novo : liste 200 et voit uniquement la demande de son client', portoList.status === 200 && portoList.body.meta?.total === 1 && portoList.body.data?.[0]?.userName === 'Awa Soglo', portoList.body);
  const superList = await call('GET', '/admin/refund-requests?status=PENDING&limit=20', { token: superToken });
  check('Super administrateur : voit les deux demandes du reseau', superList.status === 200 && superList.body.meta?.total === 2, superList.body);
  const agentList = await call('GET', '/admin/refund-requests', { token: agentToken });
  check('Agent de station : acces refuse (403)', agentList.status === 403, agentList.body);
  const clientList = await call('GET', '/admin/refund-requests', { token: demoToken });
  check('Client : acces refuse (403)', clientList.status === 403, clientList.body);

  // ----- Traitement hors perimetre refuse
  const cotonouOnAwa = await call('PATCH', `/admin/refund-requests/${awaRequest.body.id}`, {
    token: cotonouToken,
    body: { status: 'REJECTED' },
  });
  check('Admin Cotonou Centre : traitement de la demande d’un client d’une autre station refuse (403)', cotonouOnAwa.status === 403, cotonouOnAwa.body);
  const portoOnDemo = await call('PATCH', `/admin/refund-requests/${demoRequest.body.id}`, {
    token: portoToken,
    body: { status: 'PROCESSED' },
  });
  check('Admin Porto-Novo : traitement de la demande d’un client d’une autre station refuse (403)', portoOnDemo.status === 403, portoOnDemo.body);

  // ----- Refus par l'admin de station : le montant est restitue au portefeuille
  const cotonouReject = await call('PATCH', `/admin/refund-requests/${demoRequest.body.id}`, {
    token: cotonouToken,
    body: { status: 'REJECTED' },
  });
  check('Admin Cotonou Centre : refus de la demande de son client (200, REJECTED)', cotonouReject.status === 200 && cotonouReject.body.status === 'REJECTED', cotonouReject.body);
  const demoWallet = await call('GET', '/wallet', { token: demoToken });
  check('Client Demo : solde restitue apres refus (5 000 FCFA)', demoWallet.status === 200 && demoWallet.body.balance === 5000, demoWallet.body);
  const cotonouRejectAgain = await call('PATCH', `/admin/refund-requests/${demoRequest.body.id}`, {
    token: cotonouToken,
    body: { status: 'PROCESSED' },
  });
  check('Demande deja traitee : nouveau traitement refuse (409)', cotonouRejectAgain.status === 409, cotonouRejectAgain.body);

  // ----- Traitement par l'admin de station : le transfert est marque effectue
  const portoProcess = await call('PATCH', `/admin/refund-requests/${awaRequest.body.id}`, {
    token: portoToken,
    body: { status: 'PROCESSED' },
  });
  check('Admin Porto-Novo : marque la demande de son client comme traitee (200, PROCESSED)', portoProcess.status === 200 && portoProcess.body.status === 'PROCESSED', portoProcess.body);
  const awaWallet = await call('GET', '/wallet', { token: awaToken });
  check('Client Awa Soglo : solde inchange apres traitement (3 500 FCFA)', awaWallet.status === 200 && awaWallet.body.balance === 3500, awaWallet.body);
  const portoListAfter = await call('GET', '/admin/refund-requests?status=PROCESSED&limit=20', { token: portoToken });
  check('Admin Porto-Novo : retrouve la demande traitee dans son filtre', portoListAfter.status === 200 && portoListAfter.body.meta?.total === 1 && portoListAfter.body.data?.[0]?.status === 'PROCESSED', portoListAfter.body);
  const cotonouListAfter = await call('GET', '/admin/refund-requests?limit=20', { token: cotonouToken });
  check('Admin Cotonou Centre : ne voit jamais la demande de Porto-Novo', cotonouListAfter.status === 200 && cotonouListAfter.body.meta?.total === 1 && cotonouListAfter.body.data?.[0]?.userName === 'Client Demo', cotonouListAfter.body);

  // ----- Audit : les actions sont tracees au nom de l'admin de station
  const cotonouAdmin = await prisma.user.findUnique({ where: { phone: '+22997000005' } });
  const portoAdmin = await prisma.user.findUnique({ where: { phone: '+22997000006' } });
  const audit = await prisma.auditLog.findMany({ where: { action: 'REFUND_REQUEST_UPDATE' }, orderBy: { createdAt: 'desc' }, take: 4 });
  check(
    'Journal d’audit : refus et traitement traces au nom des admins de station',
    audit.some((entry) => entry.actorId === cotonouAdmin.id && entry.entityId === demoRequest.body.id) &&
      audit.some((entry) => entry.actorId === portoAdmin.id && entry.entityId === awaRequest.body.id),
    audit.map((entry) => ({ actor: entry.actorName, entityId: entry.entityId })),
  );

  // Nettoyage pour laisser la base prete pour le seed ou les autres tests.
  await prisma.refundRequest.deleteMany({ where: { id: { in: [demoRequest.body.id, awaRequest.body.id] } } });
  for (const user of [demo, awa]) {
    const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
    await prisma.walletTransaction.deleteMany({ where: { walletId: wallet.id, reason: 'Test remboursements' } });
    await prisma.wallet.update({ where: { userId: user.id }, data: { balance: 0 } });
  }
};

try {
  await run();
} catch (error) {
  failures += 1;
  console.error('ERREUR', error?.stack || error);
} finally {
  await prisma.$disconnect();
}
console.log(failures === 0 ? 'RESULTAT: TOUS LES TESTS PASSENT' : `RESULTAT: ${failures} ECHEC(S)`);
process.exit(failures ? 1 : 0);

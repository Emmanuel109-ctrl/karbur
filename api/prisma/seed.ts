import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Remise a zero dans l'ordre des dependances.
  await prisma.walletTransaction.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.refundRequest.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.report.deleteMany();
  await prisma.device.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.otpCode.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.stationProduct.deleteMany();
  await prisma.user.deleteMany();
  await prisma.product.deleteMany();
  await prisma.station.deleteMany();

  const passwordHash = bcrypt.hashSync('Passer123', 10);

  const products = await Promise.all([
    prisma.product.create({ data: { code: 'ESSENCE', name: 'Essence', unit: 'L', currentPrice: 730 } }),
    prisma.product.create({ data: { code: 'GASOIL', name: 'Gasoil', unit: 'L', currentPrice: 710 } }),
    prisma.product.create({ data: { code: 'GAZ', name: 'Gaz domestique', unit: 'KG', currentPrice: 650 } }),
  ]);
  const [essence, gasoil, gaz] = products;

  // Réseau de démonstration localisé au Bénin (Cotonou, Abomey-Calavi, Porto-Novo, Bohicon).
  const stationsData = [
    {
      name: 'Station Cotonou Centre',
      commissionRate: 5,
      brand: 'TotalEnergies',
      address: 'Boulevard Saint-Michel, Cotonou',
      city: 'Cotonou',
      district: 'Cotonou Centre',
      latitude: 6.3654,
      longitude: 2.4183,
      phone: '+22997000101',
      openingHours: '24h/24',
      services: ['Boutique', 'Gonflage'],
    },
    {
      name: 'Station Akpakpa',
      commissionRate: 4,
      brand: 'Oryx',
      address: 'Carrefour Akpakpa, Cotonou',
      city: 'Cotonou',
      district: 'Akpakpa',
      latitude: 6.3572,
      longitude: 2.4456,
      phone: '+22997000102',
      openingHours: '06:00-22:00',
      services: ['Lavage', 'Gonflage'],
    },
    {
      name: 'Station Fidjrossè',
      commissionRate: 5,
      brand: 'Sonacop',
      address: 'Route des Pêches, Fidjrossè',
      city: 'Cotonou',
      district: 'Fidjrossè',
      latitude: 6.3439,
      longitude: 2.3915,
      phone: '+22997000103',
      openingHours: '06:00-21:00',
      services: ['Boutique'],
    },
    {
      name: 'Station Calavi',
      commissionRate: 4.5,
      brand: 'TotalEnergies',
      address: 'Carrefour Calavi, Route Nationale 3',
      city: 'Abomey-Calavi',
      district: 'Calavi',
      latitude: 6.4489,
      longitude: 2.3556,
      phone: '+22997000104',
      openingHours: '05:00-23:00',
      services: ['Gonflage', 'Lavage', 'Boutique'],
    },
    {
      name: 'Station Porto-Novo',
      commissionRate: 6,
      brand: 'Oryx',
      address: 'Avenue Jean Bayol, Porto-Novo',
      city: 'Porto-Novo',
      district: 'Porto-Novo Centre',
      latitude: 6.4969,
      longitude: 2.6289,
      phone: '+22997000105',
      openingHours: '06:00-22:00',
      services: ['Boutique'],
    },
    {
      name: 'Station Bohicon',
      commissionRate: 3.5,
      brand: 'Sonacop',
      address: 'Route Nationale 2, Bohicon',
      city: 'Bohicon',
      district: 'Bohicon Centre',
      latitude: 7.1783,
      longitude: 2.0667,
      phone: '+22997000106',
      openingHours: '24h/24',
      services: ['Gonflage'],
    },
  ];

  const stations = [];
  for (const data of stationsData) {
    const station = await prisma.station.create({
      data: { ...data, services: JSON.stringify(data.services) },
    });
    stations.push(station);
  }

  // Disponibilites : chaque station a les trois produits, avec des ruptures volontaires.
  // index station, essence (dispo, litres), gasoil (dispo, litres), gaz (dispo, litres)
  const stock: number[][] = [
    [0, 1, 1500, 1, 900, 0, 0],
    [1, 1, 800, 1, 600, 1, 120],
    [2, 1, 400, 0, 0, 0, 0],
    [3, 1, 2000, 1, 1200, 1, 200],
    [4, 0, 0, 1, 700, 1, 80],
    [5, 1, 900, 1, 500, 1, 60],
  ];

  for (const [index, eDispo, eLiters, gDispo, gLiters, zDispo, zLiters] of stock) {
    const station = stations[index];
    await prisma.stationProduct.createMany({
      data: [
        { stationId: station.id, productId: essence.id, price: 730, available: !!eDispo, availableLiters: eLiters },
        { stationId: station.id, productId: gasoil.id, price: 710, available: !!gDispo, availableLiters: gLiters },
        { stationId: station.id, productId: gaz.id, price: 650, available: !!zDispo, availableLiters: zLiters },
      ],
    });
  }

  const admin = await prisma.user.create({
    data: {
      phone: '+22997000001',
      passwordHash,
      fullName: 'Administrateur',
      role: 'ADMIN',
      email: 'admin@stations.locale',
    },
  });

  // Administrateurs de station : chacun ne gere que sa propre station.
  await prisma.user.create({
    data: {
      phone: '+22997000005',
      passwordHash,
      fullName: 'Admin Cotonou Centre',
      role: 'STATION_ADMIN',
      stationId: stations[0].id,
      email: 'cotonou@stations.locale',
    },
  });

  await prisma.user.create({
    data: {
      phone: '+22997000006',
      passwordHash,
      fullName: 'Admin Porto-Novo',
      role: 'STATION_ADMIN',
      stationId: stations[4].id,
      email: 'porto-novo@stations.locale',
    },
  });

  await prisma.user.create({
    data: {
      phone: '+22997000002',
      passwordHash,
      fullName: 'Agent Cotonou Centre',
      role: 'AGENT',
      stationId: stations[0].id,
    },
  });

  await prisma.user.create({
    data: {
      phone: '+22997000004',
      passwordHash,
      fullName: 'Agent Porto-Novo',
      role: 'AGENT',
      stationId: stations[4].id,
    },
  });

  const client = await prisma.user.create({
    data: {
      phone: '+22997000003',
      passwordHash,
      fullName: 'Client Demo',
      role: 'CLIENT',
      vehicle: 'Toyota Corolla',
      vehicleType: 'VOITURE',
      vehicleLabel: 'Toyota Corolla',
      preferredProductId: essence.id,
      wallet: { create: { balance: 0 } },
    },
  });

  // Une reservation deja payee pour la demonstration du retrait par QR code.
  const pickupAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const expiresAt = new Date(pickupAt.getTime() + 30 * 60 * 1000);
  const quantity = 10;
  const unitPrice = 730;
  const totalAmount = quantity * unitPrice;

  await prisma.reservation.create({
    data: {
      reference: 'RES-DEMO-0001',
      userId: client.id,
      stationId: stations[0].id,
      productId: essence.id,
      quantityLiters: quantity,
      unitPrice,
      totalAmount,
      commissionRate: 5,
      commissionAmount: Math.round((totalAmount * 5) / 100),
      stationNetAmount: totalAmount - Math.round((totalAmount * 5) / 100),
      status: 'CONFIRMED',
      pickupAt,
      expiresAt,
      qrToken: 'demo-qr-token-0001',
      vehicleType: 'VOITURE',
      vehicleLabel: 'Toyota Corolla',
      payment: {
        create: {
          amount: totalAmount,
          provider: 'MOCK',
          providerRef: 'MOCK-DEMO-0001',
          status: 'SUCCEEDED',
        },
      },
    },
  });

  await prisma.stationProduct.update({
    where: { stationId_productId: { stationId: stations[0].id, productId: essence.id } },
    data: { availableLiters: { decrement: quantity } },
  });

  // Un second client, avec un retrait deja valide a Porto-Novo : l'administrateur
  // de la station Porto-Novo ne voit que ce client dans son espace.
  const clientPorto = await prisma.user.create({
    data: {
      phone: '+22997000007',
      passwordHash,
      fullName: 'Awa Soglo',
      role: 'CLIENT',
      vehicle: 'Zémidjan',
      vehicleType: 'MOTO',
      vehicleLabel: 'Zémidjan',
      preferredProductId: gasoil.id,
      wallet: { create: { balance: 0 } },
    },
  });

  const pastPickup = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const portoQuantity = 15;
  const portoUnitPrice = 710;
  const portoTotal = portoQuantity * portoUnitPrice;
  await prisma.reservation.create({
    data: {
      reference: 'RES-DEMO-0002',
      userId: clientPorto.id,
      stationId: stations[4].id,
      productId: gasoil.id,
      quantityLiters: portoQuantity,
      unitPrice: portoUnitPrice,
      totalAmount: portoTotal,
      commissionRate: 6,
      commissionAmount: Math.round((portoTotal * 6) / 100),
      stationNetAmount: portoTotal - Math.round((portoTotal * 6) / 100),
      status: 'COMPLETED',
      pickupAt: pastPickup,
      expiresAt: new Date(pastPickup.getTime() + 30 * 60 * 1000),
      pickedUpAt: new Date(pastPickup.getTime() + 12 * 60 * 1000),
      qrToken: 'demo-qr-token-0002',
      vehicleType: 'MOTO',
      vehicleLabel: 'Zémidjan',
      createdAt: new Date(pastPickup.getTime() - 20 * 60 * 1000),
      payment: {
        create: {
          amount: portoTotal,
          provider: 'MOCK',
          providerRef: 'MOCK-DEMO-0002',
          status: 'SUCCEEDED',
        },
      },
    },
  });

  await prisma.stationProduct.update({
    where: { stationId_productId: { stationId: stations[4].id, productId: gasoil.id } },
    data: { availableLiters: { decrement: portoQuantity } },
  });

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      actorName: admin.fullName,
      action: 'SEED',
      entity: 'Database',
      metadata: JSON.stringify({ stations: stations.length, products: products.length }),
    },
  });

  console.log('Base initialisee.');
  console.log('Comptes de demonstration (mot de passe : Passer123) :');
  console.log('  Super admin : +22997000001');
  console.log('  Admin station Cotonou Centre : +22997000005');
  console.log('  Admin station Porto-Novo     : +22997000006');
  console.log('  Agent : +22997000002 (Station Cotonou Centre)');
  console.log('  Agent : +22997000004 (Station Porto-Novo)');
  console.log('  Client: +22997000003');
  console.log('  Client: +22997000007 (retrait deja valide a Porto-Novo)');
  console.log('Reservations de demo : RES-DEMO-0001 (QR: demo-qr-token-0001), RES-DEMO-0002');
  console.log('Commissions Karbur : 5 % a Cotonou Centre, 6 % a Porto-Novo (retrait de demo : 639 FCFA)');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

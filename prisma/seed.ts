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
    prisma.product.create({ data: { code: 'ESSENCE', name: 'Essence', unit: 'L', currentPrice: 840 } }),
    prisma.product.create({ data: { code: 'GASOIL', name: 'Gasoil', unit: 'L', currentPrice: 720 } }),
    prisma.product.create({ data: { code: 'GAZ', name: 'Gaz domestique', unit: 'KG', currentPrice: 650 } }),
  ]);
  const [essence, gasoil, gaz] = products;

  const stationsData = [
    {
      name: 'Station Bonaberi',
      brand: 'Total',
      address: 'Route de Bonaberi, face au marche',
      city: 'Douala',
      district: 'Bonaberi',
      latitude: 4.0721,
      longitude: 9.6802,
      phone: '+237699000101',
      openingHours: '06:00-22:00',
      services: ['Gonflage', 'Lavage'],
    },
    {
      name: 'Station Akwa',
      brand: 'Shell',
      address: 'Boulevard de la Liberte, Akwa',
      city: 'Douala',
      district: 'Akwa',
      latitude: 4.0489,
      longitude: 9.7005,
      phone: '+237699000102',
      openingHours: '24h/24',
      services: ['Boutique', 'Gonflage'],
    },
    {
      name: 'Station Bonapriso',
      brand: 'Cameroon Oil',
      address: 'Rue Joffre, Bonapriso',
      city: 'Douala',
      district: 'Bonapriso',
      latitude: 4.036,
      longitude: 9.698,
      phone: '+237699000103',
      openingHours: '06:00-21:00',
      services: ['Boutique'],
    },
    {
      name: 'Station Ndokoti',
      brand: 'Total',
      address: 'Carrefour Ndokoti',
      city: 'Douala',
      district: 'Ndokoti',
      latitude: 4.043,
      longitude: 9.742,
      phone: '+237699000104',
      openingHours: '05:00-23:00',
      services: ['Gonflage', 'Lavage', 'Boutique'],
    },
    {
      name: 'Station Makepe',
      brand: 'Shell',
      address: 'Carrefour Makepe Missoke',
      city: 'Douala',
      district: 'Makepe',
      latitude: 4.072,
      longitude: 9.745,
      phone: '+237699000105',
      openingHours: '06:00-22:00',
      services: ['Gonflage'],
    },
    {
      name: 'Station Deido',
      brand: 'Cameroon Oil',
      address: 'Pont de Deido',
      city: 'Douala',
      district: 'Deido',
      latitude: 4.06,
      longitude: 9.71,
      phone: '+237699000106',
      openingHours: '24h/24',
      services: ['Boutique'],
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
        { stationId: station.id, productId: essence.id, price: 840, available: !!eDispo, availableLiters: eLiters },
        { stationId: station.id, productId: gasoil.id, price: 720, available: !!gDispo, availableLiters: gLiters },
        { stationId: station.id, productId: gaz.id, price: 650, available: !!zDispo, availableLiters: zLiters },
      ],
    });
  }

  const admin = await prisma.user.create({
    data: {
      phone: '+237690000001',
      passwordHash,
      fullName: 'Administrateur',
      role: 'ADMIN',
      email: 'admin@stations.local',
    },
  });

  await prisma.user.create({
    data: {
      phone: '+237690000002',
      passwordHash,
      fullName: 'Agent Bonaberi',
      role: 'AGENT',
      stationId: stations[0].id,
    },
  });

  await prisma.user.create({
    data: {
      phone: '+237690000004',
      passwordHash,
      fullName: 'Agent Akwa',
      role: 'AGENT',
      stationId: stations[1].id,
    },
  });

  const client = await prisma.user.create({
    data: {
      phone: '+237690000003',
      passwordHash,
      fullName: 'Client Demo',
      role: 'CLIENT',
      vehicle: 'Toyota Corolla',
      preferredProductId: essence.id,
      wallet: { create: { balance: 0 } },
    },
  });

  // Une reservation deja payee pour la demonstration du retrait par QR code.
  const pickupAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const expiresAt = new Date(pickupAt.getTime() + 30 * 60 * 1000);
  const quantity = 10;
  const unitPrice = 840;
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
      status: 'CONFIRMED',
      pickupAt,
      expiresAt,
      qrToken: 'demo-qr-token-0001',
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
  console.log('  Admin : +237690000001');
  console.log('  Agent : +237690000002 (Station Bonaberi)');
  console.log('  Client: +237690000003');
  console.log('Reservation de demo : RES-DEMO-0001 | QR: demo-qr-token-0001');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

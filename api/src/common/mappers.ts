export function mapStationProduct(sp: any) {
  return {
    productId: sp.productId,
    code: sp.product?.code ?? null,
    name: sp.product?.name ?? null,
    unit: sp.product?.unit ?? 'L',
    price: sp.price,
    available: sp.available,
    availableLiters: sp.availableLiters,
    updatedAt: sp.updatedAt,
  };
}

export function parseServices(raw: string | null | undefined): string[] {
  try {
    const value = JSON.parse(raw || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function mapStation(station: any, distanceKm: number | null = null) {
  return {
    id: station.id,
    name: station.name,
    brand: station.brand,
    address: station.address,
    city: station.city,
    district: station.district,
    latitude: station.latitude,
    longitude: station.longitude,
    phone: station.phone,
    openingHours: station.openingHours,
    services: parseServices(station.services),
    commissionRate: station.commissionRate ?? 0,
    isActive: station.isActive,
    distanceKm,
    products: station.products?.map(mapStationProduct),
    updatedAt: station.updatedAt,
  };
}

export function mapReservation(reservation: any) {
  return {
    id: reservation.id,
    reference: reservation.reference,
    stationId: reservation.stationId,
    stationName: reservation.station?.name ?? null,
    productId: reservation.productId,
    productName: reservation.product?.name ?? null,
    quantityLiters: reservation.quantityLiters,
    unitPrice: reservation.unitPrice,
    totalAmount: reservation.totalAmount,
    currency: reservation.currency,
    status: reservation.status,
    pickupAt: reservation.pickupAt,
    expiresAt: reservation.expiresAt,
    qrToken: reservation.qrToken,
    vehicleType: reservation.vehicleType ?? null,
    vehicleLabel: reservation.vehicleLabel ?? null,
    penaltyAmount: reservation.penaltyAmount,
    creditedAmount: reservation.creditedAmount,
    commissionRate: reservation.commissionRate ?? 0,
    commissionAmount: reservation.commissionAmount ?? 0,
    stationNetAmount: reservation.stationNetAmount ?? 0,
    createdAt: reservation.createdAt,
    pickedUpAt: reservation.pickedUpAt,
    updatedAt: reservation.updatedAt,
  };
}

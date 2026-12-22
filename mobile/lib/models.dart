DateTime? parseDate(dynamic value) {
  if (value == null) return null;
  if (value is DateTime) return value;
  return DateTime.tryParse(value.toString());
}

int parseInt(dynamic value, [int fallback = 0]) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse('$value') ?? fallback;
}

double parseDouble(dynamic value, [double fallback = 0]) {
  if (value is double) return value;
  if (value is num) return value.toDouble();
  return double.tryParse('$value') ?? fallback;
}

/// Types d'engins proposes au client (profil et reservation).
const Map<String, String> kVehicleTypeLabels = <String, String>{
  'MOTO': 'Moto',
  'TRICYCLE': 'Tricycle',
  'VOITURE': 'Voiture',
  'PICKUP': 'Pick-up',
  'CAMION': 'Camion',
  'JERRICAN': 'Jerricans',
  'AUTRE': 'Autre engin',
};

String vehicleTypeLabel(String? code) {
  if (code == null || code.isEmpty) return '';
  return kVehicleTypeLabels[code] ?? code;
}

String vehicleSummary(String? type, [String? label]) {
  final String t = vehicleTypeLabel(type);
  final String l = (label ?? '').trim();
  if (t.isEmpty && l.isEmpty) return '';
  if (t.isEmpty) return l;
  if (l.isEmpty) return t;
  return '$t - $l';
}

class User {
  User({
    required this.id,
    required this.phone,
    required this.fullName,
    required this.role,
    this.email,
    this.stationId,
    this.vehicle,
    this.vehicleType,
    this.vehicleLabel,
    this.preferredProductId,
  });

  final String id;
  final String phone;
  final String fullName;
  final String role;
  final String? email;
  final String? stationId;
  final String? vehicle;
  final String? vehicleType;
  final String? vehicleLabel;
  final String? preferredProductId;

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: json['id']?.toString() ?? '',
      phone: json['phone']?.toString() ?? '',
      fullName: json['fullName']?.toString() ?? '',
      role: json['role']?.toString() ?? 'CLIENT',
      email: json['email']?.toString(),
      stationId: json['stationId']?.toString(),
      vehicle: json['vehicle']?.toString(),
      vehicleType: json['vehicleType']?.toString(),
      vehicleLabel: json['vehicleLabel']?.toString(),
      preferredProductId: json['preferredProductId']?.toString(),
    );
  }
}

class StationProduct {
  StationProduct({
    required this.productId,
    required this.code,
    required this.name,
    required this.unit,
    required this.price,
    required this.available,
    required this.availableLiters,
    required this.updatedAt,
  });

  final String productId;
  final String code;
  final String name;
  final String unit;
  final int price;
  final bool available;
  final double availableLiters;
  final DateTime? updatedAt;

  bool get canReserve => available && availableLiters >= 1;

  factory StationProduct.fromJson(Map<String, dynamic> json) {
    return StationProduct(
      productId: json['productId']?.toString() ?? '',
      code: json['code']?.toString() ?? '',
      name: json['name']?.toString() ?? 'Produit',
      unit: json['unit']?.toString() ?? 'L',
      price: parseInt(json['price']),
      available: json['available'] == true,
      availableLiters: parseDouble(json['availableLiters']),
      updatedAt: parseDate(json['updatedAt']),
    );
  }
}

class Station {
  Station({
    required this.id,
    required this.name,
    required this.brand,
    required this.address,
    required this.city,
    required this.district,
    required this.latitude,
    required this.longitude,
    required this.phone,
    required this.openingHours,
    required this.services,
    required this.isActive,
    required this.products,
    required this.updatedAt,
    this.distanceKm,
  });

  final String id;
  final String name;
  final String? brand;
  final String address;
  final String city;
  final String? district;
  final double latitude;
  final double longitude;
  final String? phone;
  final String? openingHours;
  final List<String> services;
  final bool isActive;
  final List<StationProduct> products;
  final DateTime? updatedAt;
  final double? distanceKm;

  bool get hasAvailableProduct => products.any((p) => p.canReserve);

  String get fullAddress {
    final List<String> parts = <String>[];
    final String d = (district ?? '').trim();
    final String a = address.trim();
    final String c = city.trim();
    final String aLower = a.toLowerCase();
    if (d.isNotEmpty && !aLower.contains(d.toLowerCase())) parts.add(d);
    if (a.isNotEmpty) parts.add(a);
    if (c.isNotEmpty && !aLower.contains(c.toLowerCase()) && c.toLowerCase() != d.toLowerCase()) parts.add(c);
    return parts.join(', ');
  }

  factory Station.fromJson(Map<String, dynamic> json) {
    final List<StationProduct> products = (json['products'] as List? ?? const [])
        .whereType<Map>()
        .map((item) => StationProduct.fromJson(Map<String, dynamic>.from(item)))
        .toList();
    final List<String> services = (json['services'] as List? ?? const [])
        .map((item) => item.toString())
        .toList();
    return Station(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? 'Station',
      brand: json['brand']?.toString(),
      address: json['address']?.toString() ?? '',
      city: json['city']?.toString() ?? '',
      district: json['district']?.toString(),
      latitude: parseDouble(json['latitude']),
      longitude: parseDouble(json['longitude']),
      phone: json['phone']?.toString(),
      openingHours: json['openingHours']?.toString(),
      services: services,
      isActive: json['isActive'] != false,
      products: products,
      updatedAt: parseDate(json['updatedAt']),
      distanceKm: json['distanceKm'] == null ? null : parseDouble(json['distanceKm']),
    );
  }
}

class Reservation {
  Reservation({
    required this.id,
    required this.reference,
    required this.stationId,
    required this.stationName,
    required this.productId,
    required this.productName,
    required this.quantityLiters,
    required this.unitPrice,
    required this.totalAmount,
    required this.currency,
    required this.status,
    required this.pickupAt,
    required this.expiresAt,
    required this.qrToken,
    this.vehicleType,
    this.vehicleLabel,
    required this.penaltyAmount,
    required this.creditedAmount,
    required this.createdAt,
    required this.pickedUpAt,
    this.updatedAt,
  });

  final String id;
  final String reference;
  final String stationId;
  final String? stationName;
  final String productId;
  final String? productName;
  final double quantityLiters;
  final int unitPrice;
  final int totalAmount;
  final String currency;
  final String status;
  final DateTime? pickupAt;
  final DateTime? expiresAt;
  final String? qrToken;
  final String? vehicleType;
  final String? vehicleLabel;
  final int? penaltyAmount;
  final int? creditedAmount;
  final DateTime? createdAt;
  final DateTime? pickedUpAt;
  final DateTime? updatedAt;

  bool get isPending => status == 'PENDING_PAYMENT';
  bool get isConfirmed => status == 'CONFIRMED';
  bool get isCompleted => status == 'COMPLETED';
  bool get isCancelled => status == 'CANCELLED';
  bool get isExpired => status == 'EXPIRED';
  bool get isFailed => status == 'FAILED';
  bool get isActive => isPending || isConfirmed;

  bool get isExpiredByTime {
    if (!isConfirmed || expiresAt == null) return false;
    return DateTime.now().isAfter(expiresAt!);
  }

  factory Reservation.fromJson(Map<String, dynamic> json) {
    return Reservation(
      id: json['id']?.toString() ?? '',
      reference: json['reference']?.toString() ?? '',
      stationId: json['stationId']?.toString() ?? '',
      stationName: json['stationName']?.toString(),
      productId: json['productId']?.toString() ?? '',
      productName: json['productName']?.toString(),
      quantityLiters: parseDouble(json['quantityLiters']),
      unitPrice: parseInt(json['unitPrice']),
      totalAmount: parseInt(json['totalAmount']),
      currency: json['currency']?.toString() ?? 'XOF',
      status: json['status']?.toString() ?? '',
      pickupAt: parseDate(json['pickupAt']),
      expiresAt: parseDate(json['expiresAt']),
      qrToken: json['qrToken']?.toString(),
      vehicleType: json['vehicleType']?.toString(),
      vehicleLabel: json['vehicleLabel']?.toString(),
      penaltyAmount: json['penaltyAmount'] == null ? null : parseInt(json['penaltyAmount']),
      creditedAmount: json['creditedAmount'] == null ? null : parseInt(json['creditedAmount']),
      createdAt: parseDate(json['createdAt']),
      pickedUpAt: parseDate(json['pickedUpAt']),
      updatedAt: parseDate(json['updatedAt']),
    );
  }
}

class QrData {
  QrData({required this.qrToken, required this.expiresAt, required this.payload});
  final String qrToken;
  final DateTime? expiresAt;
  final String payload;

  factory QrData.fromJson(Map<String, dynamic> json) {
    return QrData(
      qrToken: json['qrToken']?.toString() ?? '',
      expiresAt: parseDate(json['expiresAt']),
      payload: json['payload']?.toString() ?? '',
    );
  }
}

class WalletInfo {
  WalletInfo({required this.balance, required this.currency});
  final int balance;
  final String currency;

  factory WalletInfo.fromJson(Map<String, dynamic> json) {
    return WalletInfo(balance: parseInt(json['balance']), currency: json['currency']?.toString() ?? 'XOF');
  }
}

class WalletTransaction {
  WalletTransaction({
    required this.id,
    required this.type,
    required this.amount,
    required this.balanceAfter,
    required this.reason,
    required this.reservationId,
    required this.createdAt,
  });

  final String id;
  final String type;
  final int amount;
  final int balanceAfter;
  final String? reason;
  final String? reservationId;
  final DateTime? createdAt;

  bool get isCredit => amount >= 0;

  factory WalletTransaction.fromJson(Map<String, dynamic> json) {
    return WalletTransaction(
      id: json['id']?.toString() ?? '',
      type: json['type']?.toString() ?? '',
      amount: parseInt(json['amount']),
      balanceAfter: parseInt(json['balanceAfter']),
      reason: json['reason']?.toString(),
      reservationId: json['reservationId']?.toString(),
      createdAt: parseDate(json['createdAt']),
    );
  }
}

class RefundRequest {
  RefundRequest({
    required this.id,
    required this.amount,
    required this.phoneNumber,
    required this.status,
    required this.createdAt,
    this.processedAt,
  });

  final String id;
  final int amount;
  final String phoneNumber;
  final String status;
  final DateTime? createdAt;
  final DateTime? processedAt;

  factory RefundRequest.fromJson(Map<String, dynamic> json) {
    return RefundRequest(
      id: json['id']?.toString() ?? '',
      amount: parseInt(json['amount']),
      phoneNumber: json['phoneNumber']?.toString() ?? '',
      status: json['status']?.toString() ?? 'PENDING',
      createdAt: parseDate(json['createdAt']),
      processedAt: parseDate(json['processedAt']),
    );
  }
}

class Paged<T> {
  Paged({required this.data, required this.total});
  final List<T> data;
  final int total;
}

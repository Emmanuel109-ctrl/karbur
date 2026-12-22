import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../models.dart';

class ApiException implements Exception {
  ApiException(this.status, this.code, this.message, [this.details = const []]);

  final int status;
  final String code;
  final String message;
  final List<dynamic> details;

  /// Message lisible : la premiere erreur de validation si elle existe.
  String get displayMessage {
    if (details.isNotEmpty) {
      final dynamic first = details.first;
      if (first is String && first.trim().isNotEmpty) return first;
      if (first is Map && first['message'] != null) return first['message'].toString();
    }
    return message;
  }

  @override
  String toString() => displayMessage;
}

String defaultApiBaseUrl() {
  const String defined = String.fromEnvironment('API_URL');
  if (defined.isNotEmpty) return defined;
  if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
    return 'http://10.0.2.2:3000/api/v1';
  }
  return 'http://localhost:3000/api/v1';
}

class ApiClient {
  ApiClient({String? baseUrl}) : baseUrl = baseUrl ?? defaultApiBaseUrl();

  final String baseUrl;
  final http.Client _client = http.Client();

  String? accessToken;
  String? refreshToken;
  Future<void> Function(String accessToken, String refreshToken)? onTokensRefreshed;

  /// Signale toute creation ou modification de reservation (utilise pour rafraichir les listes).
  void Function()? onReservationChanged;

  Future<dynamic> _request(
    String method,
    String path, {
    Object? body,
    Map<String, String?>? query,
    Map<String, String>? headers,
    bool auth = true,
    bool retry = true,
  }) async {
    Uri uri = Uri.parse('$baseUrl$path');
    if (query != null) {
      final Map<String, String> clean = {};
      query.forEach((key, value) {
        if (value != null && value.isNotEmpty) clean[key] = value;
      });
      if (clean.isNotEmpty) uri = uri.replace(queryParameters: clean);
    }

    http.Response response;
    try {
      final http.Request request = http.Request(method, uri);
      request.headers['Accept'] = 'application/json';
      if (body != null) {
        request.headers['Content-Type'] = 'application/json; charset=utf-8';
        request.body = jsonEncode(body);
      }
      if (auth && accessToken != null && accessToken!.isNotEmpty) {
        request.headers['Authorization'] = 'Bearer $accessToken';
      }
      if (headers != null) request.headers.addAll(headers);
      final http.StreamedResponse streamed = await _client.send(request).timeout(const Duration(seconds: 25));
      response = await http.Response.fromStream(streamed);
    } on TimeoutException {
      throw ApiException(0, 'TIMEOUT', 'Le serveur met trop de temps à répondre.');
    } catch (_) {
      throw ApiException(0, 'NETWORK_ERROR', 'Serveur injoignable. Vérifiez votre connexion.');
    }

    if (response.statusCode == 401 && auth && retry && refreshToken != null && refreshToken!.isNotEmpty && !path.startsWith('/auth/')) {
      final bool refreshed = await _refresh();
      if (refreshed) {
        return _request(method, path, body: body, query: query, headers: headers, auth: auth, retry: false);
      }
    }

    dynamic decoded;
    final String text = utf8.decode(response.bodyBytes);
    if (text.isNotEmpty) {
      try {
        decoded = jsonDecode(text);
      } catch (_) {
        decoded = text;
      }
    }

    if (response.statusCode >= 400) {
      if (decoded is Map) {
        final List<dynamic> details = decoded['details'] is List ? decoded['details'] as List : const [];
        throw ApiException(
          response.statusCode,
          decoded['code']?.toString() ?? 'ERROR',
          decoded['message']?.toString() ?? 'Une erreur est survenue.',
          details,
        );
      }
      throw ApiException(response.statusCode, 'ERROR', 'Une erreur est survenue (${response.statusCode}).');
    }
    return decoded;
  }

  Future<bool> _refresh() async {
    try {
      final http.Response response = await _client
          .post(
            Uri.parse('$baseUrl/auth/refresh'),
            headers: {'Content-Type': 'application/json; charset=utf-8'},
            body: jsonEncode({'refreshToken': refreshToken}),
          )
          .timeout(const Duration(seconds: 15));
      if (response.statusCode != 200) return false;
      final dynamic data = jsonDecode(utf8.decode(response.bodyBytes));
      if (data is! Map || data['accessToken'] == null) return false;
      accessToken = data['accessToken'].toString();
      refreshToken = data['refreshToken']?.toString();
      if (refreshToken != null && onTokensRefreshed != null) {
        await onTokensRefreshed!(accessToken!, refreshToken!);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  Map<String, dynamic> _map(dynamic value) => Map<String, dynamic>.from(value as Map);

  // ---------------------------------------------------------------- Authentification

  Future<Map<String, dynamic>> login(String phone, String password) async {
    return _map(await _request('POST', '/auth/login', body: {'phone': phone, 'password': password}, auth: false));
  }

  /// Inscription publique : cree uniquement un compte client, avec son engin
  /// principal facultatif. Les comptes agents sont crees par l'administration.
  Future<Map<String, dynamic>> register(
    String phone,
    String fullName,
    String password, {
    String? vehicleType,
    String? vehicleLabel,
  }) async {
    final Map<String, dynamic> body = {
      'phone': phone,
      'fullName': fullName,
      'password': password,
      'role': 'CLIENT',
    };
    if (vehicleType != null && vehicleType.isNotEmpty) body['vehicleType'] = vehicleType;
    if (vehicleLabel != null && vehicleLabel.trim().isNotEmpty) body['vehicleLabel'] = vehicleLabel.trim();
    return _map(await _request('POST', '/auth/register', body: body, auth: false));
  }

  Future<Map<String, dynamic>> requestOtp(String phone) async {
    return _map(await _request('POST', '/auth/otp/request', body: {'phone': phone}, auth: false));
  }

  Future<Map<String, dynamic>> verifyOtp(String phone, String code) async {
    return _map(await _request('POST', '/auth/otp/verify', body: {'phone': phone, 'code': code}, auth: false));
  }

  Future<Map<String, dynamic>> me() async => _map(await _request('GET', '/me'));

  Future<Map<String, dynamic>> updateMe({String? fullName, String? email, String? vehicleType, String? vehicleLabel, bool clearVehicle = false}) async {
    final Map<String, dynamic> body = {};
    if (fullName != null) body['fullName'] = fullName;
    if (email != null) body['email'] = email;
    if (clearVehicle) {
      body['vehicleType'] = null;
      body['vehicleLabel'] = null;
    } else {
      if (vehicleType != null) body['vehicleType'] = vehicleType;
      if (vehicleLabel != null) body['vehicleLabel'] = vehicleLabel;
    }
    return _map(await _request('PATCH', '/me', body: body));
  }

  // ---------------------------------------------------------------- Stations

  Future<List<Station>> stations({double? lat, double? lng, double? radiusKm, String? q, String? city, String? productId, int limit = 100}) async {
    final dynamic data = await _request('GET', '/stations', query: {
      'lat': lat?.toString(),
      'lng': lng?.toString(),
      'radius': radiusKm?.toString(),
      'q': q,
      'city': city,
      'productId': productId,
      'limit': '$limit',
    });
    final List<dynamic> items = (data is Map ? data['data'] : data) as List? ?? const [];
    return items.whereType<Map>().map((item) => Station.fromJson(Map<String, dynamic>.from(item))).toList();
  }

  Future<Station> station(String stationId) async {
    return Station.fromJson(_map(await _request('GET', '/stations/$stationId')));
  }

  Future<List<StationProduct>> stationProducts(String stationId) async {
    final dynamic data = await _request('GET', '/stations/$stationId/products');
    final List<dynamic> items = (data is Map ? data['data'] : data) as List? ?? const [];
    return items.whereType<Map>().map((item) => StationProduct.fromJson(Map<String, dynamic>.from(item))).toList();
  }

  Future<StationProduct> updateStationProduct(
    String stationId,
    String productId, {
    required bool available,
    int? price,
    double? availableLiters,
  }) async {
    final Map<String, dynamic> body = {'available': available};
    if (price != null) body['price'] = price;
    if (availableLiters != null) body['availableLiters'] = availableLiters;
    final dynamic data = await _request('PUT', '/stations/$stationId/products/$productId', body: body);
    return StationProduct.fromJson(_map(data));
  }

  // ---------------------------------------------------------------- Reservations

  Future<Reservation> createReservation({
    required String stationId,
    required String productId,
    required double quantityLiters,
    required DateTime pickupAt,
    String? vehicleType,
    String? vehicleLabel,
    String? idempotencyKey,
  }) async {
    final Map<String, dynamic> body = {
      'stationId': stationId,
      'productId': productId,
      'quantityLiters': quantityLiters,
      'pickupAt': pickupAt.toUtc().toIso8601String(),
    };
    if (vehicleType != null && vehicleType.isNotEmpty) body['vehicleType'] = vehicleType;
    if (vehicleLabel != null && vehicleLabel.trim().isNotEmpty) body['vehicleLabel'] = vehicleLabel.trim();
    final dynamic data = await _request(
      'POST',
      '/reservations',
      body: body,
      headers: {if (idempotencyKey != null) 'Idempotency-Key': idempotencyKey},
    );
    final Reservation reservation = Reservation.fromJson(_map(data));
    onReservationChanged?.call();
    return reservation;
  }

  Future<Paged<Reservation>> reservations({String? status, int limit = 50}) async {
    final dynamic data = await _request('GET', '/reservations', query: {'status': status, 'limit': '$limit'});
    final Map<String, dynamic> map = _map(data);
    final List<Reservation> items = (map['data'] as List? ?? const [])
        .whereType<Map>()
        .map((item) => Reservation.fromJson(Map<String, dynamic>.from(item)))
        .toList();
    return Paged<Reservation>(data: items, total: parseInt(map['meta']?['total'], items.length));
  }

  Future<Reservation> reservation(String reservationId) async {
    return Reservation.fromJson(_map(await _request('GET', '/reservations/$reservationId')));
  }

  Future<Reservation> cancelReservation(String reservationId, {String? reason}) async {
    final dynamic data = await _request('POST', '/reservations/$reservationId/cancel', body: {'reason': reason ?? ''});
    final Reservation reservation = Reservation.fromJson(_map(data));
    onReservationChanged?.call();
    return reservation;
  }

  Future<Reservation> validateReservation(String reservationId, String qrToken) async {
    final dynamic data = await _request('POST', '/reservations/$reservationId/validate', body: {'qrToken': qrToken});
    final Reservation reservation = Reservation.fromJson(_map(data));
    onReservationChanged?.call();
    return reservation;
  }

  Future<QrData> reservationQr(String reservationId) async {
    final dynamic data = _map(await _request('GET', '/reservations/$reservationId/qr'));
    return QrData.fromJson(Map<String, dynamic>.from(data));
  }

  // ---------------------------------------------------------------- Paiements

  Future<Map<String, dynamic>> createPayment({
    required String reservationId,
    required String phoneNumber,
    required String provider,
    String? idempotencyKey,
  }) async {
    final dynamic data = await _request(
      'POST',
      '/payments',
      body: {'reservationId': reservationId, 'phoneNumber': phoneNumber, 'provider': provider},
      headers: {if (idempotencyKey != null) 'Idempotency-Key': idempotencyKey},
    );
    onReservationChanged?.call();
    return _map(data);
  }

  // ---------------------------------------------------------------- Portefeuille

  Future<WalletInfo> wallet() async => WalletInfo.fromJson(_map(await _request('GET', '/wallet')));

  Future<Paged<WalletTransaction>> walletTransactions({int limit = 50}) async {
    final dynamic data = await _request('GET', '/wallet/transactions', query: {'limit': '$limit'});
    final Map<String, dynamic> map = _map(data);
    final List<WalletTransaction> items = (map['data'] as List? ?? const [])
        .whereType<Map>()
        .map((item) => WalletTransaction.fromJson(Map<String, dynamic>.from(item)))
        .toList();
    return Paged<WalletTransaction>(data: items, total: parseInt(map['meta']?['total'], items.length));
  }

  Future<RefundRequest> requestRefund({required int amount, required String phoneNumber}) async {
    final dynamic data = await _request('POST', '/wallet/refund-requests', body: {'amount': amount, 'phoneNumber': phoneNumber});
    return RefundRequest.fromJson(_map(data));
  }

  // ---------------------------------------------------------------- Favoris, signalements, appareils

  Future<List<Station>> favorites() async {
    final dynamic data = await _request('GET', '/favorites');
    final List<dynamic> items = (data is Map ? data['data'] : data) as List? ?? const [];
    return items.whereType<Map>().map((item) => Station.fromJson(Map<String, dynamic>.from(item))).toList();
  }

  Future<void> addFavorite(String stationId) async {
    await _request('POST', '/favorites', body: {'stationId': stationId});
  }

  Future<void> removeFavorite(String stationId) async {
    await _request('DELETE', '/favorites/$stationId');
  }

  Future<void> reportStation({required String stationId, required String type, required String message}) async {
    await _request('POST', '/reports', body: {'stationId': stationId, 'type': type, 'message': message});
  }
}

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api/api_client.dart';
import '../models.dart';

class AppState extends ChangeNotifier {
  AppState(this.api) {
    api.onReservationChanged = _bumpReservations;
  }

  final ApiClient api;

  User? user;
  bool initializing = true;
  int reservationsRevision = 0;
  final Set<String> favoriteIds = <String>{};

  void _bumpReservations() {
    reservationsRevision++;
    notifyListeners();
  }

  static const String _kAccess = 'access_token';
  static const String _kRefresh = 'refresh_token';

  bool get isAuthenticated => user != null;

  Future<void> init() async {
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    api.accessToken = prefs.getString(_kAccess);
    api.refreshToken = prefs.getString(_kRefresh);
    api.onTokensRefreshed = (String access, String refresh) async {
      await prefs.setString(_kAccess, access);
      await prefs.setString(_kRefresh, refresh);
    };

    if (api.accessToken != null && api.accessToken!.isNotEmpty) {
      try {
        user = User.fromJson(await api.me());
        await loadFavorites();
      } catch (_) {
        await _clearSession();
      }
    }
    initializing = false;
    notifyListeners();
  }

  Future<void> _applySession(Map<String, dynamic> data) async {
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    user = User.fromJson(Map<String, dynamic>.from(data['user'] as Map));
    final Map<String, dynamic> tokens = Map<String, dynamic>.from(data['tokens'] as Map);
    api.accessToken = tokens['accessToken']?.toString();
    api.refreshToken = tokens['refreshToken']?.toString();
    if (api.accessToken != null) await prefs.setString(_kAccess, api.accessToken!);
    if (api.refreshToken != null) await prefs.setString(_kRefresh, api.refreshToken!);
    favoriteIds.clear();
    if (user!.role == 'CLIENT') {
      await loadFavorites();
    }
    notifyListeners();
  }

  Future<void> _clearSession() async {
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kAccess);
    await prefs.remove(_kRefresh);
    api.accessToken = null;
    api.refreshToken = null;
    user = null;
    favoriteIds.clear();
  }

  Future<void> login(String phone, String password) async {
    await _applySession(await api.login(phone, password));
  }

  Future<void> register(String phone, String fullName, String password, {String? vehicleType, String? vehicleLabel}) async {
    await _applySession(await api.register(phone, fullName, password, vehicleType: vehicleType, vehicleLabel: vehicleLabel));
  }

  /// Demande un code OTP ; renvoie le code de demonstration s'il est fourni.
  Future<String?> requestOtp(String phone) async {
    final Map<String, dynamic> data = await api.requestOtp(phone);
    return data['devCode']?.toString();
  }

  Future<void> verifyOtp(String phone, String code) async {
    await _applySession(await api.verifyOtp(phone, code));
  }

  Future<void> reloadMe() async {
    user = User.fromJson(await api.me());
    notifyListeners();
  }

  Future<void> updateProfile({String? fullName, String? email, String? vehicleType, String? vehicleLabel, bool clearVehicle = false}) async {
    final Map<String, dynamic> data = await api.updateMe(
      fullName: fullName,
      email: email,
      vehicleType: vehicleType,
      vehicleLabel: vehicleLabel,
      clearVehicle: clearVehicle,
    );
    user = User.fromJson(data);
    notifyListeners();
  }

  Future<void> loadFavorites() async {
    if (user?.role != 'CLIENT') return;
    try {
      final List<Station> stations = await api.favorites();
      favoriteIds
        ..clear()
        ..addAll(stations.map((s) => s.id));
      notifyListeners();
    } catch (_) {
      // Les favoris ne doivent jamais bloquer la connexion.
    }
  }

  Future<bool> toggleFavorite(String stationId) async {
    final bool isFavorite = favoriteIds.contains(stationId);
    if (isFavorite) {
      await api.removeFavorite(stationId);
      favoriteIds.remove(stationId);
    } else {
      await api.addFavorite(stationId);
      favoriteIds.add(stationId);
    }
    notifyListeners();
    return !isFavorite;
  }

  Future<void> logout() async {
    await _clearSession();
    notifyListeners();
  }
}

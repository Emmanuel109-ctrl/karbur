import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';
import 'station_screen.dart';

// Point de vue initial au Bénin, uniquement avant l'arrivée des stations.
// La carte s'appuie toujours sur la position réelle de l'utilisateur, jamais sur un repli lointain.
const LatLng _beninViewCenter = LatLng(6.3654, 2.4183);
const double _defaultRadiusKm = 60;
const List<double> _radiusChoices = [10, 30, 60, 100];

class MapScreen extends StatefulWidget {
  const MapScreen({super.key});

  @override
  State<MapScreen> createState() => _MapScreenState();
}

class _MapScreenState extends State<MapScreen> {
  final MapController _mapController = MapController();
  final TextEditingController _search = TextEditingController();
  Timer? _searchDebounce;
  int _loadToken = 0;

  List<Station> _stations = [];
  LatLng? _userPosition;
  bool _loading = true;
  bool _searchPending = false;
  bool _mapReady = false;
  bool _fallbackAll = false;
  String? _error;
  String _query = '';
  double _radiusKm = _defaultRadiusKm;
  String _productFilter = 'ALL';
  bool _onlyAvailable = false;
  Station? _selected;

  LatLng get _zoneCenter => _userPosition ?? _beninViewCenter;

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _search.dispose();
    _mapController.dispose();
    super.dispose();
  }

  Future<LatLng?> _tryLocate() async {
    try {
      final bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) return null;
      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission != LocationPermission.whileInUse && permission != LocationPermission.always) {
        return null;
      }
      Position? position;
      try {
        position = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 15)),
        );
      } catch (_) {
        // Le navigateur peut tarder : on tente la dernière position connue.
        position = await Geolocator.getLastKnownPosition();
      }
      if (position == null) return null;
      if (!position.latitude.isFinite || !position.longitude.isFinite) return null;
      return LatLng(position.latitude, position.longitude);
    } catch (_) {
      return null;
    }
  }

  double _zoomForRadius(double radiusKm) {
    if (radiusKm <= 0) return 11.0;
    if (radiusKm <= 15) return 12.8;
    if (radiusKm <= 35) return 12.0;
    if (radiusKm <= 65) return 11.4;
    return 10.6;
  }

  Future<void> _bootstrap() async {
    final LatLng? position = await _tryLocate();
    if (!mounted) return;
    setState(() {
      _userPosition = position;
      // Sans position partagée, on affiche toutes les stations au lieu d'un repli arbitraire.
      _radiusKm = position == null ? 0 : _defaultRadiusKm;
    });
    if (_mapReady) _moveToZone();
    await _loadStations();
  }

  void _moveToZone() {
    if (!_mapReady) return;
    _mapController.move(_zoneCenter, _zoomForRadius(_radiusKm));
  }

  void _moveToStations(List<Station> stations) {
    if (!_mapReady || stations.isEmpty) return;
    if (stations.length == 1) {
      _mapController.move(LatLng(stations.first.latitude, stations.first.longitude), 13.2);
      return;
    }
    double lat = 0;
    double lng = 0;
    for (final Station station in stations) {
      lat += station.latitude;
      lng += station.longitude;
    }
    _mapController.move(LatLng(lat / stations.length, lng / stations.length), 11.6);
  }

  /// Charge les stations de la zone. Une recherche par nom ignore la zone et
  /// interroge toutes les stations. Sans position partagée, toutes les stations
  /// sont affichées. Si la zone autour de la position ne contient aucune station,
  /// toutes les stations sont affichées avec leur distance pour ne jamais bloquer.
  Future<void> _loadStations({bool focusResults = false, bool fitAll = false}) async {
    final int token = ++_loadToken;
    final String query = _query.trim();
    final LatLng zone = _zoneCenter;
    final double radius = _userPosition == null ? 0 : _radiusKm;
    if (mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final ApiClient api = context.read<AppState>().api;
      List<Station> stations;
      bool fallback = false;
      if (query.isNotEmpty) {
        stations = await api.stations(lat: zone.latitude, lng: zone.longitude, radiusKm: 0, q: query, limit: 100);
      } else if (radius <= 0) {
        stations = await api.stations(lat: zone.latitude, lng: zone.longitude, radiusKm: 0, limit: 100);
      } else {
        stations = await api.stations(lat: zone.latitude, lng: zone.longitude, radiusKm: radius, limit: 100);
        if (stations.isEmpty) {
          final List<Station> all = await api.stations(lat: zone.latitude, lng: zone.longitude, radiusKm: 0, limit: 100);
          if (all.isNotEmpty) {
            stations = all;
            fallback = true;
          }
        }
      }
      if (!mounted || token != _loadToken) return;
      setState(() {
        _stations = stations;
        _fallbackAll = fallback;
        _loading = false;
        _searchPending = false;
      });
      final bool fitToStations = (focusResults && query.isNotEmpty) || fallback || fitAll || _userPosition == null;
      if (fitToStations && stations.isNotEmpty) {
        _moveToStations(stations);
      }
    } catch (error) {
      if (!mounted || token != _loadToken) return;
      setState(() {
        _loading = false;
        _searchPending = false;
        _error = error is ApiException ? error.displayMessage : 'Chargement des stations impossible.';
      });
    }
  }

  void _onQueryChanged(String value) {
    _searchDebounce?.cancel();
    setState(() {
      _query = value;
      _searchPending = value.trim().isNotEmpty;
    });
    if (value.trim().isEmpty) {
      _loadStations();
    } else {
      _searchDebounce = Timer(const Duration(milliseconds: 350), () => _loadStations(focusResults: true));
    }
  }

  void _clearSearch() {
    _searchDebounce?.cancel();
    _search.clear();
    setState(() {
      _query = '';
      _searchPending = false;
    });
    if (_userPosition != null && _radiusKm > 0) _moveToZone();
    _loadStations(fitAll: _userPosition == null || _radiusKm <= 0);
  }

  Future<void> _recenter() async {
    final LatLng? position = await _tryLocate();
    if (!mounted) return;
    if (position == null) {
      showMessage(context, 'Position indisponible. Vérifiez l’autorisation de localisation, puis réessayez.');
      if (_userPosition == null) {
        _searchDebounce?.cancel();
        _search.clear();
        setState(() {
          _query = '';
          _radiusKm = 0;
          _fallbackAll = false;
          _searchPending = false;
        });
        await _loadStations(fitAll: true);
      }
      return;
    }
    _searchDebounce?.cancel();
    _search.clear();
    setState(() {
      _userPosition = position;
      _radiusKm = _radiusKm > 0 ? _radiusKm : _defaultRadiusKm;
      _query = '';
      _searchPending = false;
      _fallbackAll = false;
    });
    _moveToZone();
    await _loadStations();
  }

  Future<void> _applyZone(double radiusKm) async {
    _searchDebounce?.cancel();
    _search.clear();
    if (radiusKm > 0 && _userPosition == null) {
      final LatLng? position = await _tryLocate();
      if (!mounted) return;
      if (position != null) {
        setState(() {
          _userPosition = position;
          _query = '';
          _radiusKm = radiusKm;
          _fallbackAll = false;
          _searchPending = false;
        });
        _moveToZone();
        await _loadStations();
        return;
      }
      showMessage(context, 'Position indisponible : toutes les stations sont affichées.');
      setState(() {
        _query = '';
        _radiusKm = 0;
        _fallbackAll = false;
        _searchPending = false;
      });
      await _loadStations(fitAll: true);
      return;
    }
    setState(() {
      _query = '';
      _radiusKm = radiusKm;
      _fallbackAll = false;
      _searchPending = false;
    });
    _moveToZone();
    await _loadStations(fitAll: radiusKm <= 0);
  }

  Future<void> _openZoneSheet() async {
    double selected = _userPosition == null || _radiusKm <= 0 ? 0 : _radiusKm;
    final double? chosen = await showModalBottomSheet<double>(
      context: context,
      isScrollControlled: true,
      builder: (BuildContext sheetContext) {
        return StatefulBuilder(
          builder: (BuildContext context, StateSetter setSheetState) {
            return Padding(
              padding: EdgeInsets.fromLTRB(20, 4, 20, 20 + MediaQuery.of(context).padding.bottom),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Zone de recherche', style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 6),
                  Text(
                    _userPosition == null
                        ? 'Votre position n’est pas encore partagée : toutes les stations sont affichées. Choisissez une distance pour rechercher autour de vous.'
                        : 'Choisissez la distance autour de votre position dans laquelle chercher les stations.',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final double km in _radiusChoices)
                        AppChoiceChip(
                          label: '${km.round()} km',
                          selected: selected == km,
                          onTap: () {
                            selected = km;
                            setSheetState(() {});
                          },
                        ),
                      AppChoiceChip(
                        label: 'Toutes les stations',
                        selected: selected == 0,
                        onTap: () {
                          selected = 0;
                          setSheetState(() {});
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  AppButton(
                    label: 'Afficher les stations',
                    onPressed: () => Navigator.of(sheetContext).pop(selected),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
    if (chosen != null && mounted) _applyZone(chosen);
  }

  List<Station> get _filtered {
    final String q = _query.trim().toLowerCase();
    final List<Station> result = _stations.where((Station station) {
      final bool matchesQuery = q.isEmpty ||
          station.name.toLowerCase().contains(q) ||
          station.city.toLowerCase().contains(q) ||
          (station.district ?? '').toLowerCase().contains(q) ||
          (station.brand ?? '').toLowerCase().contains(q) ||
          station.address.toLowerCase().contains(q);
      if (!matchesQuery) return false;

      if (_productFilter == 'ALL') {
        return !_onlyAvailable || station.hasAvailableProduct;
      }
      final Iterable<StationProduct> matching = station.products.where((p) => p.code == _productFilter);
      if (matching.isEmpty) return false;
      return !_onlyAvailable || matching.any((p) => p.canReserve);
    }).toList();
    return result;
  }

  List<StationProduct> get _productChoices {
    final Map<String, StationProduct> seen = {};
    for (final Station station in _stations) {
      for (final StationProduct product in station.products) {
        seen.putIfAbsent(product.code, () => product);
      }
    }
    return seen.values.toList()..sort((a, b) => a.name.compareTo(b.name));
  }

  int get _activeFilters => (_productFilter != 'ALL' ? 1 : 0) + (_onlyAvailable ? 1 : 0);

  String get _sheetTitle {
    if (_query.trim().isNotEmpty) return 'Résultats de la recherche';
    if (_userPosition == null || _fallbackAll || _radiusKm <= 0) return 'Toutes les stations';
    return 'Stations autour de vous';
  }

  String get _zoneBadge {
    if (_query.trim().isNotEmpty) return 'Recherche';
    if (_userPosition == null || _fallbackAll || _radiusKm <= 0) return 'Toutes';
    return '${_radiusKm.round()} km';
  }

  String get _zonePillLabel {
    if (_query.trim().isNotEmpty || _userPosition == null || _fallbackAll || _radiusKm <= 0) {
      return 'Zone : toutes les stations';
    }
    return 'Zone : ${_radiusKm.round()} km autour de vous';
  }

  String _summary(int count) {
    final String suffix = count > 1 ? 's' : '';
    if (_loading && _stations.isEmpty) return 'Chargement…';
    if (_query.trim().isNotEmpty) return '$count station$suffix trouvée$suffix pour « ${_query.trim()} »';
    if (_fallbackAll) return 'Aucune station à moins de ${_radiusKm.round()} km — toutes les stations sont affichées';
    if (_userPosition == null) return '$count station$suffix — toutes les stations (position non partagée)';
    if (_radiusKm <= 0) return '$count station$suffix — toutes les stations';
    return '$count station$suffix dans un rayon de ${_radiusKm.round()} km autour de vous';
  }

  Future<void> _openStation(Station station) async {
    setState(() => _selected = station);
    await Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => StationScreen(stationId: station.id, initialStation: station),
    ));
    if (mounted) {
      setState(() => _selected = null);
      _loadStations();
    }
  }

  Future<void> _openFilters() async {
    final List<StationProduct> choices = _productChoices;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (BuildContext sheetContext) {
        return StatefulBuilder(
          builder: (BuildContext context, StateSetter setSheetState) {
            return Padding(
              padding: EdgeInsets.fromLTRB(20, 4, 20, 20 + MediaQuery.of(context).padding.bottom),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Filtrer les stations', style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 16),
                  Text('PRODUIT', style: Theme.of(context).textTheme.labelSmall),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      AppChoiceChip(
                        label: 'Tous les produits',
                        selected: _productFilter == 'ALL',
                        onTap: () {
                          setState(() => _productFilter = 'ALL');
                          setSheetState(() {});
                        },
                      ),
                      for (final StationProduct product in choices)
                        AppChoiceChip(
                          label: product.name,
                          selected: _productFilter == product.code,
                          onTap: () {
                            setState(() => _productFilter = product.code);
                            setSheetState(() {});
                          },
                        ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    activeThumbColor: Colors.white,
                    activeTrackColor: AppColors.black,
                    title: const Text('Stations avec du carburant disponible', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                    value: _onlyAvailable,
                    onChanged: (bool value) {
                      setState(() => _onlyAvailable = value);
                      setSheetState(() {});
                    },
                  ),
                  const SizedBox(height: 10),
                  AppButton(label: 'Voir ${_filtered.length} station${_filtered.length > 1 ? 's' : ''}', onPressed: () => Navigator.of(sheetContext).pop()),
                ],
              ),
            );
          },
        );
      },
    );
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final List<Station> stations = _filtered;
    final bool searching = _query.trim().isNotEmpty;
    final bool showCircle = !searching && !_fallbackAll && _radiusKm > 0 && _userPosition != null;

    return Scaffold(
      body: Stack(
        children: [
          Positioned.fill(
            child: FlutterMap(
              mapController: _mapController,
              options: MapOptions(
                initialCenter: _zoneCenter,
                initialZoom: _zoomForRadius(_radiusKm),
                minZoom: 5,
                maxZoom: 18,
                onMapReady: () {
                  _mapReady = true;
                  if (_userPosition != null) {
                    _moveToZone();
                  } else if (_stations.isNotEmpty) {
                    _moveToStations(_stations);
                  }
                },
                onTap: (_, __) => setState(() => _selected = null),
                interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
              ),
              children: [
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'bj.stations.stations_carburant',
                ),
                if (showCircle)
                  CircleLayer(
                    circles: [
                      CircleMarker(
                        point: _zoneCenter,
                        radius: _radiusKm * 1000,
                        useRadiusInMeter: true,
                        color: const Color(0x145F8A76),
                        borderColor: const Color(0x995F8A76),
                        borderStrokeWidth: 1.6,
                      ),
                    ],
                  ),
                if (_userPosition != null)
                  MarkerLayer(markers: [
                    Marker(
                      point: _userPosition!,
                      width: 58,
                      height: 58,
                      child: const _UserLocationMarker(),
                    ),
                  ]),
                MarkerLayer(
                  markers: [
                    for (final Station station in stations)
                      Marker(
                        point: LatLng(station.latitude, station.longitude),
                        width: 46,
                        height: 56,
                        alignment: Alignment.topCenter,
                        child: _StationPin(
                          available: station.hasAvailableProduct,
                          selected: _selected?.id == station.id,
                          onTap: () => _openStation(station),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          // Barre de recherche flottante, zone et recentrage
          Positioned(
            top: MediaQuery.of(context).padding.top + 10,
            left: 14,
            right: 14,
            child: Column(
              children: [
                Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppColors.softBorder),
                    boxShadow: const [BoxShadow(color: Color(0x14243A32), blurRadius: 18, offset: Offset(0, 6))],
                  ),
                  child: Row(
                    children: [
                      const SizedBox(width: 12),
                      const Icon(Icons.search_rounded, size: 21, color: AppColors.sage),
                      Expanded(
                        child: TextField(
                          key: const Key('map-search'),
                          controller: _search,
                          onChanged: _onQueryChanged,
                          onSubmitted: (_) {
                            _searchDebounce?.cancel();
                            _loadStations(focusResults: true);
                          },
                          textInputAction: TextInputAction.search,
                          decoration: const InputDecoration(
                            hintText: 'Rechercher une station par son nom…',
                            filled: false,
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            contentPadding: EdgeInsets.symmetric(horizontal: 10, vertical: 14),
                          ),
                        ),
                      ),
                      if (_loading || _searchPending)
                        const Padding(
                          padding: EdgeInsets.only(right: 4),
                          child: SizedBox(width: 15, height: 15, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.sage)),
                        ),
                      if (_query.isNotEmpty)
                        IconButton(
                          tooltip: 'Effacer',
                          icon: const Icon(Icons.close_rounded, size: 19, color: AppColors.grey),
                          onPressed: _clearSearch,
                        ),
                      Padding(
                        padding: const EdgeInsets.only(right: 6),
                        child: Material(
                          color: _activeFilters > 0 ? AppColors.primary : AppColors.sageSoft,
                          borderRadius: BorderRadius.circular(11),
                          child: InkWell(
                            borderRadius: BorderRadius.circular(11),
                            onTap: _openFilters,
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
                              child: Row(
                                children: [
                                  Icon(Icons.tune_rounded, size: 18, color: _activeFilters > 0 ? Colors.white : AppColors.primary),
                                  if (_activeFilters > 0) ...[
                                    const SizedBox(width: 4),
                                    Text('$_activeFilters', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 12.5)),
                                  ],
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: Material(
                          color: Colors.white,
                          elevation: 2,
                          shadowColor: const Color(0x1F243A32),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(20),
                            side: const BorderSide(color: AppColors.softBorder),
                          ),
                          child: InkWell(
                            customBorder: const StadiumBorder(),
                            onTap: _openZoneSheet,
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Container(
                                    width: 8,
                                    height: 8,
                                    decoration: BoxDecoration(
                                      color: _userPosition != null && !_fallbackAll && _radiusKm > 0 ? AppColors.sage : AppColors.sand,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                  const SizedBox(width: 7),
                                  const Icon(Icons.radar_rounded, size: 16, color: AppColors.primary),
                                  const SizedBox(width: 5),
                                  Flexible(
                                    child: Text(
                                      _zonePillLabel,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppColors.ink),
                                    ),
                                  ),
                                  const SizedBox(width: 2),
                                  const Icon(Icons.expand_more_rounded, size: 17, color: AppColors.grey),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Material(
                      color: Colors.white,
                      shape: const CircleBorder(side: BorderSide(color: AppColors.softBorder)),
                      elevation: 2,
                      shadowColor: const Color(0x1F243A32),
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: _recenter,
                        child: const Padding(padding: EdgeInsets.all(10), child: Icon(Icons.my_location_rounded, size: 19, color: AppColors.primary)),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          // Feuille inférieure : liste des stations
          DraggableScrollableSheet(
            initialChildSize: 0.42,
            minChildSize: 0.2,
            maxChildSize: 0.86,
            snap: true,
            snapSizes: const [0.42, 0.86],
            builder: (BuildContext context, ScrollController scrollController) {
              return Container(
                clipBehavior: Clip.antiAlias,
                decoration: const BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
                  boxShadow: [BoxShadow(color: Color(0x241B3329), blurRadius: 26, offset: Offset(0, -8))],
                ),
                child: Column(
                  children: [
                    Container(
                      decoration: const BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [Color(0xFFEAF4EE), Color(0xFFF9FCFA), Color(0xFFFDF5E8)],
                        ),
                      ),
                      child: Stack(
                        children: [
                          Positioned(
                            right: -30,
                            top: -46,
                            child: Container(width: 132, height: 132, decoration: BoxDecoration(color: AppColors.sage.withValues(alpha: 0.15), shape: BoxShape.circle)),
                          ),
                          Positioned(
                            right: 54,
                            bottom: -44,
                            child: Container(width: 88, height: 88, decoration: BoxDecoration(color: AppColors.sand.withValues(alpha: 0.20), shape: BoxShape.circle)),
                          ),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(20, 8, 16, 15),
                            child: Column(
                              children: [
                                Container(width: 42, height: 4, decoration: BoxDecoration(color: AppColors.sageLine, borderRadius: BorderRadius.circular(4))),
                                const SizedBox(height: 12),
                                Row(
                                  children: [
                                    Container(
                                      width: 46,
                                      height: 46,
                                      decoration: BoxDecoration(
                                        gradient: const LinearGradient(
                                          begin: Alignment.topLeft,
                                          end: Alignment.bottomRight,
                                          colors: [Color(0xFF6F9B86), Color(0xFF284F41)],
                                        ),
                                        borderRadius: BorderRadius.circular(15),
                                        boxShadow: [BoxShadow(color: AppColors.primary.withValues(alpha: 0.26), blurRadius: 13, offset: const Offset(0, 6))],
                                      ),
                                      child: const Icon(Icons.local_gas_station_rounded, size: 23, color: Colors.white),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          const Text(
                                            'ESPACE CLIENT · KARBUR',
                                            style: TextStyle(color: AppColors.sage, fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 1.0),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            _sheetTitle,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(color: AppColors.black, fontSize: 21, fontWeight: FontWeight.w800, letterSpacing: -0.5),
                                          ),
                                          const SizedBox(height: 3),
                                          Text(
                                            _loading && _stations.isEmpty ? 'Chargement…' : _summary(stations.length),
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(color: AppColors.grey, fontSize: 12.2, fontWeight: FontWeight.w600, height: 1.35),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    if (!_loading || _stations.isNotEmpty)
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                                        decoration: BoxDecoration(
                                          color: AppColors.sandSoft,
                                          borderRadius: BorderRadius.circular(11),
                                          border: Border.all(color: AppColors.sandLine),
                                        ),
                                        child: Text(_zoneBadge, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Color(0xFF8A6535))),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: _buildSheetBody(stations, scrollController),
                    ),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildSheetBody(List<Station> stations, ScrollController scrollController) {
    if ((_loading || _searchPending) && stations.isEmpty) {
      return LoadingView(label: _query.trim().isNotEmpty ? 'Recherche des stations…' : 'Recherche des stations autour de vous');
    }
    if (_error != null && _stations.isEmpty) {
      return ErrorView(message: _error!, onRetry: _loadStations);
    }
    if (stations.isEmpty) {
      final bool searching = _query.trim().isNotEmpty;
      final bool filtered = _activeFilters > 0;
      return ListView(
        controller: scrollController,
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
        children: [
          EmptyView(
            icon: Icons.local_gas_station_outlined,
            title: 'Aucune station trouvée',
            subtitle: searching
                ? 'Aucune station ne correspond à « ${_query.trim()} ». Essayez un autre nom ou effacez la recherche.'
                : filtered
                    ? 'Modifiez vos filtres pour élargir les résultats.'
                    : 'Aucune station disponible pour le moment.',
          ),
          if (searching)
            Center(
              child: SizedBox(
                width: 200,
                child: AppButton(label: 'Effacer la recherche', outlined: true, height: 44, compact: true, onPressed: _clearSearch),
              ),
            ),
          if (filtered && !searching)
            Center(
              child: TextButton(
                onPressed: () => setState(() {
                  _productFilter = 'ALL';
                  _onlyAvailable = false;
                }),
                child: const Text('Effacer les filtres'),
              ),
            ),
        ],
      );
    }
    return RefreshIndicator(
      color: AppColors.primary,
      onRefresh: _loadStations,
      // Liste construite en entier (le nombre de stations reste raisonnable) :
      // chaque station est ainsi presente pour l'accessibilite et la lecture d'ecran.
      child: ListView(
        controller: scrollController,
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 104),
        children: [
          for (int index = 0; index < stations.length; index++) ...[
            _StationListCard(
              station: stations[index],
              selected: _selected?.id == stations[index].id,
              showDistance: _userPosition != null,
              onTap: () => _openStation(stations[index]),
            ),
            if (index < stations.length - 1) const SizedBox(height: 10),
          ],
        ],
      ),
    );
  }
}

/// Point de position anime : un halo se propage autour du repere de l'utilisateur.
class _UserLocationMarker extends StatefulWidget {
  const _UserLocationMarker();

  @override
  State<_UserLocationMarker> createState() => _UserLocationMarkerState();
}

class _UserLocationMarkerState extends State<_UserLocationMarker> with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(vsync: this, duration: const Duration(milliseconds: 1900))..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (BuildContext context, Widget? child) {
        final double t = _controller.value;
        return Stack(
          alignment: Alignment.center,
          children: [
            Container(
              width: 22 + 34 * t,
              height: 22 + 34 * t,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: AppColors.slate.withValues(alpha: 0.26 * (1 - t)),
                border: Border.all(color: AppColors.slate.withValues(alpha: 0.36 * (1 - t)), width: 1.4),
              ),
            ),
            child!,
          ],
        );
      },
      child: Container(
        width: 22,
        height: 22,
        decoration: BoxDecoration(
          color: AppColors.slate,
          shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 3),
          boxShadow: const [BoxShadow(color: Color(0x33243A32), blurRadius: 8, offset: Offset(0, 2))],
        ),
      ),
    );
  }
}

class _StationPin extends StatelessWidget {
  const _StationPin({required this.available, required this.selected, required this.onTap});
  final bool available;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            curve: Curves.easeOut,
            width: selected ? 44 : 38,
            height: selected ? 44 : 38,
            decoration: BoxDecoration(
              color: available ? AppColors.primary : Colors.white,
              shape: BoxShape.circle,
              border: Border.all(
                color: selected ? AppColors.sand : (available ? Colors.white : AppColors.border),
                width: selected ? 3 : 2.2,
              ),
              boxShadow: [
                BoxShadow(
                  color: available ? AppColors.primary.withValues(alpha: 0.34) : const Color(0x1F243A32),
                  blurRadius: selected ? 12 : 8,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: Icon(
              Icons.local_gas_station_rounded,
              size: selected ? 22 : 19,
              color: available ? Colors.white : AppColors.grey,
            ),
          ),
          Icon(Icons.arrow_drop_down_rounded, size: 22, color: available ? AppColors.primary : AppColors.grey),
        ],
      ),
    );
  }
}

class _StationListCard extends StatelessWidget {
  const _StationListCard({required this.station, required this.selected, required this.showDistance, required this.onTap});
  final Station station;
  final bool selected;
  final bool showDistance;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final List<StationProduct> sorted = [...station.products]..sort((a, b) {
        if (a.canReserve == b.canReserve) return a.name.compareTo(b.name);
        return a.canReserve ? -1 : 1;
      });
    final bool hasFuel = station.hasAvailableProduct;

    return AppCard(
      onTap: onTap,
      borderColor: selected ? AppColors.primary : AppColors.softBorder,
      padding: const EdgeInsets.fromLTRB(14, 13, 10, 13),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              gradient: hasFuel
                  ? const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF2F5D4D), Color(0xFF477864)])
                  : null,
              color: hasFuel ? null : AppColors.muted,
              borderRadius: BorderRadius.circular(14),
              boxShadow: hasFuel ? [BoxShadow(color: AppColors.primary.withValues(alpha: 0.22), blurRadius: 12, offset: const Offset(0, 5))] : null,
            ),
            child: Icon(
              Icons.local_gas_station_rounded,
              size: 23,
              color: hasFuel ? Colors.white : AppColors.grey,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        station.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(fontSize: 15, fontWeight: FontWeight.w800, letterSpacing: -0.1),
                      ),
                    ),
                    if (showDistance && station.distanceKm != null) ...[
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                        decoration: BoxDecoration(
                          color: AppColors.sandSoft,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: AppColors.sandLine),
                        ),
                        child: Text(
                          '${station.distanceKm!.toStringAsFixed(1).replaceAll('.', ',')} km',
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF8A6535)),
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 3),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Padding(
                      padding: EdgeInsets.only(top: 2),
                      child: Icon(Icons.place_outlined, size: 13, color: AppColors.sage),
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(station.fullAddress, maxLines: 1, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.bodySmall),
                    ),
                  ],
                ),
                const SizedBox(height: 9),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final StationProduct product in sorted)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: product.canReserve ? AppColors.sageSoft : AppColors.muted,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: product.canReserve ? AppColors.sageLine : AppColors.softBorder),
                        ),
                        child: Text(
                          product.canReserve
                              ? '${product.name} · ${formatNumber(product.price)} F'
                              : '${product.name} · indisponible',
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: product.canReserve ? FontWeight.w700 : FontWeight.w500,
                            color: product.canReserve ? AppColors.primary : AppColors.grey,
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.only(top: 9, left: 5),
            child: Container(
              width: 28,
              height: 28,
              decoration: const BoxDecoration(color: AppColors.sageSoft, shape: BoxShape.circle),
              child: const Icon(Icons.chevron_right_rounded, size: 19, color: AppColors.primary),
            ),
          ),
        ],
      ),
    );
  }
}

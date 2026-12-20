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

// Centre de Douala, utilise si la position n'est pas disponible.
const LatLng _douala = LatLng(4.0511, 9.7679);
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

  LatLng get _zoneCenter => _userPosition ?? _douala;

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
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) return null;
      final Position position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.medium, timeLimit: Duration(seconds: 8)),
      );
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
    setState(() => _userPosition = position);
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
  /// interroge toutes les stations. Si la zone de l'utilisateur ne contient
  /// aucune station (compte de test hors couverture), toutes les stations sont
  /// affichées pour ne jamais bloquer le client.
  Future<void> _loadStations({bool focusResults = false}) async {
    final int token = ++_loadToken;
    final String query = _query.trim();
    final LatLng zone = _zoneCenter;
    final double radius = _radiusKm;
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
      if (focusResults && query.isNotEmpty && stations.isNotEmpty) {
        _moveToStations(stations);
      } else if (fallback) {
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
    _loadStations();
  }

  Future<void> _recenter() async {
    final LatLng? position = await _tryLocate();
    if (!mounted) return;
    if (position == null) {
      showMessage(context, 'Position indisponible. Vérifiez l’autorisation de localisation.');
      return;
    }
    _searchDebounce?.cancel();
    _search.clear();
    setState(() {
      _userPosition = position;
      _query = '';
      _searchPending = false;
      _fallbackAll = false;
    });
    _moveToZone();
    await _loadStations();
  }

  void _applyZone(double radiusKm) {
    _searchDebounce?.cancel();
    _search.clear();
    setState(() {
      _query = '';
      _radiusKm = radiusKm;
      _fallbackAll = false;
      _searchPending = false;
    });
    _moveToZone();
    _loadStations();
  }

  Future<void> _openZoneSheet() async {
    double selected = _radiusKm;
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
                        ? 'Choisissez la distance autour de Douala dans laquelle chercher les stations.'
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
    if (_fallbackAll || _radiusKm <= 0) return 'Toutes les stations';
    return 'Stations autour de vous';
  }

  String get _zoneBadge {
    if (_query.trim().isNotEmpty) return 'Recherche';
    if (_fallbackAll || _radiusKm <= 0) return 'Toutes';
    return '${_radiusKm.round()} km';
  }

  String get _zonePillLabel {
    if (_query.trim().isNotEmpty || _fallbackAll || _radiusKm <= 0) return 'Zone : toutes les stations';
    return 'Zone : ${_radiusKm.round()} km ${_userPosition == null ? 'autour de Douala' : 'autour de vous'}';
  }

  String _summary(int count) {
    final String suffix = count > 1 ? 's' : '';
    if (_loading && _stations.isEmpty) return 'Chargement…';
    if (_query.trim().isNotEmpty) return '$count station$suffix trouvée$suffix pour « ${_query.trim()} »';
    if (_fallbackAll) return 'Aucune station à moins de ${_radiusKm.round()} km — toutes les stations sont affichées';
    if (_radiusKm <= 0) return '$count station$suffix — toutes les stations';
    if (_userPosition == null) return '$count station$suffix dans un rayon de ${_radiusKm.round()} km autour de Douala';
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
    final bool showCircle = !searching && !_fallbackAll && _radiusKm > 0;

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
                  if (_userPosition != null) _moveToZone();
                },
                onTap: (_, __) => setState(() => _selected = null),
                interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
              ),
              children: [
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'cm.stations.stations_carburant',
                ),
                if (showCircle)
                  CircleLayer(
                    circles: [
                      CircleMarker(
                        point: _zoneCenter,
                        radius: _radiusKm * 1000,
                        useRadiusInMeter: true,
                        color: const Color(0x102E2E2E),
                        borderColor: const Color(0x802E2E2E),
                        borderStrokeWidth: 1.5,
                      ),
                    ],
                  ),
                if (_userPosition != null)
                  MarkerLayer(markers: [
                    Marker(
                      point: _userPosition!,
                      width: 22,
                      height: 22,
                      child: Container(
                        decoration: BoxDecoration(
                          color: AppColors.black,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 3),
                          boxShadow: const [BoxShadow(color: Colors.black38, blurRadius: 6)],
                        ),
                      ),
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
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.softBorder),
                    boxShadow: const [BoxShadow(color: Color(0x14000000), blurRadius: 14, offset: Offset(0, 4))],
                  ),
                  child: Row(
                    children: [
                      const SizedBox(width: 12),
                      const Icon(Icons.search_rounded, size: 21, color: AppColors.grey),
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
                          child: SizedBox(width: 15, height: 15, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.grey)),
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
                          color: _activeFilters > 0 ? AppColors.black : AppColors.white,
                          borderRadius: BorderRadius.circular(10),
                          child: InkWell(
                            borderRadius: BorderRadius.circular(10),
                            onTap: _openFilters,
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
                              child: Row(
                                children: [
                                  Icon(Icons.tune_rounded, size: 18, color: _activeFilters > 0 ? Colors.white : AppColors.black),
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
                          shadowColor: Colors.black26,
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
                                  const Icon(Icons.radar_rounded, size: 16, color: AppColors.ink),
                                  const SizedBox(width: 6),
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
                      shadowColor: Colors.black26,
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: _recenter,
                        child: const Padding(padding: EdgeInsets.all(10), child: Icon(Icons.my_location_rounded, size: 19, color: AppColors.ink)),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          // Feuille inférieure : liste des stations
          DraggableScrollableSheet(
            initialChildSize: 0.38,
            minChildSize: 0.18,
            maxChildSize: 0.86,
            snap: true,
            snapSizes: const [0.38, 0.86],
            builder: (BuildContext context, ScrollController scrollController) {
              return Container(
                decoration: const BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
                  border: Border(top: BorderSide(color: AppColors.softBorder)),
                  boxShadow: [BoxShadow(color: Color(0x1A000000), blurRadius: 18, offset: Offset(0, -4))],
                ),
                child: Column(
                  children: [
                    const SizedBox(height: 8),
                    Container(width: 38, height: 4, decoration: BoxDecoration(color: AppColors.border, borderRadius: BorderRadius.circular(4))),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(_sheetTitle, style: Theme.of(context).textTheme.titleLarge),
                                const SizedBox(height: 2),
                                Text(
                                  _loading && _stations.isEmpty ? 'Chargement…' : _summary(stations.length),
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                              ],
                            ),
                          ),
                          if (!_loading || _stations.isNotEmpty)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: searching ? AppColors.black : AppColors.lightGrey,
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Text(
                                _zoneBadge,
                                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: searching ? Colors.white : AppColors.ink),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const Divider(),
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
      color: AppColors.black,
      onRefresh: _loadStations,
      child: ListView.separated(
        controller: scrollController,
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        itemCount: stations.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (BuildContext context, int index) {
          final Station station = stations[index];
          return _StationListCard(station: station, selected: _selected?.id == station.id, onTap: () => _openStation(station));
        },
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
            duration: const Duration(milliseconds: 150),
            width: selected ? 42 : 36,
            height: selected ? 42 : 36,
            decoration: BoxDecoration(
              color: available ? AppColors.black : Colors.white,
              shape: BoxShape.circle,
              border: Border.all(color: available ? Colors.white : AppColors.grey, width: selected ? 3 : 2),
              boxShadow: const [BoxShadow(color: Colors.black38, blurRadius: 7, offset: Offset(0, 2))],
            ),
            child: Icon(Icons.local_gas_station_rounded, size: selected ? 21 : 18, color: available ? Colors.white : AppColors.grey),
          ),
          Icon(Icons.arrow_drop_down_rounded, size: 22, color: available ? AppColors.black : AppColors.grey),
        ],
      ),
    );
  }
}

class _StationListCard extends StatelessWidget {
  const _StationListCard({required this.station, required this.selected, required this.onTap});
  final Station station;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final List<StationProduct> sorted = [...station.products]..sort((a, b) {
        if (a.canReserve == b.canReserve) return a.name.compareTo(b.name);
        return a.canReserve ? -1 : 1;
      });

    return AppCard(
      onTap: onTap,
      borderColor: selected ? AppColors.black : AppColors.softBorder,
      padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: station.hasAvailableProduct ? AppColors.black : AppColors.lightGrey,
              borderRadius: BorderRadius.circular(11),
            ),
            child: Icon(
              Icons.local_gas_station_rounded,
              size: 20,
              color: station.hasAvailableProduct ? Colors.white : AppColors.grey,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(station.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.titleMedium),
                    ),
                    if (station.distanceKm != null)
                      Text('${station.distanceKm!.toStringAsFixed(1).replaceAll('.', ',')} km', style: Theme.of(context).textTheme.labelMedium),
                    const SizedBox(width: 2),
                  ],
                ),
                const SizedBox(height: 2),
                Text(station.fullAddress, maxLines: 1, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.bodySmall),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final StationProduct product in sorted)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: product.canReserve ? AppColors.white : AppColors.muted,
                          borderRadius: BorderRadius.circular(7),
                          border: Border.all(color: product.canReserve ? AppColors.black : AppColors.softBorder),
                        ),
                        child: Text(
                          product.canReserve
                              ? '${product.name} · ${formatNumber(product.price)} F'
                              : '${product.name} · indisponible',
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: product.canReserve ? FontWeight.w700 : FontWeight.w500,
                            color: product.canReserve ? AppColors.black : AppColors.grey,
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          const Padding(
            padding: EdgeInsets.only(top: 8, left: 4),
            child: Icon(Icons.chevron_right_rounded, color: AppColors.grey),
          ),
        ],
      ),
    );
  }
}

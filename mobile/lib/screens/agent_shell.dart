import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';
import 'profile_screen.dart';
import 'scan_screen.dart';

class AgentShell extends StatefulWidget {
  const AgentShell({super.key});

  @override
  State<AgentShell> createState() => _AgentShellState();
}

class _AgentShellState extends State<AgentShell> {
  int _index = 0;

  final List<Widget> _pages = const [
    AgentStationScreen(),
    AgentReservationsScreen(),
    ScanScreen(embedded: true),
    ProfileScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(index: _index, children: _pages),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(border: Border(top: BorderSide(color: AppColors.softBorder))),
        child: NavigationBar(
          selectedIndex: _index,
          onDestinationSelected: (int value) => setState(() => _index = value),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.storefront_outlined), selectedIcon: Icon(Icons.storefront_rounded), label: 'Station'),
            NavigationDestination(icon: Icon(Icons.receipt_long_outlined), selectedIcon: Icon(Icons.receipt_long_rounded), label: 'Réservations'),
            NavigationDestination(icon: Icon(Icons.qr_code_scanner_rounded), selectedIcon: Icon(Icons.qr_code_scanner_rounded), label: 'Scanner'),
            NavigationDestination(icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded), label: 'Profil'),
          ],
        ),
      ),
    );
  }
}

class AgentStationScreen extends StatefulWidget {
  const AgentStationScreen({super.key});

  @override
  State<AgentStationScreen> createState() => _AgentStationScreenState();
}

class _AgentStationScreenState extends State<AgentStationScreen> {
  Station? _station;
  List<StationProduct> _products = [];
  List<Reservation> _reservations = [];
  bool _loading = true;
  String? _error;
  final Set<String> _busy = <String>{};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final AppState app = context.read<AppState>();
    final String? stationId = app.user?.stationId;
    if (stationId == null || stationId.isEmpty) {
      setState(() {
        _loading = false;
        _error = 'Aucune station n’est associée à ce compte agent. Contactez l’administrateur.';
      });
      return;
    }
    try {
      final List<Object> results = await Future.wait<Object>([
        app.api.station(stationId),
        app.api.reservations(limit: 100),
      ]);
      if (!mounted) return;
      final Station station = results[0] as Station;
      final Paged<Reservation> page = results[1] as Paged<Reservation>;
      setState(() {
        _station = station;
        _products = station.products;
        _reservations = page.data;
        _loading = false;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Chargement de la station impossible.';
      });
    }
  }

  Future<void> _toggle(StationProduct product, bool value) async {
    final Station? station = _station;
    if (station == null || _busy.contains(product.productId)) return;
    setState(() => _busy.add(product.productId));
    try {
      final StationProduct updated = await context.read<AppState>().api.updateStationProduct(
            station.id,
            product.productId,
            available: value,
            price: product.price,
            availableLiters: product.availableLiters,
          );
      if (!mounted) return;
      setState(() {
        _products = _products.map((p) => p.productId == updated.productId ? updated : p).toList();
        _busy.remove(product.productId);
      });
      showMessage(context, value ? '${product.name} déclaré disponible.' : '${product.name} déclaré indisponible.');
    } catch (error) {
      if (!mounted) return;
      setState(() => _busy.remove(product.productId));
      showMessage(context, error is ApiException ? error.displayMessage : 'Mise à jour impossible.');
    }
  }

  Future<void> _openEdit(StationProduct product) async {
    final Station? station = _station;
    if (station == null) return;
    final (int, double)? result = await showModalBottomSheet<(int, double)>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _EditProductSheet(product: product),
    );
    if (result == null || !mounted) return;
    setState(() => _busy.add(product.productId));
    try {
      final StationProduct updated = await context.read<AppState>().api.updateStationProduct(
            station.id,
            product.productId,
            available: product.available,
            price: result.$1,
            availableLiters: result.$2,
          );
      if (!mounted) return;
      setState(() {
        _products = _products.map((p) => p.productId == updated.productId ? updated : p).toList();
        _busy.remove(product.productId);
      });
      showMessage(context, '${product.name} mis à jour.');
    } catch (error) {
      if (!mounted) return;
      setState(() => _busy.remove(product.productId));
      showMessage(context, error is ApiException ? error.displayMessage : 'Mise à jour impossible.');
    }
  }

  int _countStatus(String status) => _reservations.where((r) => r.status == status).length;
  int get _toCollect => _reservations.where((r) => r.isConfirmed && !r.isExpiredByTime).length;
  int get _revenue => _reservations.where((r) => r.isCompleted).fold<int>(0, (int sum, Reservation r) => sum + r.totalAmount);

  @override
  Widget build(BuildContext context) {
    final Station? station = _station;
    if (_loading && station == null) {
      return const Scaffold(body: SafeArea(child: LoadingView(label: 'Chargement de votre station')));
    }
    if (station == null) {
      return Scaffold(
        body: SafeArea(child: ErrorView(message: _error ?? 'Station introuvable.', onRetry: _load)),
      );
    }

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          color: AppColors.primary,
          onRefresh: _load,
          child: ListView(
            padding: EdgeInsets.only(bottom: 28, top: MediaQuery.of(context).padding.top + 10),
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: HeroBanner(
                  kicker: 'Espace agent · ${station.city}',
                  title: station.name,
                  subtitle: station.fullAddress,
                  icon: Icons.storefront_rounded,
                  trailing: Material(
                    color: Colors.white.withValues(alpha: 0.14),
                    shape: const CircleBorder(),
                    child: IconButton(
                      tooltip: 'Actualiser',
                      icon: const Icon(Icons.refresh_rounded, color: Colors.white, size: 20),
                      onPressed: _load,
                    ),
                  ),
                  footer: ((station.brand ?? '').isNotEmpty || (station.openingHours ?? '').isNotEmpty)
                      ? Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if ((station.brand ?? '').isNotEmpty)
                              Row(
                                children: [
                                  const Icon(Icons.verified_outlined, size: 15, color: Color(0xFFC7DED2)),
                                  const SizedBox(width: 6),
                                  Expanded(
                                    child: Text(
                                      station.brand!,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(color: Color(0xFFDCEBE2), fontSize: 12.5, fontWeight: FontWeight.w600),
                                    ),
                                  ),
                                ],
                              ),
                            if ((station.brand ?? '').isNotEmpty && (station.openingHours ?? '').isNotEmpty) const SizedBox(height: 6),
                            if ((station.openingHours ?? '').isNotEmpty)
                              Row(
                                children: [
                                  const Icon(Icons.schedule_rounded, size: 15, color: Color(0xFFC7DED2)),
                                  const SizedBox(width: 6),
                                  Expanded(
                                    child: Text(
                                      'Horaires : ${station.openingHours}',
                                      style: const TextStyle(color: Color(0xFFDCEBE2), fontSize: 12.5, fontWeight: FontWeight.w500),
                                    ),
                                  ),
                                ],
                              ),
                          ],
                        )
                      : null,
                ),
              ),
              const SizedBox(height: 22),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const SectionHeader(
                      title: 'Activité de la station',
                      subtitle: 'Sur les 100 dernières réservations de la station',
                      icon: Icons.insights_rounded,
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: StatTileCard(
                            value: '$_toCollect',
                            label: 'À retirer',
                            hint: 'QR à scanner',
                            icon: Icons.qr_code_scanner_rounded,
                            tone: AppColors.primary,
                            soft: AppColors.sageSoft,
                            border: AppColors.sageLine,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: StatTileCard(
                            value: '${_countStatus('PENDING_PAYMENT')}',
                            label: 'À payer',
                            hint: 'Paiement en attente',
                            icon: Icons.lock_clock_outlined,
                            tone: const Color(0xFF8A6535),
                            soft: AppColors.sandSoft,
                            border: AppColors.sandLine,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: StatTileCard(
                            value: '${_countStatus('COMPLETED')}',
                            label: 'Retirées',
                            hint: 'Retraits validés',
                            icon: Icons.check_circle_outline_rounded,
                            tone: const Color(0xFF3D5A7B),
                            soft: AppColors.slateSoft,
                            border: const Color(0xFFCFDDEB),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: StatTileCard(
                            value: '${_countStatus('EXPIRED')}',
                            label: 'Expirées',
                            hint: 'Non-présentations',
                            icon: Icons.event_busy_outlined,
                            tone: const Color(0xFF9A5F52),
                            soft: AppColors.blushSoft,
                            border: const Color(0xFFEDD2CA),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    AppCard(
                      borderColor: AppColors.sageLine,
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
                      child: Row(
                        children: [
                          Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(color: AppColors.sageSoft, borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.sageLine)),
                            child: const Icon(Icons.payments_outlined, size: 20, color: AppColors.primary),
                          ),
                          const SizedBox(width: 12),
                          const Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('Montant des retraits validés', style: TextStyle(color: AppColors.ink, fontSize: 12.5, fontWeight: FontWeight.w600)),
                                SizedBox(height: 2),
                                Text('Encaissements des réservations retirées', style: TextStyle(color: AppColors.grey, fontSize: 11.5)),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Flexible(
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              alignment: Alignment.centerRight,
                              child: Text(fcfa(_revenue), style: const TextStyle(color: AppColors.primary, fontSize: 18, fontWeight: FontWeight.w800, letterSpacing: -0.3)),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),
                    const SectionHeader(
                      title: 'Produits et disponibilité',
                      subtitle: 'Activez un produit, ajustez le prix et le stock réservable',
                      icon: Icons.local_gas_station_rounded,
                    ),
                    const SizedBox(height: 12),
                    if (_products.isEmpty)
                      const AppCard(child: Text('Aucun produit n’est rattaché à cette station.'))
                    else
                      for (final StationProduct product in _products) ...[
                        _AgentProductCard(
                          product: product,
                          busy: _busy.contains(product.productId),
                          onToggle: (bool value) => _toggle(product, value),
                          onEdit: () => _openEdit(product),
                        ),
                        const SizedBox(height: 10),
                      ],
                    const SizedBox(height: 4),
                    const InfoBanner(
                      text: 'Les réservations déjà payées conservent le prix figé à leur création : modifier le prix ou le stock n’affecte que les réservations à venir.',
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AgentProductCard extends StatelessWidget {
  const _AgentProductCard({required this.product, required this.busy, required this.onToggle, required this.onEdit});
  final StationProduct product;
  final bool busy;
  final ValueChanged<bool> onToggle;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    final TextTheme text = Theme.of(context).textTheme;
    final bool on = product.canReserve;
    return AppCard(
      borderColor: on ? AppColors.sageLine : AppColors.softBorder,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  gradient: on ? const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF2F5D4D), Color(0xFF477864)]) : null,
                  color: on ? null : AppColors.muted,
                  borderRadius: BorderRadius.circular(13),
                  boxShadow: on ? [BoxShadow(color: AppColors.primary.withValues(alpha: 0.22), blurRadius: 12, offset: const Offset(0, 5))] : null,
                ),
                child: Icon(Icons.local_gas_station_rounded, size: 22, color: on ? Colors.white : AppColors.grey),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(product.name, style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                    const SizedBox(height: 5),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(color: AppColors.sandSoft, borderRadius: BorderRadius.circular(8), border: Border.all(color: AppColors.sandLine)),
                      child: Text(
                        '${formatNumber(product.price)} FCFA / ${product.unit}',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Color(0xFF8A6535)),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              AvailabilityTag(available: product.available),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              const Expanded(
                child: Text('Disponible à la réservation', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: AppColors.ink)),
              ),
              if (busy)
                const Padding(
                  padding: EdgeInsets.only(right: 8),
                  child: SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)),
                ),
              Switch(value: product.available, onChanged: busy ? null : onToggle),
            ],
          ),
          const Divider(),
          const SizedBox(height: 10),
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Stock réservable : ${formatNumber(product.availableLiters)} ${product.unit}', style: text.bodyMedium?.copyWith(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text('Mis à jour le ${formatDateTime(product.updatedAt)}', style: text.bodySmall),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              AppButton(label: 'Modifier', icon: Icons.edit_outlined, outlined: true, expanded: false, height: 40, compact: true, onPressed: busy ? null : onEdit),
            ],
          ),
        ],
      ),
    );
  }
}

class _EditProductSheet extends StatefulWidget {
  const _EditProductSheet({required this.product});
  final StationProduct product;

  @override
  State<_EditProductSheet> createState() => _EditProductSheetState();
}

class _EditProductSheetState extends State<_EditProductSheet> {
  late final TextEditingController _price;
  late final TextEditingController _liters;
  String? _error;

  @override
  void initState() {
    super.initState();
    _price = TextEditingController(text: widget.product.price.toString());
    final double stock = widget.product.availableLiters;
    _liters = TextEditingController(text: stock == stock.roundToDouble() ? stock.round().toString() : stock.toString());
  }

  @override
  void dispose() {
    _price.dispose();
    _liters.dispose();
    super.dispose();
  }

  void _save() {
    final int? price = int.tryParse(_price.text.trim());
    final double? liters = double.tryParse(_liters.text.trim().replaceAll(',', '.'));
    if (price == null || price < 1) {
      setState(() => _error = 'Indiquez un prix valide en FCFA (au moins 1).');
      return;
    }
    if (price > 10000) {
      setState(() => _error = 'Le prix semble trop élevé (maximum 10 000 FCFA par litre).');
      return;
    }
    if (liters == null || liters < 0) {
      setState(() => _error = 'Indiquez une quantité valide (0 ou plus).');
      return;
    }
    if (liters > 1000000) {
      setState(() => _error = 'La quantité dépasse la limite autorisée.');
      return;
    }
    Navigator.of(context).pop((price, liters));
  }

  @override
  Widget build(BuildContext context) {
    final TextTheme text = Theme.of(context).textTheme;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 4, 20, 20 + MediaQuery.of(context).viewInsets.bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Modifier ${widget.product.name}', style: text.titleLarge),
          const SizedBox(height: 4),
          Text('Les nouvelles valeurs s’appliquent aux prochaines réservations.', style: text.bodySmall),
          const SizedBox(height: 16),
          TextField(
            controller: _price,
            keyboardType: TextInputType.number,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            decoration: const InputDecoration(labelText: 'Prix par litre', suffixText: 'FCFA'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _liters,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]'))],
            decoration: const InputDecoration(labelText: 'Stock réservable', suffixText: 'litres'),
          ),
          if (_error != null) ...[const SizedBox(height: 12), InfoBanner(text: _error!, icon: Icons.error_outline_rounded)],
          const SizedBox(height: 18),
          AppButton(label: 'Enregistrer', onPressed: _save),
        ],
      ),
    );
  }
}

class AgentReservationsScreen extends StatefulWidget {
  const AgentReservationsScreen({super.key});

  @override
  State<AgentReservationsScreen> createState() => _AgentReservationsScreenState();
}

class _AgentReservationsScreenState extends State<AgentReservationsScreen> {
  List<Reservation> _items = [];
  bool _loading = true;
  String? _error;
  String _filter = 'ALL';
  int _seenRevision = -1;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final Paged<Reservation> page = await context.read<AppState>().api.reservations(limit: 50);
      if (!mounted) return;
      setState(() {
        _items = page.data;
        _loading = false;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Chargement des réservations impossible.';
      });
    }
  }

  List<Reservation> get _filtered {
    switch (_filter) {
      case 'CONFIRMED':
        return _items.where((r) => r.isConfirmed && !r.isExpiredByTime).toList();
      case 'PENDING_PAYMENT':
        return _items.where((r) => r.isPending).toList();
      case 'DONE':
        return _items.where((r) => !r.isActive).toList();
      default:
        return _items;
    }
  }

  @override
  Widget build(BuildContext context) {
    final int revision = context.select<AppState, int>((app) => app.reservationsRevision);
    if (revision != _seenRevision) {
      _seenRevision = revision;
      if (!_loading || _error != null) scheduleMicrotask(_load);
    }

    final List<Reservation> visible = _filtered;
    final int toCollect = _items.where((r) => r.isConfirmed && !r.isExpiredByTime).length;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PageTitle(
              icon: Icons.receipt_long_rounded,
              kicker: 'Espace agent · Karbur',
              title: 'Réservations',
              subtitle: _loading ? 'Chargement…' : '${_items.length} réservation${_items.length > 1 ? 's' : ''} · $toCollect à retirer',
              actions: [IconButton(tooltip: 'Actualiser', icon: const Icon(Icons.refresh_rounded), onPressed: _load)],
            ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(20, 2, 20, 12),
              child: Row(
                children: [
                  for (final (String value, String label) in const [
                    ('ALL', 'Toutes'),
                    ('CONFIRMED', 'À retirer'),
                    ('PENDING_PAYMENT', 'À payer'),
                    ('DONE', 'Terminées'),
                  ]) ...[
                    AppChoiceChip(label: label, selected: _filter == value, onTap: () => setState(() => _filter = value)),
                    const SizedBox(width: 8),
                  ],
                ],
              ),
            ),
            Expanded(child: _buildBody(visible)),
          ],
        ),
      ),
    );
  }

  Widget _buildBody(List<Reservation> visible) {
    if (_loading) return const LoadingView(label: 'Chargement des réservations de la station');
    if (_error != null && _items.isEmpty) return ErrorView(message: _error!, onRetry: _load);
    if (visible.isEmpty) {
      return RefreshIndicator(
        color: AppColors.black,
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            const SizedBox(height: 60),
            EmptyView(
              icon: Icons.receipt_long_outlined,
              title: _items.isEmpty ? 'Aucune réservation pour le moment' : 'Aucune réservation dans cette vue',
              subtitle: _items.isEmpty
                  ? 'Les réservations des clients de votre station apparaîtront ici dès leur création.'
                  : 'Changez de filtre pour voir les autres réservations.',
            ),
          ],
        ),
      );
    }
    return RefreshIndicator(
      color: AppColors.black,
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(20, 2, 20, 28),
        itemCount: visible.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (BuildContext context, int index) {
          final Reservation r = visible[index];
          return AppCard(
            onTap: () async {
              await Navigator.of(context).push(MaterialPageRoute<void>(
                builder: (_) => AgentReservationDetailScreen(reservationId: r.id, initial: r),
              ));
              if (mounted) _load();
            },
            padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: r.isConfirmed ? AppColors.sageSoft : r.isCompleted ? AppColors.slateSoft : AppColors.sandSoft,
                    borderRadius: BorderRadius.circular(11),
                    border: Border.all(color: r.isConfirmed ? AppColors.sageLine : r.isCompleted ? const Color(0xFFCFDDEB) : AppColors.sandLine),
                  ),
                  child: Icon(
                    r.isConfirmed ? Icons.qr_code_2_rounded : r.isCompleted ? Icons.check_rounded : Icons.receipt_long_outlined,
                    size: 20,
                    color: r.isConfirmed ? AppColors.primary : r.isCompleted ? const Color(0xFF3D5A7B) : const Color(0xFF8A6535),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(r.reference, style: Theme.of(context).textTheme.titleMedium)),
                          StatusChip(status: r.status),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text('${r.productName ?? 'Produit'} · ${formatNumber(r.quantityLiters)} L · ${fcfa(r.totalAmount)}', style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                      if (vehicleSummary(r.vehicleType, r.vehicleLabel).isNotEmpty) ...[
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            const Icon(Icons.two_wheeler_outlined, size: 13, color: AppColors.sage),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Text(
                                'Engin : ${vehicleSummary(r.vehicleType, r.vehicleLabel)}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: Theme.of(context).textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600, color: AppColors.sage),
                              ),
                            ),
                          ],
                        ),
                      ],
                      const SizedBox(height: 3),
                      Text('Retrait prévu ${formatShortDateTime(r.pickupAt)} · valable jusqu’à ${formatTime(r.expiresAt)}', style: Theme.of(context).textTheme.bodySmall),
                    ],
                  ),
                ),
                const Padding(padding: EdgeInsets.only(top: 10, left: 2), child: Icon(Icons.chevron_right_rounded, color: AppColors.grey)),
              ],
            ),
          );
        },
      ),
    );
  }
}

class AgentReservationDetailScreen extends StatefulWidget {
  const AgentReservationDetailScreen({super.key, required this.reservationId, this.initial});
  final String reservationId;
  final Reservation? initial;

  @override
  State<AgentReservationDetailScreen> createState() => _AgentReservationDetailScreenState();
}

class _AgentReservationDetailScreenState extends State<AgentReservationDetailScreen> {
  Reservation? _reservation;
  bool _loading = true;
  bool _busy = false;
  String? _error;
  String? _actionError;

  @override
  void initState() {
    super.initState();
    _reservation = widget.initial;
    _load(showSpinner: widget.initial == null);
  }

  Future<void> _load({bool showSpinner = true}) async {
    if (showSpinner && mounted) setState(() => _loading = true);
    try {
      final Reservation reservation = await context.read<AppState>().api.reservation(widget.reservationId);
      if (!mounted) return;
      setState(() {
        _reservation = reservation;
        _loading = false;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        if (_reservation == null) _error = error is ApiException ? error.displayMessage : 'Réservation introuvable.';
      });
    }
  }

  Future<void> _scan() async {
    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ScanScreen()));
    if (mounted) _load(showSpinner: false);
  }

  Future<void> _refuse() async {
    final Reservation? r = _reservation;
    if (r == null) return;
    final bool confirmed = await showConfirmDialog(
      context,
      title: 'Refuser la réservation ?',
      message: r.isConfirmed
          ? 'La réservation ${r.reference} sera annulée et la quantité libérée. Le client sera crédité de ${fcfa(r.totalAmount)} sur son portefeuille.'
          : 'La réservation ${r.reference} sera annulée et la quantité libérée. Le client n’a rien payé.',
      confirmLabel: 'Refuser',
      cancelLabel: 'Retour',
    );
    if (!confirmed || !mounted) return;
    setState(() {
      _busy = true;
      _actionError = null;
    });
    try {
      final Reservation updated = await context.read<AppState>().api.cancelReservation(r.id, reason: 'Refusée par l’agent de station');
      if (!mounted) return;
      setState(() {
        _reservation = updated;
        _busy = false;
      });
      showMessage(context, 'Réservation refusée et quantité libérée.');
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _actionError = error is ApiException ? error.displayMessage : 'Refus impossible.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final Reservation? r = _reservation;
    final TextTheme text = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Réservation'),
        actions: [IconButton(tooltip: 'Actualiser', icon: const Icon(Icons.refresh_rounded), onPressed: () => _load(showSpinner: false))],
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1, color: AppColors.softBorder)),
      ),
      body: r == null
          ? (_loading ? const LoadingView(label: 'Chargement de la réservation') : ErrorView(message: _error ?? 'Réservation introuvable.', onRetry: () => _load()))
          : RefreshIndicator(
              color: AppColors.black,
              onRefresh: () => _load(showSpinner: false),
              child: ListView(
                padding: const EdgeInsets.fromLTRB(20, 14, 20, 32),
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Référence', style: text.labelSmall),
                            const SizedBox(height: 2),
                            Text(r.reference, style: text.titleLarge),
                          ],
                        ),
                      ),
                      StatusChip(status: r.status),
                    ],
                  ),
                  const SizedBox(height: 14),
                  ..._statusSection(r),
                  if (_actionError != null) ...[const SizedBox(height: 12), InfoBanner(text: _actionError!, icon: Icons.error_outline_rounded)],
                  const SizedBox(height: 20),
                  const SectionHeader(title: 'Détails', icon: Icons.receipt_long_outlined),
                  const SizedBox(height: 10),
                  AppCard(
                    child: Column(
                      children: [
                        DetailRow(label: 'Produit', value: '${r.productName ?? '—'} · ${formatNumber(r.quantityLiters)} L'),
                        if (vehicleSummary(r.vehicleType, r.vehicleLabel).isNotEmpty)
                          DetailRow(label: 'Engin', value: vehicleSummary(r.vehicleType, r.vehicleLabel)),
                        DetailRow(label: 'Prix unitaire', value: '${formatNumber(r.unitPrice)} FCFA/L'),
                        DetailRow(label: 'Montant total', value: fcfa(r.totalAmount), emphasize: true),
                        const Divider(),
                        DetailRow(label: 'Retrait prévu', value: formatDateTime(r.pickupAt)),
                        DetailRow(label: 'Fin de validité', value: formatDateTime(r.expiresAt)),
                        DetailRow(label: 'Créée le', value: formatDateTime(r.createdAt)),
                        if (r.pickedUpAt != null) DetailRow(label: 'Retirée le', value: formatDateTime(r.pickedUpAt)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  List<Widget> _statusSection(Reservation r) {
    if (r.isConfirmed && !r.isExpiredByTime) {
      return [
        InfoBanner(
          icon: Icons.qr_code_2_rounded,
          text: 'Réservation payée et confirmée. Le client doit présenter son QR code avant le ${formatDateTime(r.expiresAt)}.',
        ),
        const SizedBox(height: 14),
        AppButton(label: 'Scanner le QR et valider le retrait', icon: Icons.qr_code_scanner_rounded, onPressed: _busy ? null : _scan),
        const SizedBox(height: 10),
        AppButton(label: 'Refuser la réservation', outlined: true, onPressed: _busy ? null : _refuse, loading: _busy),
      ];
    }
    if (r.isConfirmed && r.isExpiredByTime) {
      return const [
        InfoBanner(icon: Icons.hourglass_bottom_rounded, text: 'Le délai de retrait est dépassé. La réservation va être clôturée automatiquement.'),
      ];
    }
    if (r.isPending) {
      return [
        const InfoBanner(icon: Icons.lock_clock_outlined, text: 'En attente de paiement. Le client n’a pas encore payé : aucune validation de retrait n’est possible.'),
        const SizedBox(height: 14),
        AppButton(label: 'Refuser et libérer la quantité', outlined: true, onPressed: _busy ? null : _refuse, loading: _busy),
      ];
    }
    if (r.isCompleted) {
      return [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            gradient: const LinearGradient(colors: [AppColors.sageSoft, Color(0xFFF3F9F5)]),
            border: Border.all(color: AppColors.sageLine),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Row(
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(10), border: Border.all(color: AppColors.sageLine)),
                child: const Icon(Icons.check_circle_rounded, color: AppColors.primary, size: 20),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text('Retrait validé le ${formatDateTime(r.pickedUpAt)}.', style: const TextStyle(color: AppColors.ink, fontSize: 13.5, fontWeight: FontWeight.w700)),
              ),
            ],
          ),
        ),
      ];
    }
    if (r.isExpired) {
      return [
        InfoBanner(
          icon: Icons.event_busy_outlined,
          text: 'Réservation expirée faute de retrait. Pénalité de non-présentation : ${fcfa(r.penaltyAmount ?? 0)} pour la station ; ${fcfa(r.creditedAmount ?? 0)} crédités au client.',
        ),
      ];
    }
    if (r.isCancelled) {
      return const [InfoBanner(icon: Icons.cancel_outlined, text: 'Réservation annulée. La quantité a été remise en stock.')];
    }
    if (r.isFailed) {
      return const [InfoBanner(icon: Icons.error_outline_rounded, text: 'Réservation non payée dans les délais. La quantité a été remise en stock.')];
    }
    return const [];
  }
}

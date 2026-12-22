import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';
import 'reserve_screen.dart';

class StationScreen extends StatefulWidget {
  const StationScreen({super.key, required this.stationId, this.initialStation});

  final String stationId;
  final Station? initialStation;

  @override
  State<StationScreen> createState() => _StationScreenState();
}

class _StationScreenState extends State<StationScreen> {
  Station? _station;
  String? _error;

  @override
  void initState() {
    super.initState();
    _station = widget.initialStation;
    _load();
  }

  Future<void> _load() async {
    try {
      final Station station = await context.read<AppState>().api.station(widget.stationId);
      if (!mounted) return;
      setState(() {
        _station = station;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error is ApiException ? error.displayMessage : 'Station indisponible pour le moment.';
      });
    }
  }

  Future<void> _toggleFavorite() async {
    final AppState app = context.read<AppState>();
    try {
      final bool nowFavorite = await app.toggleFavorite(widget.stationId);
      if (!mounted) return;
      showMessage(context, nowFavorite ? 'Station ajoutée à vos favoris.' : 'Station retirée de vos favoris.');
    } catch (error) {
      if (!mounted) return;
      showMessage(context, error is ApiException ? error.displayMessage : 'Action impossible.');
    }
  }

  Future<void> _launch(String url, String fallbackMessage) async {
    try {
      final bool opened = await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
      if (!opened && mounted) showMessage(context, fallbackMessage);
    } catch (_) {
      if (mounted) showMessage(context, fallbackMessage);
    }
  }

  Future<void> _openReportSheet(Station station) async {
    final bool? sent = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _ReportSheet(stationId: station.id, stationName: station.name),
    );
    if (sent == true && mounted) showMessage(context, 'Signalement envoyé. Merci de votre contribution.');
  }

  @override
  Widget build(BuildContext context) {
    final Station? station = _station;
    final AppState app = context.watch<AppState>();
    final bool isFavorite = app.favoriteIds.contains(widget.stationId);

    return Scaffold(
      appBar: AppBar(
        title: Text(station?.name ?? 'Station'),
        actions: [
          IconButton(
            tooltip: isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris',
            icon: Icon(isFavorite ? Icons.star_rounded : Icons.star_outline_rounded),
            onPressed: _toggleFavorite,
          ),
        ],
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1, color: AppColors.softBorder)),
      ),
      body: station == null
          ? (_error != null ? ErrorView(message: _error!, onRetry: _load) : const LoadingView(label: 'Chargement de la station'))
          : RefreshIndicator(
              color: AppColors.black,
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
                children: [
                  if (_error != null) ...[InfoBanner(text: _error!, icon: Icons.error_outline_rounded), const SizedBox(height: 12)],
                  _StationHeader(station: station),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: AppButton(
                          label: 'Itinéraire',
                          icon: Icons.directions_rounded,
                          onPressed: () => _launch(
                            'https://www.google.com/maps/dir/?api=1&destination=${station.latitude},${station.longitude}&travelmode=driving',
                            'Aucune application de navigation disponible.',
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: AppButton(
                          label: 'Waze',
                          icon: Icons.navigation_rounded,
                          outlined: true,
                          onPressed: () => _launch(
                            'https://waze.com/ul?ll=${station.latitude},${station.longitude}&navigate=yes',
                            'Waze n’est pas disponible sur cet appareil.',
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (station.phone != null && station.phone!.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    TextButton.icon(
                      onPressed: () => _launch('tel:${station.phone}', 'Appel impossible depuis cet appareil.'),
                      icon: const Icon(Icons.phone_outlined, size: 18),
                      label: Text('Appeler la station · ${station.phone}'),
                    ),
                  ],
                  const SizedBox(height: 22),
                  SectionHeader(
                    title: 'Produits et disponibilité',
                    icon: Icons.local_gas_station_rounded,
                    subtitle: station.updatedAt == null ? null : 'Mise à jour de la station : ${formatDateTime(station.updatedAt)}',
                  ),
                  const SizedBox(height: 10),
                  if (station.products.isEmpty)
                    const AppCard(child: Text('Aucun produit référencé dans cette station.'))
                  else
                    for (final StationProduct product in station.products) ...[
                      _ProductCard(
                        product: product,
                        onReserve: product.canReserve
                            ? () async {
                                await Navigator.of(context).push(MaterialPageRoute<void>(
                                  builder: (_) => ReserveScreen(station: station, product: product),
                                ));
                                if (mounted) _load();
                              }
                            : null,
                      ),
                      const SizedBox(height: 10),
                    ],
                  const SizedBox(height: 6),
                  const InfoBanner(
                    text: 'Le prix affiché est figé au moment de la réservation. Après le créneau de retrait, la réservation reste valable 30 minutes.',
                  ),
                  const SizedBox(height: 18),
                  SectionHeader(title: 'Une information à corriger ?', icon: Icons.flag_outlined),
                  const SizedBox(height: 10),
                  AppCard(
                    onTap: () => _openReportSheet(station),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    child: const Row(
                      children: [
                        Icon(Icons.flag_outlined, size: 20, color: AppColors.primary),
                        SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Signaler un prix ou une disponibilité', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                              SizedBox(height: 2),
                              Text('Prévenez-nous si une information affichée ne correspond pas à la réalité.', style: TextStyle(fontSize: 12.5, color: AppColors.grey)),
                            ],
                          ),
                        ),
                        Icon(Icons.chevron_right_rounded, color: AppColors.grey),
                      ],
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}

class _StationHeader extends StatelessWidget {
  const _StationHeader({required this.station});
  final Station station;

  @override
  Widget build(BuildContext context) {
    final bool hasFooter = station.distanceKm != null || (station.openingHours != null && station.openingHours!.isNotEmpty);
    final String brand = (station.brand ?? '').trim();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        HeroBanner(
          kicker: brand.isEmpty ? 'Station · ${station.city}' : '$brand · ${station.city}',
          title: station.name,
          subtitle: station.fullAddress,
          icon: Icons.local_gas_station_rounded,
          footer: hasFooter
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (station.distanceKm != null)
                      Row(
                        children: [
                          const Icon(Icons.near_me_outlined, size: 15, color: Color(0xFFC7DED2)),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              'À ${station.distanceKm!.toStringAsFixed(1).replaceAll('.', ',')} km de votre position',
                              style: const TextStyle(color: Color(0xFFDCEBE2), fontSize: 12.5, fontWeight: FontWeight.w500),
                            ),
                          ),
                        ],
                      ),
                    if (station.distanceKm != null && station.openingHours != null && station.openingHours!.isNotEmpty) const SizedBox(height: 6),
                    if (station.openingHours != null && station.openingHours!.isNotEmpty)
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
        if (station.services.isNotEmpty) ...[
          const SizedBox(height: 12),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final String service in station.services)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(color: AppColors.sageSoft, borderRadius: BorderRadius.circular(9), border: Border.all(color: AppColors.sageLine)),
                  child: Text(service, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: AppColors.primary)),
                ),
            ],
          ),
        ],
      ],
    );
  }
}

class _ProductCard extends StatelessWidget {
  const _ProductCard({required this.product, required this.onReserve});
  final StationProduct product;
  final VoidCallback? onReserve;

  @override
  Widget build(BuildContext context) {
    final TextTheme text = Theme.of(context).textTheme;
    final bool available = product.canReserve;
    return AppCard(
      borderColor: available ? AppColors.sageLine : AppColors.softBorder,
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
                  gradient: available ? const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF2F5D4D), Color(0xFF477864)]) : null,
                  color: available ? null : AppColors.muted,
                  borderRadius: BorderRadius.circular(13),
                  boxShadow: available ? [BoxShadow(color: AppColors.primary.withValues(alpha: 0.22), blurRadius: 12, offset: const Offset(0, 5))] : null,
                ),
                child: Icon(Icons.local_gas_station_rounded, size: 22, color: available ? Colors.white : AppColors.grey),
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
              AvailabilityTag(available: available),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Text(
                  product.available
                      ? 'Stock réservable : ${formatNumber(product.availableLiters)} ${product.unit}'
                      : 'Produit momentanément indisponible',
                  style: text.bodySmall?.copyWith(fontWeight: FontWeight.w600, color: available ? AppColors.ink : AppColors.grey),
                ),
              ),
            ],
          ),
          const SizedBox(height: 2),
          Text('Mis à jour le ${formatDateTime(product.updatedAt)}', style: text.bodySmall),
          const SizedBox(height: 12),
          AppButton(
            label: available ? 'Réserver ${product.name}' : 'Indisponible',
            icon: available ? Icons.lock_clock_rounded : null,
            outlined: !available,
            height: 46,
            compact: true,
            onPressed: onReserve,
          ),
        ],
      ),
    );
  }
}

class _ReportSheet extends StatefulWidget {
  const _ReportSheet({required this.stationId, required this.stationName});
  final String stationId;
  final String stationName;

  @override
  State<_ReportSheet> createState() => _ReportSheetState();
}

class _ReportSheetState extends State<_ReportSheet> {
  final TextEditingController _message = TextEditingController();
  String _type = 'PRICE';
  bool _loading = false;
  String? _error;

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final String message = _message.text.trim();
    if (message.length < 3) {
      setState(() => _error = 'Décrivez brièvement le problème rencontré.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await context.read<AppState>().api.reportStation(stationId: widget.stationId, type: _type, message: message);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Envoi impossible pour le moment.';
      });
    }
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
          Text('Signaler une information', style: text.titleLarge),
          const SizedBox(height: 4),
          Text(widget.stationName, style: text.bodySmall),
          const SizedBox(height: 16),
          Text('TYPE DE SIGNALEMENT', style: text.labelSmall),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              AppChoiceChip(label: 'Prix', selected: _type == 'PRICE', onTap: () => setState(() => _type = 'PRICE')),
              AppChoiceChip(label: 'Disponibilité', selected: _type == 'AVAILABILITY', onTap: () => setState(() => _type = 'AVAILABILITY')),
              AppChoiceChip(label: 'Autre', selected: _type == 'OTHER', onTap: () => setState(() => _type = 'OTHER')),
            ],
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _message,
            maxLines: 3,
            maxLength: 500,
            decoration: const InputDecoration(hintText: 'Ex. : le prix affiché à la pompe est différent.', counterText: ''),
          ),
          if (_error != null) ...[
            const SizedBox(height: 10),
            Text(_error!, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.black)),
          ],
          const SizedBox(height: 16),
          AppButton(label: 'Envoyer le signalement', onPressed: _loading ? null : _send, loading: _loading),
        ],
      ),
    );
  }
}

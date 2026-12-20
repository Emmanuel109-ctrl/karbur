import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';
import 'station_screen.dart';

class FavoritesScreen extends StatefulWidget {
  const FavoritesScreen({super.key});

  @override
  State<FavoritesScreen> createState() => _FavoritesScreenState();
}

class _FavoritesScreenState extends State<FavoritesScreen> {
  List<Station> _stations = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final List<Station> stations = await context.read<AppState>().api.favorites();
      if (!mounted) return;
      setState(() {
        _stations = stations;
        _loading = false;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Favoris indisponibles pour le moment.';
      });
    }
  }

  Future<void> _remove(Station station) async {
    try {
      final bool? removed = await showConfirmDialog(context, title: 'Retirer des favoris ?', message: '${station.name} ne figurera plus dans vos favoris.', confirmLabel: 'Retirer');
      if (removed != true || !mounted) return;
      await context.read<AppState>().toggleFavorite(station.id);
      if (mounted) _load();
    } catch (error) {
      if (mounted) showMessage(context, error is ApiException ? error.displayMessage : 'Action impossible.');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Mes favoris'),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1, color: AppColors.softBorder)),
      ),
      body: _loading
          ? const LoadingView(label: 'Chargement de vos favoris')
          : _error != null && _stations.isEmpty
              ? ErrorView(message: _error!, onRetry: _load)
              : RefreshIndicator(
                  color: AppColors.black,
                  onRefresh: _load,
                  child: _stations.isEmpty
                      ? ListView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          children: const [
                            SizedBox(height: 60),
                            EmptyView(
                              icon: Icons.star_outline_rounded,
                              title: 'Aucune station favorite',
                              subtitle: 'Touchez l’étoile sur la fiche d’une station pour la retrouver ici et suivre sa disponibilité.',
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
                          itemCount: _stations.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (BuildContext context, int index) {
                            final Station station = _stations[index];
                            return AppCard(
                              padding: const EdgeInsets.fromLTRB(14, 12, 6, 12),
                              onTap: () async {
                                await Navigator.of(context).push(MaterialPageRoute<void>(
                                  builder: (_) => StationScreen(stationId: station.id, initialStation: station),
                                ));
                                if (mounted) _load();
                              },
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
                                    child: Icon(Icons.local_gas_station_rounded, size: 20, color: station.hasAvailableProduct ? Colors.white : AppColors.grey),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(station.name, style: Theme.of(context).textTheme.titleMedium),
                                        const SizedBox(height: 2),
                                        Text(station.fullAddress, style: Theme.of(context).textTheme.bodySmall),
                                        const SizedBox(height: 7),
                                        Wrap(
                                          spacing: 6,
                                          runSpacing: 6,
                                          children: [
                                            for (final StationProduct product in station.products)
                                              Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                                                decoration: BoxDecoration(
                                                  borderRadius: BorderRadius.circular(6),
                                                  border: Border.all(color: product.canReserve ? AppColors.black : AppColors.softBorder),
                                                  color: product.canReserve ? Colors.white : AppColors.muted,
                                                ),
                                                child: Text(
                                                  product.canReserve ? '${product.name} · ${formatNumber(product.price)} F' : '${product.name} · indisponible',
                                                  style: TextStyle(
                                                    fontSize: 11,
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
                                  IconButton(
                                    tooltip: 'Retirer des favoris',
                                    icon: const Icon(Icons.star_rounded, color: AppColors.black),
                                    onPressed: () => _remove(station),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                ),
    );
  }
}

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';
import 'reservation_detail_screen.dart';

class ReservationsScreen extends StatefulWidget {
  const ReservationsScreen({super.key});

  @override
  State<ReservationsScreen> createState() => _ReservationsScreenState();
}

class _ReservationsScreenState extends State<ReservationsScreen> {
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
      case 'PENDING_PAYMENT':
      case 'CONFIRMED':
        return _items.where((r) => r.status == _filter).toList();
      case 'HISTORY':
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
      if (!_loading || _error != null) {
        scheduleMicrotask(_load);
      }
    }

    final List<Reservation> visible = _filtered;
    final int activeCount = _items.where((r) => r.isActive).length;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PageTitle(
              icon: Icons.receipt_long_rounded,
              kicker: 'Espace client · Karbur',
              title: 'Mes réservations',
              subtitle: _loading ? 'Chargement…' : '${_items.length} au total · $activeCount en cours',
              actions: [IconButton(tooltip: 'Actualiser', icon: const Icon(Icons.refresh_rounded), onPressed: _load)],
            ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(20, 2, 20, 12),
              child: Row(
                children: [
                  for (final (String value, String label) in const [
                    ('ALL', 'Toutes'),
                    ('PENDING_PAYMENT', 'À payer'),
                    ('CONFIRMED', 'Confirmées'),
                    ('HISTORY', 'Historique'),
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
    if (_loading) return const LoadingView(label: 'Chargement de vos réservations');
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
              title: _items.isEmpty ? 'Aucune réservation' : 'Aucune réservation dans cette vue',
              subtitle: _items.isEmpty
                  ? 'Choisissez une station sur la carte, réservez votre carburant et payez-le pour obtenir votre QR code de retrait.'
                  : 'Changez de filtre pour voir vos autres réservations.',
            ),
          ],
        ),
      );
    }
    return RefreshIndicator(
      color: AppColors.black,
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(20, 2, 20, 110),
        itemCount: visible.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (BuildContext context, int index) {
          final Reservation r = visible[index];
          return _ReservationCard(
            reservation: r,
            onTap: () async {
              await Navigator.of(context).push(MaterialPageRoute<void>(
                builder: (_) => ReservationDetailScreen(reservationId: r.id, initial: r),
              ));
              if (mounted) _load();
            },
          );
        },
      ),
    );
  }
}

class _ReservationCard extends StatelessWidget {
  const _ReservationCard({required this.reservation, required this.onTap});
  final Reservation reservation;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final Reservation r = reservation;
    final TextTheme text = Theme.of(context).textTheme;
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: r.isConfirmed
                  ? AppColors.sageSoft
                  : r.isPending
                      ? AppColors.sandSoft
                      : r.isCompleted
                          ? AppColors.slateSoft
                          : AppColors.muted,
              borderRadius: BorderRadius.circular(11),
              border: Border.all(
                color: r.isConfirmed
                    ? AppColors.sageLine
                    : r.isPending
                        ? AppColors.sandLine
                        : AppColors.softBorder,
              ),
            ),
            child: Icon(
              r.isConfirmed
                  ? Icons.qr_code_2_rounded
                  : r.isPending
                      ? Icons.lock_clock_outlined
                      : r.isCompleted
                          ? Icons.check_rounded
                          : Icons.receipt_long_outlined,
              size: 20,
              color: r.isConfirmed
                  ? AppColors.primary
                  : r.isPending
                      ? const Color(0xFF8A6535)
                      : r.isCompleted
                          ? const Color(0xFF3D5A7B)
                          : AppColors.ink,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(child: Text(r.stationName ?? 'Station', maxLines: 1, overflow: TextOverflow.ellipsis, style: text.titleMedium)),
                    StatusChip(status: r.status),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '${r.productName ?? 'Produit'} · ${formatNumber(r.quantityLiters)} L · ${fcfa(r.totalAmount)}',
                  style: text.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 3),
                Text('Réf. ${r.reference} · Retrait ${formatShortDateTime(r.pickupAt)}', style: text.bodySmall),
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
                          style: text.bodySmall?.copyWith(fontWeight: FontWeight.w600, color: AppColors.sage),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
          const Padding(padding: EdgeInsets.only(top: 10, left: 2), child: Icon(Icons.chevron_right_rounded, color: AppColors.grey)),
        ],
      ),
    );
  }
}

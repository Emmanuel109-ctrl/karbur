import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';

class ActivityItem {
  ActivityItem({required this.date, required this.icon, required this.title, required this.message});
  final DateTime date;
  final IconData icon;
  final String title;
  final String message;
}

/// Construit le fil d'activite a partir des donnees reelles du compte :
/// etat des reservations et mouvements du portefeuille.
List<ActivityItem> buildActivity(List<Reservation> reservations, List<WalletTransaction> transactions) {
  final List<ActivityItem> items = [];

  for (final Reservation r in reservations) {
    final DateTime date = r.pickedUpAt ?? r.expiresAt ?? r.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
    switch (r.status) {
      case 'PENDING_PAYMENT':
        items.add(ActivityItem(
          date: r.createdAt ?? date,
          icon: Icons.lock_clock_outlined,
          title: 'Réservation en attente de paiement',
          message: '${r.reference} · ${r.productName ?? 'Produit'} ${formatNumber(r.quantityLiters)} L à ${r.stationName ?? 'la station'}. Payez ${fcfa(r.totalAmount)} pour confirmer le retrait.',
        ));
        break;
      case 'CONFIRMED':
        if (r.isExpiredByTime) {
          items.add(ActivityItem(
            date: r.expiresAt ?? date,
            icon: Icons.hourglass_bottom_rounded,
            title: 'Délai de retrait dépassé',
            message: '${r.reference} · Le créneau de retrait est terminé. La réservation va être clôturée et le montant vous sera crédité après pénalité.',
          ));
        } else {
          items.add(ActivityItem(
            date: r.updatedAt ?? r.createdAt ?? date,
            icon: Icons.qr_code_2_rounded,
            title: 'Réservation confirmée',
            message: '${r.reference} · ${r.productName ?? 'Produit'} ${formatNumber(r.quantityLiters)} L à ${r.stationName ?? 'la station'}. Présentez votre QR code avant ${formatDateTime(r.expiresAt)}.',
          ));
        }
        break;
      case 'COMPLETED':
        items.add(ActivityItem(
          date: r.pickedUpAt ?? date,
          icon: Icons.check_circle_outline_rounded,
          title: 'Retrait validé',
          message: '${r.reference} · ${r.productName ?? 'Produit'} ${formatNumber(r.quantityLiters)} L retirés à ${r.stationName ?? 'la station'}.',
        ));
        break;
      case 'EXPIRED':
        items.add(ActivityItem(
          date: r.expiresAt ?? date,
          icon: Icons.event_busy_outlined,
          title: 'Réservation expirée',
          message: '${r.reference} · Non retirée : pénalité de ${fcfa(r.penaltyAmount ?? 0)}, ${fcfa(r.creditedAmount ?? 0)} crédités sur votre portefeuille.',
        ));
        break;
      case 'CANCELLED':
        items.add(ActivityItem(
          date: r.updatedAt ?? r.createdAt ?? date,
          icon: Icons.cancel_outlined,
          title: 'Réservation annulée',
          message: '${r.reference} · ${r.productName ?? 'Produit'} ${formatNumber(r.quantityLiters)} L à ${r.stationName ?? 'la station'}.',
        ));
        break;
      case 'FAILED':
        items.add(ActivityItem(
          date: r.updatedAt ?? r.createdAt ?? date,
          icon: Icons.error_outline_rounded,
          title: 'Réservation échouée',
          message: '${r.reference} · Le paiement n’a pas été finalisé dans les délais. Aucun montant n’a été débité.',
        ));
        break;
    }
  }

  for (final WalletTransaction tx in transactions) {
    final bool credit = tx.isCredit;
    items.add(ActivityItem(
      date: tx.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0),
      icon: credit ? Icons.south_west_rounded : Icons.north_east_rounded,
      title: walletTxLabel(tx.type),
      message: '${credit ? '+' : '−'} ${fcfa(tx.amount.abs())}${tx.reason == null || tx.reason!.isEmpty ? '' : ' · ${tx.reason}'}',
    ));
  }

  items.sort((a, b) => b.date.compareTo(a.date));
  return items;
}

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<ActivityItem> _items = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final AppState app = context.read<AppState>();
    try {
      final List<Object> results = await Future.wait([app.api.reservations(limit: 30), app.api.walletTransactions(limit: 30)]);
      if (!mounted) return;
      final List<Reservation> reservations = (results[0] as Paged<Reservation>).data;
      final List<WalletTransaction> transactions = (results[1] as Paged<WalletTransaction>).data;
      setState(() {
        _items = buildActivity(reservations, transactions);
        _loading = false;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Activité indisponible pour le moment.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PageTitle(
              icon: Icons.notifications_active_rounded,
              kicker: 'Espace client · Karbur',
              title: 'Notifications',
              subtitle: 'Activité récente de vos réservations et de votre portefeuille',
              actions: [IconButton(tooltip: 'Actualiser', icon: const Icon(Icons.refresh_rounded), onPressed: _load)],
            ),
            Expanded(
              child: _loading && _items.isEmpty
                  ? const LoadingView(label: 'Chargement de votre activité')
                  : _error != null && _items.isEmpty
                      ? ErrorView(message: _error!, onRetry: _load)
                      : RefreshIndicator(
                          color: AppColors.black,
                          onRefresh: _load,
                          child: _items.isEmpty
                              ? ListView(
                                  physics: const AlwaysScrollableScrollPhysics(),
                                  children: const [
                                    SizedBox(height: 60),
                                    EmptyView(
                                      icon: Icons.notifications_none_rounded,
                                      title: 'Aucune notification',
                                      subtitle: 'Vous serez informé ici des confirmations, retraits, expirations et mouvements de votre portefeuille.',
                                    ),
                                  ],
                                )
                              : ListView.separated(
                                  padding: const EdgeInsets.fromLTRB(20, 2, 20, 110),
                                  itemCount: _items.length,
                                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                                  itemBuilder: (BuildContext context, int index) => _ActivityCard(item: _items[index]),
                                ),
                        ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ActivityCard extends StatelessWidget {
  const _ActivityCard({required this.item});
  final ActivityItem item;

  @override
  Widget build(BuildContext context) {
    final bool sage = item.icon == Icons.qr_code_2_rounded || item.icon == Icons.check_circle_outline_rounded || item.icon == Icons.south_west_rounded;
    final bool slate = item.icon == Icons.cancel_outlined;
    final bool blush = item.icon == Icons.event_busy_outlined || item.icon == Icons.error_outline_rounded;
    final Color soft = sage ? AppColors.sageSoft : slate ? AppColors.muted : blush ? AppColors.blushSoft : AppColors.sandSoft;
    final Color line = sage ? AppColors.sageLine : slate ? AppColors.softBorder : blush ? const Color(0xFFEDD2CA) : AppColors.sandLine;
    final Color tone = sage ? AppColors.primary : slate ? AppColors.grey : blush ? const Color(0xFF9A5F52) : const Color(0xFF8A6535);
    return AppCard(
      padding: const EdgeInsets.fromLTRB(14, 13, 14, 13),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(12), border: Border.all(color: line)),
            child: Icon(item.icon, size: 20, color: tone),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(child: Text(item.title, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700))),
                    const SizedBox(width: 8),
                    Text(relativeLabel(item.date), style: const TextStyle(fontSize: 11.5, color: AppColors.grey, fontWeight: FontWeight.w600)),
                  ],
                ),
                const SizedBox(height: 3),
                Text(item.message, style: const TextStyle(fontSize: 12.5, color: AppColors.grey, height: 1.4)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

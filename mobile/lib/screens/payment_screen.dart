import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';
import 'reservation_detail_screen.dart';

class PaymentScreen extends StatefulWidget {
  const PaymentScreen({super.key, required this.reservation});

  final Reservation reservation;

  @override
  State<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends State<PaymentScreen> {
  final String _idempotencyKey = genIdempotencyKey();
  late final TextEditingController _phone;
  String _provider = 'MOCK';
  bool _loading = false;
  String? _error;

  static const List<(String, String, String)> _providers = [
    ('MOCK', 'Mobile Money (simulation)', 'Validation immédiate, aucun débit réel.'),
    ('MTN_MOMO', 'MTN Mobile Money', 'Paiement simulé dans cette version.'),
    ('ORANGE_MONEY', 'Orange Money', 'Paiement simulé dans cette version.'),
  ];

  @override
  void initState() {
    super.initState();
    _phone = TextEditingController(text: context.read<AppState>().user?.phone ?? '');
  }

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _pay() async {
    FocusScope.of(context).unfocus();
    final String phone = normalizePhone(_phone.text);
    if (phone.length < 8) {
      setState(() => _error = 'Saisissez le numéro Mobile Money à débiter.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await context.read<AppState>().api.createPayment(
            reservationId: widget.reservation.id,
            phoneNumber: phone,
            provider: _provider,
            idempotencyKey: _idempotencyKey,
          );
      if (!mounted) return;
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute<void>(builder: (_) => ReservationDetailScreen(reservationId: widget.reservation.id, initial: widget.reservation, justPaid: true)),
        (Route<dynamic> route) => route.isFirst,
      );
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Paiement impossible pour le moment.';
      });
    }
  }

  Future<void> _cancelUnpaid() async {
    final Reservation r = widget.reservation;
    final bool confirmed = await showConfirmDialog(
      context,
      title: 'Annuler la réservation ?',
      message: 'La réservation ${r.reference} sera annulée et la quantité sera libérée. Aucun paiement n’a encore été effectué.',
      confirmLabel: 'Annuler la réservation',
      cancelLabel: 'Retour',
    );
    if (!confirmed || !mounted) return;
    try {
      await context.read<AppState>().api.cancelReservation(r.id, reason: 'Annulation avant paiement');
      if (!mounted) return;
      Navigator.of(context).popUntil((route) => route.isFirst);
      showMessage(context, 'Réservation annulée.');
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = error is ApiException ? error.displayMessage : 'Annulation impossible.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final Reservation r = widget.reservation;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Paiement'),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1, color: AppColors.softBorder)),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
          children: [
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: AppColors.muted,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.black, width: 1.1),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('MONTANT À PAYER', style: TextStyle(color: AppColors.grey, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.6)),
                  const SizedBox(height: 6),
                  Text(fcfa(r.totalAmount), style: const TextStyle(color: AppColors.black, fontSize: 30, fontWeight: FontWeight.w800, letterSpacing: -0.6)),
                  const SizedBox(height: 12),
                  Text(
                    '${r.productName ?? 'Produit'} · ${formatNumber(r.quantityLiters)} L à ${formatNumber(r.unitPrice)} FCFA/L',
                    style: const TextStyle(color: AppColors.ink, fontSize: 13, fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 3),
                  Text('${r.stationName ?? 'Station'} · Réf. ${r.reference}', style: const TextStyle(color: AppColors.grey, fontSize: 12.5)),
                  if (vehicleSummary(r.vehicleType, r.vehicleLabel).isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text('Engin : ${vehicleSummary(r.vehicleType, r.vehicleLabel)}', style: const TextStyle(color: AppColors.ink, fontSize: 12.5, fontWeight: FontWeight.w700)),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 12),
            const InfoBanner(icon: Icons.lock_outline_rounded, text: 'Le montant est fixé par la réservation et ne peut pas être modifié.'),
            const SizedBox(height: 22),
            SectionHeader(title: 'Moyen de paiement', icon: Icons.account_balance_wallet_outlined, subtitle: 'Choisissez votre opérateur Mobile Money'),
            const SizedBox(height: 10),
            for (final (String value, String label, String subtitle) in _providers) ...[
              _ProviderTile(
                label: label,
                subtitle: subtitle,
                selected: _provider == value,
                onTap: _loading ? null : () => setState(() => _provider = value),
              ),
              const SizedBox(height: 8),
            ],
            const SizedBox(height: 12),
            SectionHeader(title: 'Numéro Mobile Money', icon: Icons.phone_iphone_rounded, subtitle: 'Le numéro qui sera débité'),
            const SizedBox(height: 10),
            TextField(
              controller: _phone,
              keyboardType: TextInputType.phone,
              enabled: !_loading,
              decoration: const InputDecoration(prefixIcon: Icon(Icons.phone_iphone_rounded, size: 20, color: AppColors.grey), hintText: '+229 97 00 00 03'),
            ),
            if (_error != null) ...[const SizedBox(height: 14), InfoBanner(text: _error!, icon: Icons.error_outline_rounded)],
            const SizedBox(height: 14),
            const InfoBanner(
              text: 'Version de démonstration : le paiement est validé immédiatement et aucun montant réel n’est débité. Le branchement d’un prestataire réel se fait sans modifier l’application.',
            ),
            const SizedBox(height: 18),
            AppButton(
              label: 'Payer ${fcfa(r.totalAmount)}',
              icon: Icons.lock_rounded,
              onPressed: _loading ? null : _pay,
              loading: _loading,
            ),
            const SizedBox(height: 12),
            AppButton(
              label: 'Annuler la réservation',
              outlined: true,
              onPressed: _loading ? null : _cancelUnpaid,
            ),
          ],
        ),
      ),
    );
  }
}

class _ProviderTile extends StatelessWidget {
  const _ProviderTile({required this.label, required this.subtitle, required this.selected, required this.onTap});
  final String label;
  final String subtitle;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      onTap: onTap,
      borderColor: selected ? AppColors.black : AppColors.softBorder,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      child: Row(
        children: [
          Container(
            width: 20,
            height: 20,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: selected ? AppColors.black : Colors.white,
              border: Border.all(color: selected ? AppColors.black : AppColors.border, width: 1.6),
            ),
            child: selected ? const Icon(Icons.check_rounded, size: 13, color: Colors.white) : null,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                const SizedBox(height: 2),
                Text(subtitle, style: const TextStyle(fontSize: 12, color: AppColors.grey)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

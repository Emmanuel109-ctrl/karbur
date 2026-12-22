import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';
import 'payment_screen.dart';

class ReservationDetailScreen extends StatefulWidget {
  const ReservationDetailScreen({super.key, required this.reservationId, this.initial, this.justPaid = false});

  final String reservationId;
  final Reservation? initial;
  final bool justPaid;

  @override
  State<ReservationDetailScreen> createState() => _ReservationDetailScreenState();
}

class _ReservationDetailScreenState extends State<ReservationDetailScreen> {
  Reservation? _reservation;
  QrData? _qr;
  bool _loading = true;
  bool _loadingQr = false;
  bool _busy = false;
  String? _error;
  String? _qrError;
  String? _actionError;
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    _reservation = widget.initial;
    _load(showSpinner: widget.initial == null);
    _poll = Timer.periodic(const Duration(seconds: 12), (_) => _load(showSpinner: false));
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }

  Future<void> _load({bool showSpinner = true}) async {
    if (showSpinner && mounted) setState(() => _loading = true);
    try {
      final Reservation reservation = await context.read<AppState>().api.reservation(widget.reservationId);
      if (!mounted) return;
      final bool needsQr = reservation.isConfirmed && !reservation.isExpiredByTime;
      setState(() {
        _reservation = reservation;
        _loading = false;
        _error = null;
        if (!needsQr) {
          _qr = null;
          _qrError = null;
        }
      });
      if (needsQr && (_qr == null || _qr!.expiresAt != reservation.expiresAt)) {
        await _loadQr();
      }
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        if (_reservation == null) {
          _error = error is ApiException ? error.displayMessage : 'Réservation introuvable.';
        }
      });
    }
  }

  Future<void> _loadQr() async {
    if (mounted) {
      setState(() {
        _loadingQr = true;
        _qrError = null;
      });
    }
    try {
      final QrData qr = await context.read<AppState>().api.reservationQr(widget.reservationId);
      if (!mounted) return;
      setState(() {
        _qr = qr;
        _loadingQr = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loadingQr = false;
        _qrError = error is ApiException ? error.displayMessage : 'QR code indisponible.';
      });
    }
  }

  Future<void> _cancel() async {
    final Reservation? current = _reservation;
    if (current == null) return;
    final bool wasConfirmed = current.isConfirmed;
    final String message = wasConfirmed
        ? 'La réservation ${current.reference} sera annulée et la quantité sera libérée. Le montant de ${fcfa(current.totalAmount)} sera crédité sur votre portefeuille.'
        : 'La réservation ${current.reference} sera annulée et la quantité sera libérée. Aucun montant n’a été débité.';
    final bool confirmed = await showConfirmDialog(
      context,
      title: 'Annuler la réservation ?',
      message: message,
      confirmLabel: 'Annuler la réservation',
      cancelLabel: 'Retour',
    );
    if (!confirmed || !mounted) return;
    setState(() {
      _busy = true;
      _actionError = null;
    });
    try {
      final Reservation updated = await context.read<AppState>().api.cancelReservation(current.id, reason: 'Annulation par le client');
      if (!mounted) return;
      setState(() {
        _reservation = updated;
        _qr = null;
        _busy = false;
      });
      showMessage(context, wasConfirmed ? 'Réservation annulée. ${fcfa(current.totalAmount)} crédités sur votre portefeuille.' : 'Réservation annulée.');
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _actionError = error is ApiException ? error.displayMessage : 'Annulation impossible.';
      });
    }
  }

  Future<void> _payNow() async {
    final Reservation? current = _reservation;
    if (current == null) return;
    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => PaymentScreen(reservation: current)));
    if (mounted) _load(showSpinner: false);
  }

  @override
  Widget build(BuildContext context) {
    final Reservation? r = _reservation;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Réservation'),
        actions: [
          IconButton(tooltip: 'Actualiser', icon: const Icon(Icons.refresh_rounded), onPressed: () => _load(showSpinner: false)),
        ],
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
                            Text('Référence', style: Theme.of(context).textTheme.labelSmall),
                            const SizedBox(height: 2),
                            Text(r.reference, style: Theme.of(context).textTheme.titleLarge),
                          ],
                        ),
                      ),
                      StatusChip(status: r.status),
                    ],
                  ),
                  const SizedBox(height: 14),
                  ..._buildStatusSection(r),
                  if (_actionError != null) ...[
                    const SizedBox(height: 12),
                    InfoBanner(text: _actionError!, icon: Icons.error_outline_rounded),
                  ],
                  const SizedBox(height: 20),
                  SectionHeader(title: 'Détails', icon: Icons.receipt_long_outlined),
                  const SizedBox(height: 10),
                  AppCard(
                    child: Column(
                      children: [
                        DetailRow(label: 'Station', value: r.stationName ?? '—'),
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

  List<Widget> _buildStatusSection(Reservation r) {
    switch (r.status) {
      case 'PENDING_PAYMENT':
        return [
          const InfoBanner(
            icon: Icons.lock_clock_outlined,
            text: 'Votre réservation est enregistrée mais pas encore payée. Finalisez le paiement pour recevoir votre QR code de retrait.',
          ),
          const SizedBox(height: 10),
          _CountdownBanner(deadline: r.expiresAt, prefix: 'À payer dans'),
          const SizedBox(height: 16),
          AppButton(label: 'Payer maintenant · ${fcfa(r.totalAmount)}', icon: Icons.lock_rounded, onPressed: _busy ? null : _payNow),
          const SizedBox(height: 10),
          AppButton(label: 'Annuler la réservation', outlined: true, onPressed: _busy ? null : _cancel, loading: _busy),
        ];
      case 'CONFIRMED':
        if (r.isExpiredByTime) {
          return const [
            InfoBanner(
              icon: Icons.hourglass_bottom_rounded,
              text: 'Le délai de retrait est dépassé. La réservation va être clôturée automatiquement dans quelques instants.',
            ),
          ];
        }
        return [
          if (widget.justPaid) ...[
            const _SuccessBanner(title: 'Paiement confirmé', message: 'Votre réservation est confirmée. Présentez le QR code ci-dessous à l’agent de la station.'),
            const SizedBox(height: 14),
          ],
          _QrPanel(
            qr: _qr,
            loading: _loadingQr,
            error: _qrError,
            reference: r.reference,
            onRetry: _loadQr,
          ),
          const SizedBox(height: 12),
          _CountdownBanner(deadline: r.expiresAt, prefix: 'Retrait possible encore'),
          const SizedBox(height: 10),
          Text(
            'Présentez ce code à l’agent avant le ${formatDateTime(r.expiresAt)} (retrait prévu à ${formatTime(r.pickupAt)}, soit 30 minutes de grâce).',
            style: Theme.of(context).textTheme.bodySmall,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),
          AppButton(label: 'Annuler la réservation', outlined: true, onPressed: _busy ? null : _cancel, loading: _busy),
        ];
      case 'COMPLETED':
        return [
          _SuccessBanner(
            title: 'Carburant retiré',
            message: 'Retrait validé le ${formatDateTime(r.pickedUpAt)}. Merci d’avoir utilisé Karbur.',
          ),
        ];
      case 'EXPIRED':
        final int penalty = r.penaltyAmount ?? 0;
        final int credited = r.creditedAmount ?? (r.totalAmount - penalty);
        return [
          AppCard(
            color: AppColors.muted,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.event_busy_outlined, size: 19, color: AppColors.black),
                    const SizedBox(width: 8),
                    Text('Réservation non retirée', style: Theme.of(context).textTheme.titleMedium),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'Le créneau de retrait et le délai de grâce sont dépassés. Conformément aux conditions, une pénalité de non-présentation est retenue pour la station et le reste est crédité sur votre portefeuille.',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
                const SizedBox(height: 10),
                const Divider(),
                DetailRow(label: 'Pénalité de non-présentation', value: fcfa(penalty)),
                DetailRow(label: 'Crédité sur votre portefeuille', value: fcfa(credited), emphasize: true),
              ],
            ),
          ),
        ];
      case 'CANCELLED':
        return const [
          InfoBanner(
            icon: Icons.cancel_outlined,
            text: 'Cette réservation a été annulée. Si elle avait été payée, son montant a été crédité sur votre portefeuille.',
          ),
        ];
      case 'FAILED':
        return const [
          InfoBanner(
            icon: Icons.error_outline_rounded,
            text: 'Cette réservation n’a pas été payée dans les délais et a été clôturée. Aucun montant n’a été débité.',
          ),
        ];
      default:
        return const [];
    }
  }
}

class _CountdownBanner extends StatelessWidget {
  const _CountdownBanner({required this.deadline, required this.prefix});
  final DateTime? deadline;
  final String prefix;

  @override
  Widget build(BuildContext context) {
    if (deadline == null) return const SizedBox.shrink();
    return _CountdownText(deadline: deadline!, prefix: prefix);
  }
}

class _CountdownText extends StatefulWidget {
  const _CountdownText({required this.deadline, required this.prefix});
  final DateTime deadline;
  final String prefix;

  @override
  State<_CountdownText> createState() => _CountdownTextState();
}

class _CountdownTextState extends State<_CountdownText> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bool late = !widget.deadline.isAfter(DateTime.now());
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(color: AppColors.lightGrey, borderRadius: BorderRadius.circular(10)),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(late ? Icons.hourglass_bottom_rounded : Icons.timer_outlined, size: 17, color: AppColors.black),
          const SizedBox(width: 7),
          Flexible(
            child: Text(
              late ? '${widget.prefix} : délai écoulé' : '${widget.prefix} ${remainingLabel(widget.deadline)}',
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.black),
              textAlign: TextAlign.center,
            ),
          ),
        ],
      ),
    );
  }
}

class _SuccessBanner extends StatelessWidget {
  const _SuccessBanner({required this.title, required this.message});
  final String title;
  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.muted,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.black, width: 1.1),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.check_circle_rounded, color: AppColors.black, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(color: AppColors.black, fontSize: 14.5, fontWeight: FontWeight.w800)),
                const SizedBox(height: 2),
                Text(message, style: const TextStyle(color: AppColors.ink, fontSize: 12.5, height: 1.35)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _QrPanel extends StatelessWidget {
  const _QrPanel({required this.qr, required this.loading, required this.error, required this.reference, required this.onRetry});
  final QrData? qr;
  final bool loading;
  final String? error;
  final String reference;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    Widget body;
    if (loading && qr == null) {
      body = const SizedBox(width: 220, height: 220, child: Center(child: CircularProgressIndicator(strokeWidth: 2.4)));
    } else if (error != null && qr == null) {
      body = SizedBox(
        width: 220,
        height: 220,
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(error!, textAlign: TextAlign.center, style: const TextStyle(fontSize: 12.5, color: AppColors.grey)),
              const SizedBox(height: 8),
              TextButton(onPressed: onRetry, child: const Text('Réessayer')),
            ],
          ),
        ),
      );
    } else if (qr == null) {
      body = const SizedBox(width: 220, height: 220, child: Center(child: Text('QR code indisponible', style: TextStyle(color: AppColors.grey))));
    } else {
      body = QrImageView(
        data: qr!.payload,
        version: QrVersions.auto,
        size: 220,
        backgroundColor: Colors.white,
        gapless: true,
        eyeStyle: const QrEyeStyle(eyeShape: QrEyeShape.square, color: AppColors.black),
        dataModuleStyle: const QrDataModuleStyle(dataModuleShape: QrDataModuleShape.square, color: AppColors.black),
      );
    }

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 14),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.black, width: 1.2)),
      child: Column(
        children: [
          body,
          const SizedBox(height: 10),
          Text('CODE DE RETRAIT', style: Theme.of(context).textTheme.labelSmall),
          const SizedBox(height: 2),
          Text(reference, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, letterSpacing: 0.4, color: AppColors.black)),
          const SizedBox(height: 2),
          const Text('À présenter à l’agent de la station', style: TextStyle(fontSize: 12, color: AppColors.grey)),
        ],
      ),
    );
  }
}

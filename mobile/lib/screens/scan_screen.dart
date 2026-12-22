import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';

class ScanScreen extends StatefulWidget {
  const ScanScreen({super.key, this.embedded = false});

  final bool embedded;

  @override
  State<ScanScreen> createState() => _ScanScreenState();
}

class _ScanScreenState extends State<ScanScreen> {
  final MobileScannerController _controller = MobileScannerController(
    formats: const [BarcodeFormat.qrCode],
    detectionSpeed: DetectionSpeed.noDuplicates,
  );
  final TextEditingController _manual = TextEditingController();

  bool _busy = false;
  String? _error;
  Reservation? _success;
  String? _lastRaw;
  DateTime _lastScanAt = DateTime.fromMillisecondsSinceEpoch(0);

  @override
  void dispose() {
    _controller.dispose();
    _manual.dispose();
    super.dispose();
  }

  Future<void> _onDetect(BarcodeCapture capture) async {
    for (final Barcode barcode in capture.barcodes) {
      final String? raw = barcode.rawValue;
      if (raw == null || raw.trim().isEmpty) continue;
      final DateTime now = DateTime.now();
      if (raw == _lastRaw && now.difference(_lastScanAt) < const Duration(seconds: 4)) return;
      _lastRaw = raw;
      _lastScanAt = now;
      await _validate(raw);
      return;
    }
  }

  Future<void> _validate(String raw) async {
    final String text = raw.trim();
    if (text.isEmpty || _busy) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
      _success = null;
    });
    final ApiClient api = context.read<AppState>().api;
    try {
      Reservation result;
      final QrContent? content = parseQrPayload(text);
      if (content != null) {
        result = await api.validateReservation(content.reservationId, content.qrToken);
      } else {
        // Le texte est peut-etre uniquement le jeton de retrait : on le rapproche des reservations confirmees de la station.
        final Paged<Reservation> page = await api.reservations(status: 'CONFIRMED', limit: 50);
        Reservation? matched;
        for (final Reservation r in page.data) {
          if (r.qrToken != null && r.qrToken == text) {
            matched = r;
            break;
          }
        }
        if (matched == null) {
          throw ApiException(409, 'INVALID_QR_CODE', 'QR code non reconnu. Vérifiez qu’il s’agit bien d’un code de retrait de votre station.');
        }
        result = await api.validateReservation(matched.id, text);
      }
      if (!mounted) return;
      setState(() {
        _busy = false;
        _success = result;
        _manual.clear();
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = error is ApiException ? error.displayMessage : 'Validation impossible pour le moment.';
      });
    }
  }

  void _reset() {
    setState(() {
      _success = null;
      _error = null;
      _lastRaw = null;
      _lastScanAt = DateTime.fromMillisecondsSinceEpoch(0);
    });
  }

  @override
  Widget build(BuildContext context) {
    final Widget content = ListView(
      padding: EdgeInsets.fromLTRB(20, widget.embedded ? 0 : 16, 20, 32),
      children: [
        if (widget.embedded)
          Padding(
            padding: const EdgeInsets.only(top: 14, bottom: 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Valider un retrait', style: Theme.of(context).textTheme.headlineSmall),
                const SizedBox(height: 3),
                Text('Scannez le QR code présenté par le client pour confirmer le retrait.', style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
          ),
        if (_success != null) ...[
          _SuccessCard(reservation: _success!, onReset: _reset),
          const SizedBox(height: 18),
        ],
        ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: Container(
            height: 300,
            color: AppColors.black,
            child: Stack(
              fit: StackFit.expand,
              children: [
                MobileScanner(
                  controller: _controller,
                  onDetect: _onDetect,
                  errorBuilder: (BuildContext context, MobileScannerException error) {
                    return Center(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.qr_code_scanner_rounded, size: 42, color: Colors.white),
                            const SizedBox(height: 12),
                            const Text('Caméra indisponible', style: TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 6),
                            Text(
                              error.errorCode == MobileScannerErrorCode.permissionDenied
                                  ? 'Autorisez l’accès à la caméra dans les réglages du téléphone, ou utilisez la saisie manuelle du code ci-dessous.'
                                  : 'La caméra n’est pas disponible pour le moment. Utilisez la saisie manuelle du code ci-dessous.',
                              textAlign: TextAlign.center,
                              style: const TextStyle(color: Color(0xFFCFCFCF), fontSize: 12.5, height: 1.35),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
                IgnorePointer(
                  child: Center(
                    child: Container(
                      width: 196,
                      height: 196,
                      decoration: BoxDecoration(
                        border: Border.all(color: Colors.white, width: 2.5),
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                  ),
                ),
                if (_busy)
                  Container(
                    color: const Color(0x99000000),
                    child: const Center(child: CircularProgressIndicator(color: Colors.white)),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        if (_error != null) ...[
          InfoBanner(text: _error!, icon: Icons.error_outline_rounded),
          const SizedBox(height: 14),
        ],
        const InfoBanner(
          text: 'Le retrait n’est validé que pour une réservation confirmée et payée, avant la fin du délai de grâce. Un QR code déjà utilisé ou expiré est refusé.',
        ),
        const SizedBox(height: 22),
        SectionHeader(title: 'Saisie manuelle', icon: Icons.keyboard_alt_outlined, subtitle: 'Collez le contenu du QR code ou le code de retrait si la caméra n’est pas disponible'),
        const SizedBox(height: 10),
        TextField(
          controller: _manual,
          maxLines: 2,
          minLines: 1,
          decoration: const InputDecoration(hintText: 'Contenu du QR code ou jeton de retrait'),
        ),
        const SizedBox(height: 10),
        AppButton(
          label: 'Valider le code',
          icon: Icons.verified_outlined,
          onPressed: _busy ? null : () => _validate(_manual.text),
          loading: _busy,
        ),
      ],
    );

    if (widget.embedded) {
      return Scaffold(body: SafeArea(bottom: false, child: content));
    }
    return Scaffold(
      appBar: appBarFor(context, 'Scanner un retrait'),
      body: SafeArea(child: content),
    );
  }
}

class _SuccessCard extends StatelessWidget {
  const _SuccessCard({required this.reservation, required this.onReset});
  final Reservation reservation;
  final VoidCallback onReset;

  @override
  Widget build(BuildContext context) {
    final Reservation r = reservation;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.muted,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.black, width: 1.1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.check_circle_rounded, color: AppColors.black, size: 24),
              const SizedBox(width: 9),
              const Expanded(child: Text('Retrait validé', style: TextStyle(color: AppColors.black, fontSize: 17, fontWeight: FontWeight.w800))),
              Text(r.reference, style: const TextStyle(color: AppColors.grey, fontSize: 12, fontWeight: FontWeight.w700)),
            ],
          ),
          const SizedBox(height: 12),
          Text('${r.productName ?? 'Produit'} · ${formatNumber(r.quantityLiters)} L', style: const TextStyle(color: AppColors.ink, fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 3),
          Text('Station ${r.stationName ?? ''} · Montant ${fcfa(r.totalAmount)}', style: const TextStyle(color: AppColors.grey, fontSize: 12.5)),
          if (vehicleSummary(r.vehicleType, r.vehicleLabel).isNotEmpty) ...[
            const SizedBox(height: 3),
            Text('Engin : ${vehicleSummary(r.vehicleType, r.vehicleLabel)}', style: const TextStyle(color: AppColors.ink, fontSize: 12.5, fontWeight: FontWeight.w700)),
          ],
          const SizedBox(height: 14),
          SizedBox(
            width: double.infinity,
            height: 42,
            child: OutlinedButton(
              style: OutlinedButton.styleFrom(foregroundColor: AppColors.black, side: const BorderSide(color: AppColors.black, width: 1.1)),
              onPressed: onReset,
              child: const Text('Scanner un autre code'),
            ),
          ),
        ],
      ),
    );
  }
}

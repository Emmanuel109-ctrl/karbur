import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';
import 'payment_screen.dart';

class ReserveScreen extends StatefulWidget {
  const ReserveScreen({super.key, required this.station, required this.product});

  final Station station;
  final StationProduct product;

  @override
  State<ReserveScreen> createState() => _ReserveScreenState();
}

class _ReserveScreenState extends State<ReserveScreen> {
  late final TextEditingController _quantity;
  late final TextEditingController _vehicleLabel;
  final String _idempotencyKey = genIdempotencyKey();
  int _presetMinutes = 30;
  DateTime? _customPickup;
  String? _vehicleType;
  bool _loading = false;
  String? _error;

  double get _maxQuantity {
    final double stock = widget.product.availableLiters.floorToDouble();
    return stock < 200 ? stock : 200;
  }

  @override
  void initState() {
    super.initState();
    final double initial = _maxQuantity >= 10 ? 10 : (_maxQuantity >= 1 ? _maxQuantity : 1);
    _quantity = TextEditingController(text: initial.round().toString());
    final User? user = context.read<AppState>().user;
    _vehicleType = user?.vehicleType;
    _vehicleLabel = TextEditingController(text: user?.vehicleLabel ?? user?.vehicle ?? '');
  }

  @override
  void dispose() {
    _quantity.dispose();
    _vehicleLabel.dispose();
    super.dispose();
  }

  double? get _parsedQuantity {
    final double? value = double.tryParse(_quantity.text.trim().replaceAll(',', '.'));
    if (value == null) return null;
    return value;
  }

  int get _total {
    final double qty = _parsedQuantity ?? 0;
    return (widget.product.price * qty).round();
  }

  DateTime get _pickupAt {
    if (_presetMinutes == -1 && _customPickup != null) return _customPickup!;
    final DateTime base = DateTime.now().add(Duration(minutes: _presetMinutes));
    return DateTime(base.year, base.month, base.day, base.hour, base.minute);
  }

  Future<void> _pickCustomTime() async {
    final DateTime now = DateTime.now();
    final DateTime initial = _customPickup ?? now.add(const Duration(minutes: 30));
    final DateTime? date = await showDatePicker(
      context: context,
      initialDate: initial.isBefore(now) ? now : initial,
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: now.add(const Duration(days: 7)),
      helpText: 'Choisir le jour de retrait',
    );
    if (date == null || !mounted) return;
    final TimeOfDay? time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(initial),
      helpText: 'Choisir l’heure de retrait',
    );
    if (time == null || !mounted) return;
    final DateTime picked = DateTime(date.year, date.month, date.day, time.hour, time.minute);
    if (picked.isBefore(DateTime.now())) {
      setState(() => _error = 'Choisissez un créneau de retrait à venir.');
      return;
    }
    if (picked.isAfter(DateTime.now().add(const Duration(days: 7)))) {
      setState(() => _error = 'Le créneau de retrait doit être prévu dans les 7 prochains jours.');
      return;
    }
    setState(() {
      _presetMinutes = -1;
      _customPickup = picked;
      _error = null;
    });
  }

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    final double? qty = _parsedQuantity;
    if (qty == null || qty < 1) {
      setState(() => _error = 'Saisissez une quantité d’au moins 1 litre.');
      return;
    }
    if (qty > 200) {
      setState(() => _error = 'La quantité maximale par réservation est de 200 litres.');
      return;
    }
    if (qty > widget.product.availableLiters) {
      setState(() => _error = 'La quantité demandée dépasse le stock réservable (${formatNumber(widget.product.availableLiters)} L).');
      return;
    }
    final DateTime pickupAt = _pickupAt;
    if (pickupAt.isBefore(DateTime.now())) {
      setState(() => _error = 'L’heure de retrait choisie est déjà passée.');
      return;
    }
    if (_vehicleType == null) {
      setState(() => _error = 'Précisez le type d’engin concerné par le retrait.');
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final Reservation reservation = await context.read<AppState>().api.createReservation(
            stationId: widget.station.id,
            productId: widget.product.productId,
            quantityLiters: qty,
            pickupAt: pickupAt,
            idempotencyKey: _idempotencyKey,
            vehicleType: _vehicleType,
            vehicleLabel: _vehicleLabel.text.trim(),
          );
      if (!mounted) return;
      await Navigator.of(context).pushReplacement(MaterialPageRoute<void>(
        builder: (_) => PaymentScreen(reservation: reservation),
      ));
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Réservation impossible pour le moment.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final TextTheme text = Theme.of(context).textTheme;
    final StationProduct product = widget.product;
    final double? qty = _parsedQuantity;
    final DateTime pickupAt = _pickupAt;
    final List<int> presets = [5, 10, 20, 30, 50].where((value) => value <= _maxQuantity).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Réserver'),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1, color: AppColors.softBorder)),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
          children: [
            AppCard(
              borderColor: AppColors.sageLine,
              child: Row(
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF2F5D4D), Color(0xFF477864)]),
                      borderRadius: BorderRadius.circular(13),
                      boxShadow: [BoxShadow(color: AppColors.primary.withValues(alpha: 0.22), blurRadius: 12, offset: const Offset(0, 5))],
                    ),
                    child: const Icon(Icons.local_gas_station_rounded, size: 22, color: Colors.white),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(widget.station.name, style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                        const SizedBox(height: 3),
                        Text('${product.name} · ${formatNumber(product.price)} FCFA / ${product.unit}', style: text.bodySmall?.copyWith(fontWeight: FontWeight.w700, color: AppColors.primary)),
                        Text('Stock réservable : ${formatNumber(product.availableLiters)} ${product.unit}', style: text.bodySmall),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 22),
            SectionHeader(title: 'Quantité', icon: Icons.water_drop_outlined, subtitle: 'Entre 1 et ${formatNumber(_maxQuantity)} litres'),
            const SizedBox(height: 10),
            TextField(
              controller: _quantity,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]'))],
              onChanged: (_) => setState(() => _error = null),
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
              decoration: const InputDecoration(suffixText: 'litres', hintText: '10'),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final int value in presets)
                  AppChoiceChip(
                    label: '$value L',
                    selected: qty != null && (qty - value).abs() < 0.001,
                    onTap: () => setState(() {
                      _quantity.text = '$value';
                      _error = null;
                    }),
                  ),
              ],
            ),
            const SizedBox(height: 22),
            const SectionHeader(title: 'Engin concerné', icon: Icons.two_wheeler_rounded, subtitle: 'Quel engin serez-vous venu ravitailler ?'),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _vehicleType,
              isExpanded: true,
              decoration: const InputDecoration(labelText: "Type d'engin", prefixIcon: Icon(Icons.two_wheeler_outlined, size: 20, color: AppColors.grey)),
              hint: const Text('Choisir le type d’engin'),
              items: [
                for (final MapEntry<String, String> entry in kVehicleTypeLabels.entries)
                  DropdownMenuItem<String>(value: entry.key, child: Text(entry.value)),
              ],
              onChanged: _loading ? null : (String? value) => setState(() {
                _vehicleType = value;
                _error = null;
              }),
            ),
            if (_vehicleType != null) ...[
              const SizedBox(height: 10),
              TextField(
                controller: _vehicleLabel,
                enabled: !_loading,
                textCapitalization: TextCapitalization.sentences,
                decoration: const InputDecoration(labelText: 'Modèle, plaque ou description (facultatif)', hintText: 'Ex. : Toyota Corolla — 1234 AB'),
              ),
            ],
            const SizedBox(height: 22),
            const SectionHeader(title: 'Créneau de retrait', icon: Icons.schedule_rounded, subtitle: 'Quand passerez-vous à la station ?'),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final (int minutes, String label) in const [(15, 'Dans 15 min'), (30, 'Dans 30 min'), (60, 'Dans 1 h'), (120, 'Dans 2 h')])
                  AppChoiceChip(
                    label: label,
                    selected: _presetMinutes == minutes,
                    onTap: () => setState(() {
                      _presetMinutes = minutes;
                      _customPickup = null;
                      _error = null;
                    }),
                  ),
                AppChoiceChip(
                  label: _presetMinutes == -1 && _customPickup != null ? formatShortDateTime(_customPickup) : 'Autre créneau',
                  icon: Icons.calendar_month_outlined,
                  selected: _presetMinutes == -1,
                  onTap: _pickCustomTime,
                ),
              ],
            ),
            const SizedBox(height: 22),
            AppCard(
              color: AppColors.sageSoft,
              borderColor: AppColors.sageLine,
              child: Column(
                children: [
                  DetailRow(label: 'Prix unitaire', value: '${formatNumber(product.price)} FCFA / ${product.unit}'),
                  DetailRow(label: 'Quantité', value: '${qty == null ? '—' : formatNumber(qty)} ${product.unit}'),
                  DetailRow(
                    label: 'Engin',
                    value: _vehicleType == null ? 'À préciser' : vehicleSummary(_vehicleType, _vehicleLabel.text),
                  ),
                  const Divider(),
                  DetailRow(label: 'Total à payer', value: fcfa(_total), emphasize: true),
                  const SizedBox(height: 4),
                  DetailRow(label: 'Retrait prévu', value: formatDateTime(pickupAt)),
                  DetailRow(label: 'Valable jusqu’à', value: formatDateTime(pickupAt.add(const Duration(minutes: 30)))),
                ],
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 14),
              InfoBanner(text: _error!, icon: Icons.error_outline_rounded),
            ],
            const SizedBox(height: 14),
            const InfoBanner(
              text: 'Le prix est figé dès la réservation. Le paiement se fait à l’étape suivante. Sans retrait avant la fin de validité, une pénalité de non-présentation s’applique.',
            ),
            const SizedBox(height: 18),
            AppButton(label: 'Réserver et payer', icon: Icons.arrow_forward_rounded, onPressed: _loading ? null : _submit, loading: _loading),
          ],
        ),
      ),
    );
  }
}

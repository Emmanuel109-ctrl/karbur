import 'dart:convert';
import 'dart:math';

String _two(int value) => value.toString().padLeft(2, '0');

/// 16/12/2026 à 18:30
String formatDateTime(DateTime? date) {
  if (date == null) return '—';
  final DateTime local = date.toLocal();
  return '${_two(local.day)}/${_two(local.month)}/${local.year} à ${_two(local.hour)}:${_two(local.minute)}';
}

/// 18:30
String formatTime(DateTime? date) {
  if (date == null) return '—';
  final DateTime local = date.toLocal();
  return '${_two(local.hour)}:${_two(local.minute)}';
}

/// 16/12/2026
String formatDay(DateTime? date) {
  if (date == null) return '—';
  final DateTime local = date.toLocal();
  return '${_two(local.day)}/${_two(local.month)}/${local.year}';
}

/// 16 déc. à 18:30
String formatShortDateTime(DateTime? date) {
  if (date == null) return '—';
  final DateTime local = date.toLocal();
  return '${local.day} ${_monthShort(local.month)} à ${_two(local.hour)}:${_two(local.minute)}';
}

String _monthShort(int month) {
  const List<String> months = [
    'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
    'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
  ];
  return months[month - 1];
}

String formatNumber(num value) {
  final bool negative = value < 0;
  final String raw = value.abs().round().toString();
  final StringBuffer buffer = StringBuffer();
  for (int i = 0; i < raw.length; i++) {
    if (i > 0 && (raw.length - i) % 3 == 0) buffer.write(' ');
    buffer.write(raw[i]);
  }
  return '${negative ? '-' : ''}$buffer';
}

/// 16 800 FCFA
String fcfa(num value) => '${formatNumber(value)} FCFA';

/// 840 FCFA/L
String fcfaUnit(num value, {String unit = 'L'}) => '${formatNumber(value)} FCFA/$unit';

String relativeLabel(DateTime? date) {
  if (date == null) return '';
  final DateTime local = date.toLocal();
  final Duration diff = DateTime.now().difference(local);
  if (diff.inSeconds < 45) return "À l'instant";
  if (diff.inMinutes < 60) return 'Il y a ${diff.inMinutes} min';
  if (diff.inHours < 24 && local.day == DateTime.now().day) return 'Il y a ${diff.inHours} h';
  if (diff.inDays == 1) return 'Hier à ${formatTime(local)}';
  if (diff.inDays < 7) return 'Il y a ${diff.inDays} jours';
  return formatShortDateTime(local);
}

/// Durée restante lisible : « 25 min », « 1 h 05 », « moins d'une minute ».
String remainingLabel(DateTime deadline) {
  final Duration diff = deadline.difference(DateTime.now());
  if (diff.isNegative) return 'Délai dépassé';
  if (diff.inMinutes < 1) return "Moins d'une minute";
  final int hours = diff.inHours;
  final int minutes = diff.inMinutes % 60;
  if (hours == 0) return '$minutes min';
  return '$hours h ${_two(minutes)}';
}

String normalizePhone(String raw) => raw.replaceAll(RegExp(r'[\s.\-()]'), '');

String genIdempotencyKey() {
  final Random random = Random.secure();
  final StringBuffer buffer = StringBuffer();
  for (int i = 0; i < 32; i++) {
    buffer.write(random.nextInt(16).toRadixString(16));
  }
  return buffer.toString();
}

String initialsOf(String? name) {
  final String value = (name ?? '').trim();
  if (value.isEmpty) return '?';
  final List<String> parts = value.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
  if (parts.length == 1) return parts.first.substring(0, min(2, parts.first.length)).toUpperCase();
  return (parts.first[0] + parts.last[0]).toUpperCase();
}

/// Contenu du QR de retrait : { reservationId, reference, qrToken }.
class QrContent {
  const QrContent({required this.reservationId, required this.qrToken, this.reference});
  final String reservationId;
  final String qrToken;
  final String? reference;
}

QrContent? parseQrPayload(String raw) {
  try {
    final dynamic decoded = jsonDecode(raw.trim());
    if (decoded is Map && decoded['qrToken'] is String && decoded['reservationId'] is String) {
      return QrContent(
        reservationId: decoded['reservationId'] as String,
        qrToken: decoded['qrToken'] as String,
        reference: decoded['reference']?.toString(),
      );
    }
  } catch (_) {
    // Pas du JSON : le texte est peut-etre directement le jeton de retrait.
  }
  return null;
}

String roleLabel(String? role) {
  switch (role) {
    case 'AGENT':
      return 'Agent de station';
    case 'ADMIN':
      return 'Administrateur';
    default:
      return 'Client';
  }
}

String reservationStatusLabel(String status) {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 'À payer';
    case 'CONFIRMED':
      return 'Confirmée';
    case 'COMPLETED':
      return 'Retirée';
    case 'CANCELLED':
      return 'Annulée';
    case 'EXPIRED':
      return 'Expirée';
    case 'FAILED':
      return 'Échouée';
    default:
      return status;
  }
}

String walletTxLabel(String type) {
  switch (type) {
    case 'CREDIT_NO_SHOW':
      return 'Crédit réservation non retirée';
    case 'CREDIT_REFUND':
      return 'Crédit annulation / remboursement';
    case 'DEBIT_REFUND':
      return 'Demande de remboursement';
    default:
      return 'Mouvement';
  }
}

String reportTypeLabel(String type) {
  switch (type) {
    case 'PRICE':
      return 'Prix';
    case 'AVAILABILITY':
      return 'Disponibilité';
    default:
      return 'Autre';
  }
}

String providerLabel(String provider) {
  switch (provider) {
    case 'MTN_MOMO':
      return 'MTN Mobile Money';
    case 'ORANGE_MONEY':
      return 'Orange Money';
    default:
      return 'Mobile Money';
  }
}

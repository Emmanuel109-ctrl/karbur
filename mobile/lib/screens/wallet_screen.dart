import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';

class WalletScreen extends StatefulWidget {
  const WalletScreen({super.key});

  @override
  State<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends State<WalletScreen> {
  WalletInfo? _wallet;
  List<WalletTransaction> _transactions = [];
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
      final List<Object> results = await Future.wait([app.api.wallet(), app.api.walletTransactions(limit: 50)]);
      if (!mounted) return;
      final Paged<WalletTransaction> page = results[1] as Paged<WalletTransaction>;
      setState(() {
        _wallet = results[0] as WalletInfo;
        _transactions = page.data;
        _loading = false;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Portefeuille indisponible pour le moment.';
      });
    }
  }

  Future<void> _openRefundSheet() async {
    final WalletInfo? wallet = _wallet;
    if (wallet == null) return;
    final bool? sent = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _RefundSheet(maxAmount: wallet.balance, defaultPhone: context.read<AppState>().user?.phone ?? ''),
    );
    if (sent == true && mounted) {
      showMessage(context, 'Demande de remboursement envoyée. Elle sera traitée par l’équipe.');
      _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final TextTheme text = Theme.of(context).textTheme;
    final WalletInfo? wallet = _wallet;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PageTitle(
              icon: Icons.account_balance_wallet_rounded,
              kicker: 'Espace client · Karbur',
              title: 'Portefeuille',
              subtitle: 'Crédit utilisable pour vos prochaines réservations',
              actions: [IconButton(tooltip: 'Actualiser', icon: const Icon(Icons.refresh_rounded), onPressed: _load)],
            ),
            Expanded(
              child: _loading && wallet == null
                  ? const LoadingView(label: 'Chargement du portefeuille')
                  : _error != null && wallet == null
                      ? ErrorView(message: _error!, onRetry: _load)
                      : RefreshIndicator(
                          color: AppColors.black,
                          onRefresh: _load,
                          child: ListView(
                            padding: const EdgeInsets.fromLTRB(20, 4, 20, 110),
                            children: [
                              Container(
                                width: double.infinity,
                                clipBehavior: Clip.antiAlias,
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(22),
                                  gradient: const LinearGradient(
                                    begin: Alignment.topLeft,
                                    end: Alignment.bottomRight,
                                    colors: [Color(0xFF315F50), Color(0xFF528472), Color(0xFF7FA995)],
                                  ),
                                  boxShadow: [BoxShadow(color: AppColors.primary.withValues(alpha: 0.26), blurRadius: 22, offset: const Offset(0, 10))],
                                ),
                                child: Stack(
                                  children: [
                                    Positioned(
                                      right: -38,
                                      top: -48,
                                      child: Container(width: 156, height: 156, decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.10), shape: BoxShape.circle)),
                                    ),
                                    Positioned(
                                      right: 30,
                                      bottom: -34,
                                      child: Container(width: 92, height: 92, decoration: BoxDecoration(color: AppColors.sand.withValues(alpha: 0.30), shape: BoxShape.circle)),
                                    ),
                                    Positioned(
                                      right: -16,
                                      bottom: -28,
                                      child: Icon(Icons.account_balance_wallet_rounded, size: 132, color: Colors.white.withValues(alpha: 0.07)),
                                    ),
                                    Padding(
                                      padding: const EdgeInsets.all(20),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Row(
                                            children: [
                                              const Expanded(
                                                child: Text('SOLDE DISPONIBLE', style: TextStyle(color: Color(0xFFC7DED2), fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 0.9)),
                                              ),
                                              Container(
                                                width: 34,
                                                height: 34,
                                                decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.16), borderRadius: BorderRadius.circular(11), border: Border.all(color: Colors.white.withValues(alpha: 0.18))),
                                                child: const Icon(Icons.account_balance_wallet_rounded, size: 18, color: Colors.white),
                                              ),
                                            ],
                                          ),
                                          const SizedBox(height: 8),
                                          FittedBox(
                                            fit: BoxFit.scaleDown,
                                            alignment: Alignment.centerLeft,
                                            child: Text(
                                              fcfa(wallet?.balance ?? 0),
                                              style: const TextStyle(color: Colors.white, fontSize: 34, fontWeight: FontWeight.w800, letterSpacing: -0.8),
                                            ),
                                          ),
                                          const SizedBox(height: 8),
                                          const Text(
                                            'Crédit appliqué automatiquement à vos prochaines réservations éligibles.',
                                            style: TextStyle(color: Color(0xFFE2EFE7), fontSize: 12.5, height: 1.35),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 14),
                              AppButton(
                                label: 'Demander un remboursement',
                                icon: Icons.account_balance_outlined,
                                outlined: true,
                                onPressed: (wallet?.balance ?? 0) > 0 ? _openRefundSheet : null,
                              ),
                              if ((wallet?.balance ?? 0) < 500) ...[
                                const SizedBox(height: 8),
                                Text(
                                  (wallet?.balance ?? 0) == 0
                                      ? 'Le crédit apparaît ici après une annulation ou une réservation non retirée.'
                                      : 'Le remboursement est possible à partir de 500 FCFA de solde.',
                                  style: text.bodySmall,
                                  textAlign: TextAlign.center,
                                ),
                              ],
                              const SizedBox(height: 14),
                              const InfoBanner(
                                text: 'Aucun retrait automatique vers Mobile Money. Vous demandez le remboursement depuis cet écran ; le montant est réservé sur votre solde puis traité par l’équipe. En cas de refus, il est restitué.',
                              ),
                              const SizedBox(height: 22),
                              SectionHeader(title: 'Mouvements', icon: Icons.swap_vert_rounded, subtitle: _transactions.isEmpty ? null : '${_transactions.length} dernier${_transactions.length > 1 ? 's' : ''} mouvement${_transactions.length > 1 ? 's' : ''}'),
                              const SizedBox(height: 10),
                              if (_transactions.isEmpty)
                                const AppCard(
                                  child: Padding(
                                    padding: EdgeInsets.symmetric(vertical: 18),
                                    child: Column(
                                      children: [
                                        Icon(Icons.receipt_long_outlined, size: 30, color: AppColors.grey),
                                        SizedBox(height: 10),
                                        Text('Aucun mouvement pour le moment', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                                        SizedBox(height: 4),
                                        Text('Les crédits et demandes de remboursement apparaîtront ici.', textAlign: TextAlign.center, style: TextStyle(fontSize: 12.5, color: AppColors.grey)),
                                      ],
                                    ),
                                  ),
                                )
                              else
                                for (final WalletTransaction tx in _transactions) ...[
                                  _TransactionCard(transaction: tx),
                                  const SizedBox(height: 8),
                                ],
                            ],
                          ),
                        ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TransactionCard extends StatelessWidget {
  const _TransactionCard({required this.transaction});
  final WalletTransaction transaction;

  @override
  Widget build(BuildContext context) {
    final WalletTransaction tx = transaction;
    final bool credit = tx.isCredit;
    return AppCard(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: credit ? AppColors.sageSoft : AppColors.sandSoft,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: credit ? AppColors.sageLine : AppColors.sandLine),
            ),
            child: Icon(credit ? Icons.south_west_rounded : Icons.north_east_rounded, size: 18, color: credit ? AppColors.primary : const Color(0xFF8A6535)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(walletTxLabel(tx.type), style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700)),
                if (tx.reason != null && tx.reason!.trim().isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(tx.reason!, style: const TextStyle(fontSize: 12, color: AppColors.grey)),
                ],
                const SizedBox(height: 3),
                Text('${formatDateTime(tx.createdAt)} · Solde après : ${fcfa(tx.balanceAfter)}', style: const TextStyle(fontSize: 11.5, color: AppColors.grey)),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text(
            '${credit ? '+' : '−'} ${fcfa(tx.amount.abs())}',
            style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: credit ? AppColors.primary : const Color(0xFF8A6535)),
          ),
        ],
      ),
    );
  }
}

class _RefundSheet extends StatefulWidget {
  const _RefundSheet({required this.maxAmount, required this.defaultPhone});
  final int maxAmount;
  final String defaultPhone;

  @override
  State<_RefundSheet> createState() => _RefundSheetState();
}

class _RefundSheetState extends State<_RefundSheet> {
  late final TextEditingController _phone;
  final TextEditingController _amount = TextEditingController();
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _phone = TextEditingController(text: widget.defaultPhone);
  }

  @override
  void dispose() {
    _phone.dispose();
    _amount.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final int? amount = int.tryParse(_amount.text.trim());
    final String phone = normalizePhone(_phone.text);
    if (amount == null || amount < 500) {
      setState(() => _error = 'Le montant minimum est de 500 FCFA.');
      return;
    }
    if (amount > widget.maxAmount) {
      setState(() => _error = 'Le montant dépasse votre solde disponible (${fcfa(widget.maxAmount)}).');
      return;
    }
    if (phone.length < 8) {
      setState(() => _error = 'Saisissez un numéro Mobile Money valide.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await context.read<AppState>().api.requestRefund(amount: amount, phoneNumber: phone);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Demande impossible pour le moment.';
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
          Text('Demander un remboursement', style: text.titleLarge),
          const SizedBox(height: 6),
          Text('Solde disponible : ${fcfa(widget.maxAmount)}', style: text.bodySmall),
          const SizedBox(height: 16),
          TextField(
            controller: _amount,
            keyboardType: TextInputType.number,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            decoration: const InputDecoration(labelText: 'Montant à rembourser', suffixText: 'FCFA', hintText: '500'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _phone,
            keyboardType: TextInputType.phone,
            decoration: const InputDecoration(labelText: 'Numéro Mobile Money', hintText: '+229 97 00 00 03', prefixIcon: Icon(Icons.phone_iphone_rounded, size: 20, color: AppColors.grey)),
          ),
          if (_error != null) ...[const SizedBox(height: 12), InfoBanner(text: _error!, icon: Icons.error_outline_rounded)],
          const SizedBox(height: 12),
          const InfoBanner(
            text: 'Le montant est immédiatement réservé sur votre solde. La demande est étudiée par l’équipe, qui effectue le transfert Mobile Money. En cas de refus, le montant est restitué sur votre portefeuille.',
          ),
          const SizedBox(height: 16),
          AppButton(label: 'Envoyer la demande', onPressed: _loading ? null : _submit, loading: _loading),
        ],
      ),
    );
  }
}

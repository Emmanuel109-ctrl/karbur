import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';
import 'favorites_screen.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  Future<void> _editProfile(BuildContext context) async {
    final AppState app = context.read<AppState>();
    final User? user = app.user;
    if (user == null) return;
    final bool? saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _EditProfileSheet(user: user),
    );
    if (saved == true && context.mounted) showMessage(context, 'Informations mises à jour.');
  }

  Future<void> _logout(BuildContext context) async {
    final AppState app = context.read<AppState>();
    final NavigatorState navigator = Navigator.of(context);
    final bool confirmed = await showConfirmDialog(
      context,
      title: 'Se déconnecter ?',
      message: 'Vous devrez vous reconnecter pour accéder à vos réservations et à votre portefeuille.',
      confirmLabel: 'Se déconnecter',
      cancelLabel: 'Rester connecté',
    );
    if (!confirmed) return;
    await app.logout();
    navigator.popUntil((route) => route.isFirst);
  }

  @override
  Widget build(BuildContext context) {
    final AppState app = context.watch<AppState>();
    final User? user = app.user;
    final TextTheme text = Theme.of(context).textTheme;
    if (user == null) return const SizedBox.shrink();

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: ListView(
          padding: const EdgeInsets.only(bottom: 28),
          children: [
            const PageTitle(title: 'Profil', subtitle: 'Votre compte et vos préférences'),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  AppCard(
                    padding: const EdgeInsets.all(16),
                    child: Row(
                      children: [
                        Container(
                          width: 56,
                          height: 56,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [AppColors.sage, AppColors.primary]),
                            boxShadow: [BoxShadow(color: AppColors.primary.withValues(alpha: 0.26), blurRadius: 14, offset: const Offset(0, 6))],
                          ),
                          child: Text(initialsOf(user.fullName), style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800)),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(user.fullName, style: text.titleLarge),
                              const SizedBox(height: 3),
                              Text(user.phone, style: text.bodyMedium?.copyWith(color: AppColors.grey)),
                              const SizedBox(height: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                decoration: BoxDecoration(color: AppColors.sageSoft, borderRadius: BorderRadius.circular(7), border: Border.all(color: AppColors.sageLine)),
                                child: Text(roleLabel(user.role).toUpperCase(), style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, letterSpacing: 0.4, color: AppColors.primary)),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  if ((user.email ?? '').isNotEmpty || vehicleSummary(user.vehicleType, user.vehicleLabel).isNotEmpty) ...[
                    const SizedBox(height: 12),
                    AppCard(
                      child: Column(
                        children: [
                          if ((user.email ?? '').isNotEmpty) DetailRow(label: 'E-mail', value: user.email!),
                          if (vehicleSummary(user.vehicleType, user.vehicleLabel).isNotEmpty)
                            DetailRow(label: 'Engin', value: vehicleSummary(user.vehicleType, user.vehicleLabel)),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 22),
                  SectionHeader(title: 'Mon compte'),
                  const SizedBox(height: 10),
                  AppCard(
                    padding: EdgeInsets.zero,
                    child: Column(
                      children: [
                        _MenuTile(
                          icon: Icons.star_outline_rounded,
                          title: 'Mes favoris',
                          subtitle: app.favoriteIds.isEmpty ? 'Aucune station enregistrée' : '${app.favoriteIds.length} station${app.favoriteIds.length > 1 ? 's' : ''} enregistrée${app.favoriteIds.length > 1 ? 's' : ''}',
                          onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const FavoritesScreen())),
                        ),
                        const Divider(indent: 16, endIndent: 16),
                        _MenuTile(
                          icon: Icons.edit_outlined,
                          title: 'Modifier mes informations',
                          subtitle: 'Nom, e-mail, engin',
                          onTap: () => _editProfile(context),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 22),
                  const InfoBanner(
                    icon: Icons.local_gas_station_outlined,
                    text: 'Karbur — version 1.3.0. Disponibilité en temps réel, réservation au prix affiché et retrait par QR code.',
                  ),
                  const SizedBox(height: 22),
                  AppButton(
                    label: 'Se déconnecter',
                    icon: Icons.logout_rounded,
                    outlined: true,
                    onPressed: () => _logout(context),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MenuTile extends StatelessWidget {
  const _MenuTile({required this.icon, required this.title, required this.subtitle, required this.onTap});
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(color: AppColors.sageSoft, borderRadius: BorderRadius.circular(11), border: Border.all(color: AppColors.sageLine)),
              child: Icon(icon, size: 20, color: AppColors.primary),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 1),
                  Text(subtitle, style: const TextStyle(fontSize: 12, color: AppColors.grey)),
                ],
              ),
            ),
            const Icon(Icons.chevron_right_rounded, color: AppColors.grey),
          ],
        ),
      ),
    );
  }
}

class _EditProfileSheet extends StatefulWidget {
  const _EditProfileSheet({required this.user});
  final User user;

  @override
  State<_EditProfileSheet> createState() => _EditProfileSheetState();
}

class _EditProfileSheetState extends State<_EditProfileSheet> {
  late final TextEditingController _name;
  late final TextEditingController _email;
  late final TextEditingController _vehicleLabel;
  String? _vehicleType;
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _name = TextEditingController(text: widget.user.fullName);
    _email = TextEditingController(text: widget.user.email ?? '');
    _vehicleLabel = TextEditingController(text: widget.user.vehicleLabel ?? widget.user.vehicle ?? '');
    _vehicleType = widget.user.vehicleType;
  }

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _vehicleLabel.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final String name = _name.text.trim();
    final String email = _email.text.trim();
    final String vehicleLabel = _vehicleLabel.text.trim();
    if (name.length < 2) {
      setState(() => _error = 'Le nom doit contenir au moins 2 caractères.');
      return;
    }
    if (email.isNotEmpty && !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) {
      setState(() => _error = 'Adresse e-mail invalide.');
      return;
    }
    if (_vehicleType == null && vehicleLabel.isNotEmpty) {
      setState(() => _error = 'Choisissez le type d’engin correspondant à votre véhicule.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await context.read<AppState>().updateProfile(
            fullName: name,
            email: email.isEmpty ? null : email,
            vehicleType: _vehicleType,
            vehicleLabel: vehicleLabel,
            clearVehicle: _vehicleType == null,
          );
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Mise à jour impossible.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 4, 20, 20 + MediaQuery.of(context).viewInsets.bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Modifier mes informations', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 16),
          TextField(controller: _name, textCapitalization: TextCapitalization.words, decoration: const InputDecoration(labelText: 'Nom complet')),
          const SizedBox(height: 12),
          TextField(controller: _email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'E-mail (facultatif)')),
          const SizedBox(height: 16),
          const Text('VOTRE ENGIN', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 0.7, color: AppColors.grey)),
          const SizedBox(height: 8),
          DropdownButtonFormField<String>(
            initialValue: _vehicleType,
            isExpanded: true,
            decoration: const InputDecoration(labelText: "Type d'engin", prefixIcon: Icon(Icons.two_wheeler_outlined, size: 20, color: AppColors.grey)),
            hint: const Text('Choisir votre engin'),
            items: [
              for (final MapEntry<String, String> entry in kVehicleTypeLabels.entries)
                DropdownMenuItem<String>(value: entry.key, child: Text(entry.value)),
            ],
            onChanged: _loading ? null : (String? value) => setState(() => _vehicleType = value),
          ),
          if (_vehicleType != null) ...[
            const SizedBox(height: 12),
            TextField(
              controller: _vehicleLabel,
              textCapitalization: TextCapitalization.sentences,
              decoration: const InputDecoration(labelText: 'Modèle ou description (facultatif)', hintText: 'Ex. : Toyota Corolla — 1234 AB'),
            ),
          ] else ...[
            const SizedBox(height: 6),
            const Text('Facultatif : utile pour identifier votre engin lors du retrait.', style: TextStyle(fontSize: 12, color: AppColors.grey)),
          ],
          if (_error != null) ...[const SizedBox(height: 12), InfoBanner(text: _error!, icon: Icons.error_outline_rounded)],
          const SizedBox(height: 18),
          AppButton(label: 'Enregistrer', onPressed: _loading ? null : _save, loading: _loading),
        ],
      ),
    );
  }
}

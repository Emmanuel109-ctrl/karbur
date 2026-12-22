import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../utils.dart';
import '../widgets/common.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final TextEditingController _phone = TextEditingController();
  final TextEditingController _password = TextEditingController();
  final TextEditingController _code = TextEditingController();

  bool _otpMode = false;
  bool _otpSent = false;
  bool _loading = false;
  bool _obscure = true;
  String? _devCode;
  String? _error;

  @override
  void dispose() {
    _phone.dispose();
    _password.dispose();
    _code.dispose();
    super.dispose();
  }

  void _setError(Object error) {
    if (!mounted) return;
    setState(() {
      _error = error is ApiException ? error.displayMessage : 'Une erreur est survenue.';
      _loading = false;
    });
  }

  Future<void> _requestOtp() async {
    FocusScope.of(context).unfocus();
    final String phone = normalizePhone(_phone.text);
    if (phone.length < 8) {
      setState(() => _error = 'Saisissez un numéro de téléphone valide.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final String? code = await context.read<AppState>().requestOtp(phone);
      if (!mounted) return;
      setState(() {
        _loading = false;
        _otpSent = true;
        _devCode = code;
      });
      showMessage(context, 'Code envoyé par SMS.');
    } catch (error) {
      _setError(error);
    }
  }

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    final AppState app = context.read<AppState>();
    final String phone = normalizePhone(_phone.text);
    if (phone.length < 8) {
      setState(() => _error = 'Saisissez un numéro de téléphone valide.');
      return;
    }
    if (_otpMode) {
      if (_code.text.trim().length != 6) {
        setState(() => _error = 'Le code contient 6 chiffres.');
        return;
      }
    } else if (_password.text.isEmpty) {
      setState(() => _error = 'Saisissez votre mot de passe.');
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      if (_otpMode) {
        await app.verifyOtp(phone, _code.text.trim());
      } else {
        await app.login(phone, _password.text);
      }
      if (!mounted) return;
      // La page d'accueil (première route) affiche désormais l'espace du compte connecté.
      Navigator.of(context).popUntil((Route<dynamic> route) => route.isFirst);
    } catch (error) {
      _setError(error);
    }
  }

  void _fillDemo(String phone, {bool admin = false}) {
    setState(() {
      _otpMode = false;
      _otpSent = false;
      _phone.text = phone;
      _password.text = 'Passer123';
      _error = null;
      _code.clear();
    });
    if (admin) {
      showMessage(context, 'Compte administrateur : utilisez le tableau de bord web.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final TextTheme text = Theme.of(context).textTheme;

    return Scaffold(
      appBar: Navigator.of(context).canPop() ? appBarFor(context, 'Connexion') : null,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(24, 20, 24, 28),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const AppLogo(size: 54),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Stations Carburant', style: text.headlineSmall?.copyWith(fontSize: 21)),
                            Text('Carburant disponible, réservation et retrait simplifiés.', style: text.bodySmall),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Trouvez le carburant disponible autour de vous, réservez-le au prix affiché et retirez-le sans attente.',
                    style: text.bodyMedium?.copyWith(color: AppColors.grey, height: 1.45),
                  ),
                  const SizedBox(height: 18),
                  const AppIllustration(height: 152),
                  const SizedBox(height: 22),
                  Row(
                    children: [
                      AppChoiceChip(
                        label: 'Mot de passe',
                        selected: !_otpMode,
                        icon: Icons.lock_outline_rounded,
                        onTap: () => setState(() {
                          _otpMode = false;
                          _error = null;
                        }),
                      ),
                      const SizedBox(width: 10),
                      AppChoiceChip(
                        label: 'Code OTP',
                        selected: _otpMode,
                        icon: Icons.sms_outlined,
                        onTap: () => setState(() {
                          _otpMode = true;
                          _error = null;
                        }),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  TextField(
                    controller: _phone,
                    keyboardType: TextInputType.phone,
                    textInputAction: TextInputAction.next,
                    decoration: const InputDecoration(
                      labelText: 'Téléphone',
                      hintText: '+229 97 00 00 03',
                      prefixIcon: Icon(Icons.phone_iphone_rounded, size: 20, color: AppColors.sage),
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (!_otpMode)
                    TextField(
                      controller: _password,
                      obscureText: _obscure,
                      onSubmitted: (_) => _submit(),
                      decoration: InputDecoration(
                        labelText: 'Mot de passe',
                        prefixIcon: const Icon(Icons.lock_outline_rounded, size: 20, color: AppColors.grey),
                        suffixIcon: IconButton(
                          icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined, size: 20, color: AppColors.grey),
                          onPressed: () => setState(() => _obscure = !_obscure),
                        ),
                      ),
                    )
                  else if (!_otpSent)
                    InfoBanner(text: 'Un code à 6 chiffres vous sera envoyé sur le numéro ${_phone.text.trim().isEmpty ? 'indiqué' : _phone.text.trim()}.')
                  else ...[
                    TextField(
                      controller: _code,
                      keyboardType: TextInputType.number,
                      inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
                      style: const TextStyle(fontSize: 20, letterSpacing: 8, fontWeight: FontWeight.w700),
                      textAlign: TextAlign.center,
                      onSubmitted: (_) => _submit(),
                      decoration: const InputDecoration(labelText: 'Code reçu par SMS', hintText: '••••••', counterText: ''),
                    ),
                    if (_devCode != null) ...[
                      const SizedBox(height: 12),
                      InfoBanner(icon: Icons.science_outlined, text: 'Mode démonstration : le code envoyé est $_devCode.'),
                    ],
                  ],
                  if (_error != null) ...[
                    const SizedBox(height: 14),
                    _ErrorBox(message: _error!),
                  ],
                  const SizedBox(height: 18),
                  if (!_otpMode)
                    AppButton(label: 'Se connecter', onPressed: _loading ? null : _submit, loading: _loading)
                  else if (!_otpSent)
                    AppButton(label: 'Recevoir le code', onPressed: _loading ? null : _requestOtp, loading: _loading)
                  else ...[
                    AppButton(label: 'Se connecter', onPressed: _loading ? null : _submit, loading: _loading),
                    const SizedBox(height: 10),
                    AppButton(
                      label: 'Modifier le numéro',
                      outlined: true,
                      onPressed: _loading
                          ? null
                          : () => setState(() {
                                _otpSent = false;
                                _devCode = null;
                                _error = null;
                                _code.clear();
                              }),
                    ),
                  ],
                  const SizedBox(height: 18),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text('Pas encore de compte ?', style: text.bodySmall),
                      TextButton(
                        onPressed: _loading
                            ? null
                            : () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const RegisterScreen())),
                        child: const Text('Créer un compte'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 22),
                  const Divider(),
                  const SizedBox(height: 14),
                  Text('COMPTES DE DÉMONSTRATION', style: text.labelSmall),
                  const SizedBox(height: 8),
                  _DemoAccount(
                    icon: Icons.person_rounded,
                    label: 'Client',
                    phone: '+22997000003',
                    onTap: () => _fillDemo('+22997000003'),
                  ),
                  _DemoAccount(
                    icon: Icons.local_gas_station_rounded,
                    label: 'Agent — Station Cotonou Centre',
                    phone: '+22997000002',
                    onTap: () => _fillDemo('+22997000002'),
                  ),
                  _DemoAccount(
                    icon: Icons.local_gas_station_rounded,
                    label: 'Agent — Station Porto-Novo',
                    phone: '+22997000004',
                    onTap: () => _fillDemo('+22997000004'),
                  ),
                  _DemoAccount(
                    icon: Icons.admin_panel_settings_rounded,
                    label: 'Super administrateur (tableau de bord web)',
                    phone: '+22997000001',
                    onTap: () => _fillDemo('+22997000001', admin: true),
                  ),
                  _DemoAccount(
                    icon: Icons.storefront_rounded,
                    label: 'Administrateur de station — Cotonou Centre (web)',
                    phone: '+22997000005',
                    onTap: () => _fillDemo('+22997000005', admin: true),
                  ),
                  const SizedBox(height: 6),
                  Text('Mot de passe des comptes de démonstration : Passer123. Touchez une ligne pour la remplir.', style: text.bodySmall),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DemoAccount extends StatelessWidget {
  const _DemoAccount({required this.label, required this.phone, required this.onTap, this.icon = Icons.person_outline_rounded});
  final String label;
  final String phone;
  final VoidCallback onTap;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(13),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(13),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(13),
              border: Border.all(color: AppColors.softBorder),
            ),
            child: Row(
              children: [
                Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(color: AppColors.sageSoft, borderRadius: BorderRadius.circular(10)),
                  child: Icon(icon, size: 17, color: AppColors.primary),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.ink)),
                      Text(phone, style: const TextStyle(fontSize: 11.5, color: AppColors.grey, fontWeight: FontWeight.w600)),
                    ],
                  ),
                ),
                const SizedBox(width: 4),
                const Icon(Icons.north_west_rounded, size: 15, color: AppColors.sage),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final TextEditingController _name = TextEditingController();
  final TextEditingController _phone = TextEditingController();
  final TextEditingController _password = TextEditingController();
  late Future<List<Map<String, dynamic>>> _stationsFuture;
  String _role = 'CLIENT';
  String? _stationId;
  bool _loading = false;
  bool _obscure = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _stationsFuture = context.read<AppState>().api.signupStations();
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _password.dispose();
    super.dispose();
  }

  void _retryStations() {
    setState(() {
      _stationsFuture = context.read<AppState>().api.signupStations();
    });
  }

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    final String name = _name.text.trim();
    final String phone = normalizePhone(_phone.text);
    if (_role == 'AGENT' && (_stationId == null || _stationId!.isEmpty)) {
      setState(() => _error = 'Choisissez la station à laquelle vous êtes rattaché.');
      return;
    }
    if (name.length < 2) {
      setState(() => _error = 'Indiquez votre nom complet.');
      return;
    }
    if (phone.length < 8) {
      setState(() => _error = 'Numéro de téléphone invalide.');
      return;
    }
    if (_password.text.length < 6) {
      setState(() => _error = 'Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await context.read<AppState>().register(
            phone,
            name,
            _password.text,
            role: _role,
            stationId: _role == 'AGENT' ? _stationId : null,
          );
      if (!mounted) return;
      Navigator.of(context).popUntil((route) => route.isFirst);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error is ApiException ? error.displayMessage : 'Inscription impossible pour le moment.';
      });
    }
  }

  Widget _stationSelector(BuildContext context) {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: _stationsFuture,
      builder: (BuildContext context, AsyncSnapshot<List<Map<String, dynamic>>> snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Padding(
            padding: EdgeInsets.symmetric(vertical: 10),
            child: Row(
              children: [
                SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.grey)),
                SizedBox(width: 10),
                Text('Chargement des stations…', style: TextStyle(fontSize: 13, color: AppColors.grey)),
              ],
            ),
          );
        }
        if (snapshot.hasError) {
          return Container(
            padding: const EdgeInsets.fromLTRB(12, 8, 8, 8),
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(10), border: Border.all(color: AppColors.border)),
            child: Row(
              children: [
                const Expanded(
                  child: Text('Impossible de charger la liste des stations pour le moment.', style: TextStyle(fontSize: 12.5, color: AppColors.ink)),
                ),
                TextButton(onPressed: _retryStations, child: const Text('Réessayer')),
              ],
            ),
          );
        }
        final List<Map<String, dynamic>> stations = snapshot.data ?? const [];
        if (stations.isEmpty) {
          return const InfoBanner(
            icon: Icons.info_outline_rounded,
            text: 'Aucune station active n’est disponible pour le moment. Vous pouvez créer un compte client.',
          );
        }
        return DropdownButtonFormField<String>(
          initialValue: _stationId,
          isExpanded: true,
          decoration: const InputDecoration(
            labelText: 'Station de rattachement',
            prefixIcon: Icon(Icons.local_gas_station_outlined, size: 20, color: AppColors.grey),
          ),
          hint: const Text('Sélectionnez votre station'),
          items: [
            for (final Map<String, dynamic> station in stations)
              DropdownMenuItem<String>(
                value: station['id'].toString(),
                child: Text(
                  _stationLabel(station),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
          ],
          onChanged: _loading ? null : (String? value) => setState(() => _stationId = value),
        );
      },
    );
  }

  String _stationLabel(Map<String, dynamic> station) {
    final String name = station['name']?.toString() ?? 'Station';
    final String details = [station['city'], station['district']]
        .where((dynamic value) => value != null && value.toString().trim().isNotEmpty)
        .map((dynamic value) => value.toString().trim())
        .join(', ');
    return details.isEmpty ? name : '$name — $details';
  }

  @override
  Widget build(BuildContext context) {
    final TextTheme text = Theme.of(context).textTheme;
    return Scaffold(
      appBar: appBarFor(context, 'Créer un compte'),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Bienvenue', style: text.headlineSmall),
                  const SizedBox(height: 6),
                  Text('Créez votre compte client, ou votre compte agent rattaché à une station.', style: text.bodySmall),
                  const SizedBox(height: 14),
                  const AppIllustration(height: 112),
                  const SizedBox(height: 18),
                  Text('TYPE DE COMPTE', style: text.labelSmall),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      AppChoiceChip(
                        label: 'Client',
                        selected: _role == 'CLIENT',
                        onTap: _loading
                            ? () {}
                            : () => setState(() {
                                  _role = 'CLIENT';
                                  _error = null;
                                }),
                      ),
                      AppChoiceChip(
                        label: 'Agent de station',
                        selected: _role == 'AGENT',
                        onTap: _loading
                            ? () {}
                            : () => setState(() {
                                  _role = 'AGENT';
                                  _error = null;
                                }),
                      ),
                    ],
                  ),
                  if (_role == 'AGENT') ...[
                    const SizedBox(height: 14),
                    _stationSelector(context),
                    const SizedBox(height: 10),
                    const InfoBanner(
                      icon: Icons.storefront_outlined,
                      text: 'Votre compte agent sera rattaché à cette station : vous pourrez y gérer les prix, les disponibilités et valider les retraits des clients.',
                    ),
                  ],
                  const SizedBox(height: 16),
                  TextField(
                    controller: _name,
                    textCapitalization: TextCapitalization.words,
                    textInputAction: TextInputAction.next,
                    decoration: const InputDecoration(labelText: 'Nom complet', prefixIcon: Icon(Icons.person_outline_rounded, size: 20, color: AppColors.grey)),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _phone,
                    keyboardType: TextInputType.phone,
                    textInputAction: TextInputAction.next,
                    decoration: const InputDecoration(labelText: 'Téléphone', hintText: '+229 97 00 00 03', prefixIcon: Icon(Icons.phone_iphone_rounded, size: 20, color: AppColors.sage)),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _password,
                    obscureText: _obscure,
                    onSubmitted: (_) => _submit(),
                    decoration: InputDecoration(
                      labelText: 'Mot de passe',
                      helperText: '6 caractères minimum',
                      prefixIcon: const Icon(Icons.lock_outline_rounded, size: 20, color: AppColors.grey),
                      suffixIcon: IconButton(
                        icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined, size: 20, color: AppColors.grey),
                        onPressed: () => setState(() => _obscure = !_obscure),
                      ),
                    ),
                  ),
                  if (_error != null) ...[const SizedBox(height: 14), _ErrorBox(message: _error!)],
                  const SizedBox(height: 20),
                  AppButton(
                    label: _role == 'AGENT' ? 'Créer mon compte agent' : 'Créer mon compte',
                    onPressed: _loading ? null : _submit,
                    loading: _loading,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ErrorBox extends StatelessWidget {
  const _ErrorBox({required this.message});
  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.blush.withValues(alpha: 0.45)), color: AppColors.blushSoft),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.error_outline_rounded, size: 18, color: AppColors.blush),
          const SizedBox(width: 9),
          Expanded(child: Text(message, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF7C4034), height: 1.35))),
        ],
      ),
    );
  }
}

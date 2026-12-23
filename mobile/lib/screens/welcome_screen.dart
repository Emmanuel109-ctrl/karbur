import 'dart:async';

import 'package:flutter/material.dart';

import '../theme.dart';
import '../widgets/common.dart';
import 'auth_screens.dart';

/// Une photographie de station-service affichée en plein écran sur l'accueil.
class _WelcomeSlide {
  const _WelcomeSlide({
    required this.asset,
    required this.caption,
    required this.alignment,
  });

  final String asset;
  final String caption;
  final Alignment alignment;
}

const List<_WelcomeSlide> _slides = <_WelcomeSlide>[
  _WelcomeSlide(
    asset: 'assets/welcome/accueil-station-agent.jpg',
    caption: 'Disponibilité des produits vérifiée avant le départ',
    alignment: Alignment(0.0, -0.15),
  ),
  _WelcomeSlide(
    asset: 'assets/welcome/accueil-station-moto.jpg',
    caption: 'Le plein en quelques minutes',
    alignment: Alignment(0.0, -0.1),
  ),
  _WelcomeSlide(
    asset: 'assets/welcome/accueil-station-voitures.jpg',
    caption: 'Réservez au prix affiché, payez par Mobile Money',
    alignment: Alignment(0.0, -0.15),
  ),
];

/// Page d'accueil publique de Karbur : les photos des stations défilent en
/// arrière-plan, avec une présentation claire du service et l'accès à la
/// connexion ou à la création d'un compte client.
class WelcomeScreen extends StatefulWidget {
  const WelcomeScreen({super.key});

  @override
  State<WelcomeScreen> createState() => _WelcomeScreenState();
}

class _WelcomeScreenState extends State<WelcomeScreen> with SingleTickerProviderStateMixin {
  static const Duration _slideDuration = Duration(seconds: 6);
  static const Duration _transitionDuration = Duration(milliseconds: 850);

  final PageController _pageController = PageController();
  late final AnimationController _kenBurns;
  Timer? _timer;
  int _index = 0;
  bool _imagesReady = false;

  @override
  void initState() {
    super.initState();
    _kenBurns = AnimationController(vsync: this, duration: _slideDuration);
    _startKenBurns();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_imagesReady) {
      _imagesReady = true;
      for (final _WelcomeSlide slide in _slides) {
        precacheImage(AssetImage(slide.asset), context, onError: (Object error, StackTrace? stackTrace) {});
      }
      WidgetsBinding.instance.addPostFrameCallback((_) => _scheduleAutoScroll());
    }
  }

  void _startKenBurns() {
    _kenBurns
      ..stop()
      ..reset()
      ..forward();
  }

  void _scheduleAutoScroll() {
    _timer?.cancel();
    _timer = Timer.periodic(_slideDuration, (_) {
      if (!mounted || !_pageController.hasClients) return;
      final int next = (_index + 1) % _slides.length;
      _pageController.animateToPage(next, duration: _transitionDuration, curve: Curves.easeInOutCubic);
    });
  }

  void _onPageChanged(int index) {
    setState(() => _index = index);
    _startKenBurns();
  }

  void _goToSlide(int index) {
    if (!_pageController.hasClients) return;
    _pageController.animateToPage(index, duration: _transitionDuration, curve: Curves.easeInOutCubic);
    _scheduleAutoScroll();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _kenBurns.dispose();
    _pageController.dispose();
    super.dispose();
  }

  void _open(Widget screen) {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));
  }

  @override
  Widget build(BuildContext context) {
    final double bottomInset = MediaQuery.paddingOf(context).bottom;
    final double screenHeight = MediaQuery.sizeOf(context).height;
    final bool compact = screenHeight < 700;

    return Scaffold(
      backgroundColor: const Color(0xFF1F382F),
      body: Stack(
        fit: StackFit.expand,
        children: [
          // Photographies en plein écran avec un lent effet de zoom.
          PageView.builder(
            controller: _pageController,
            itemCount: _slides.length,
            onPageChanged: _onPageChanged,
            itemBuilder: (BuildContext context, int index) {
              final _WelcomeSlide slide = _slides[index];
              return ClipRect(
                child: AnimatedBuilder(
                  animation: _kenBurns,
                  builder: (BuildContext context, Widget? child) {
                    final double eased = Curves.easeOut.transform(_kenBurns.value);
                    return Transform.scale(
                      scale: 1.04 + 0.09 * eased,
                      alignment: slide.alignment,
                      child: child,
                    );
                  },
                  child: Image.asset(
                    slide.asset,
                    fit: BoxFit.cover,
                    alignment: slide.alignment,
                    width: double.infinity,
                    height: double.infinity,
                    gaplessPlayback: true,
                    errorBuilder: (BuildContext context, Object error, StackTrace? stackTrace) {
                      return const DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: <Color>[AppColors.primary, AppColors.primaryDark],
                          ),
                        ),
                      );
                    },
                  ),
                ),
              );
            },
          ),

          // Voile dégradé (teintes vert profond, pas de noir pur) pour la lisibilité.
          const IgnorePointer(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: <Color>[
                    Color(0xB31B3329),
                    Color(0x381B3329),
                    Color(0xB81B3329),
                    Color(0xF21B3329),
                  ],
                  stops: <double>[0.0, 0.22, 0.52, 1.0],
                ),
              ),
            ),
          ),

          SafeArea(
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 560),
                child: Column(
                  children: [
                    // Barre de marque.
                    Padding(
                      padding: EdgeInsets.fromLTRB(22, compact ? 10 : 16, 22, 0),
                      child: Row(
                        children: [
                          const AppLogo(size: 42),
                          const SizedBox(width: 11),
                          const Expanded(
                            child: Text(
                              'Karbur',
                              style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: Colors.white, letterSpacing: -0.5),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(999),
                              border: Border.all(color: Colors.white.withValues(alpha: 0.24)),
                            ),
                            child: const Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.location_on_outlined, size: 13, color: Colors.white),
                                SizedBox(width: 3),
                                Text(
                                  'Bénin',
                                  style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Colors.white),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: Align(
                        alignment: Alignment.bottomCenter,
                        child: SingleChildScrollView(
                          padding: EdgeInsets.fromLTRB(22, 16, 22, 12 + bottomInset),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.15),
                                  borderRadius: BorderRadius.circular(999),
                                  border: Border.all(color: Colors.white.withValues(alpha: 0.18)),
                                ),
                                child: const Text(
                                  'DISPONIBILITÉ & RÉSERVATION DE CARBURANT',
                                  style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, letterSpacing: 0.9, color: Colors.white),
                                ),
                              ),
                              const SizedBox(height: 14),
                              const Text(
                                'Le plein, sans attente.',
                                style: TextStyle(
                                  fontSize: 34,
                                  fontWeight: FontWeight.w800,
                                  color: Colors.white,
                                  height: 1.08,
                                  letterSpacing: -0.9,
                                ),
                              ),
                              const SizedBox(height: 10),
                              Text(
                                'Vérifiez la disponibilité des produits pétroliers (essence, gasoil, gaz), trouvez une station près de vous, réservez au prix affiché et retirez avec votre QR code.',
                                style: TextStyle(
                                  fontSize: 14.5,
                                  height: 1.45,
                                  color: Colors.white.withValues(alpha: 0.9),
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                              SizedBox(height: compact ? 14 : 18),
                              const _FeatureLine(icon: Icons.location_on_outlined, text: 'Stations proches et disponibilités à jour'),
                              const _FeatureLine(icon: Icons.payments_outlined, text: 'Prix affichés à l’avance, paiement Mobile Money'),
                              const _FeatureLine(icon: Icons.qr_code_scanner_rounded, text: 'Retrait rapide avec votre QR code'),
                              SizedBox(height: compact ? 12 : 16),

                              // Indicateurs du carrousel et légende de la photo.
                              Row(
                                children: [
                                  for (int i = 0; i < _slides.length; i++)
                                    GestureDetector(
                                      behavior: HitTestBehavior.opaque,
                                      onTap: () => _goToSlide(i),
                                      child: Padding(
                                        padding: const EdgeInsets.only(right: 6, top: 6, bottom: 6),
                                        child: AnimatedContainer(
                                          duration: const Duration(milliseconds: 250),
                                          width: i == _index ? 26 : 8,
                                          height: 8,
                                          decoration: BoxDecoration(
                                            color: i == _index ? Colors.white : Colors.white.withValues(alpha: 0.42),
                                            borderRadius: BorderRadius.circular(999),
                                          ),
                                        ),
                                      ),
                                    ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: AnimatedSwitcher(
                                      duration: const Duration(milliseconds: 300),
                                      child: Text(
                                        _slides[_index].caption,
                                        key: ValueKey<int>(_index),
                                        textAlign: TextAlign.right,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: Colors.white.withValues(alpha: 0.82)),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              _WelcomePrimaryButton(
                                label: 'Se connecter',
                                icon: Icons.login_rounded,
                                onTap: () => _open(const LoginScreen()),
                              ),
                              const SizedBox(height: 10),
                              _WelcomeOutlineButton(
                                label: 'Créer un compte',
                                icon: Icons.person_add_alt_1_rounded,
                                onTap: () => _open(const RegisterScreen()),
                              ),
                              const SizedBox(height: 12),
                              Center(
                                child: Text(
                                  'Paiement Mobile Money · Retrait par QR code',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.white.withValues(alpha: 0.62)),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _FeatureLine extends StatelessWidget {
  const _FeatureLine({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: Colors.white.withValues(alpha: 0.18)),
            ),
            child: Icon(icon, size: 17, color: Colors.white),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Colors.white.withValues(alpha: 0.95), height: 1.3),
            ),
          ),
        ],
      ),
    );
  }
}

class _WelcomePrimaryButton extends StatelessWidget {
  const _WelcomePrimaryButton({required this.label, required this.icon, required this.onTap});

  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: 52,
      child: ElevatedButton(
        onPressed: onTap,
        style: ElevatedButton.styleFrom(
          backgroundColor: Colors.white,
          foregroundColor: const Color(0xFF1F382F),
          elevation: 0,
          shadowColor: Colors.transparent,
          shape: const RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(14))),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 19),
            const SizedBox(width: 8),
            Text(label),
          ],
        ),
      ),
    );
  }
}

class _WelcomeOutlineButton extends StatelessWidget {
  const _WelcomeOutlineButton({required this.label, required this.icon, required this.onTap});

  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: 52,
      child: OutlinedButton(
        onPressed: onTap,
        style: OutlinedButton.styleFrom(
          backgroundColor: Colors.white.withValues(alpha: 0.08),
          foregroundColor: Colors.white,
          side: BorderSide(color: Colors.white.withValues(alpha: 0.62), width: 1.3),
          shape: const RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(14))),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 19),
            const SizedBox(width: 8),
            Text(label),
          ],
        ),
      ),
    );
  }
}

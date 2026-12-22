import 'package:flutter/material.dart';

import '../theme.dart';
import '../utils.dart';

/// Petite entree animatee (fondu + glissement) pour donner du rythme aux ecrans.
class FadeSlideIn extends StatelessWidget {
  const FadeSlideIn({super.key, required this.child, this.duration = const Duration(milliseconds: 420), this.offsetY = 10});

  final Widget child;
  final Duration duration;
  final double offsetY;

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: 0, end: 1),
      duration: duration,
      curve: Curves.easeOutCubic,
      child: child,
      builder: (BuildContext context, double value, Widget? child) {
        return Opacity(
          opacity: value.clamp(0.0, 1.0),
          child: Transform.translate(offset: Offset(0, offsetY * (1 - value)), child: child),
        );
      },
    );
  }
}

class AppLogo extends StatelessWidget {
  const AppLogo({super.key, this.size = 56});
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(size * 0.28),
        boxShadow: [
          BoxShadow(color: AppColors.primary.withValues(alpha: 0.26), blurRadius: size * 0.32, offset: Offset(0, size * 0.12)),
        ],
      ),
      child: CustomPaint(
        painter: _KarburLogoPainter(),
        size: Size.square(size),
      ),
    );
  }
}

/// Logo Karbur : pastille sauge et pin de station portant une goutte de carburant.
class _KarburLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final double s = size.width;
    final Rect box = Offset.zero & size;
    final RRect background = RRect.fromRectAndRadius(box, Radius.circular(s * 0.28));
    final Paint bg = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xFF6F9B86), AppColors.primaryDark],
      ).createShader(box);
    canvas.drawRRect(background, bg);

    // Léger reflet en haut à gauche pour donner du relief à la pastille.
    final Paint shine = Paint()..color = Colors.white.withValues(alpha: 0.14);
    canvas.save();
    canvas.clipRRect(background);
    canvas.drawCircle(Offset(s * 0.24, s * 0.18), s * 0.34, shine);
    canvas.restore();

    final double cx = s * 0.5;
    final double cy = s * 0.435;
    final double r = s * 0.235;

    // Épingle de localisation blanche.
    final Path circle = Path()..addOval(Rect.fromCircle(center: Offset(cx, cy), radius: r));
    final Path tail = Path()
      ..moveTo(cx - r * 0.62, cy + r * 0.66)
      ..lineTo(cx, s * 0.82)
      ..lineTo(cx + r * 0.62, cy + r * 0.66)
      ..close();
    final Path pin = Path.combine(PathOperation.union, circle, tail);
    canvas.drawPath(pin, Paint()..color = Colors.white);

    // Creux de l'épingle dans la teinte de la pastille.
    canvas.drawCircle(Offset(cx, cy), r * 0.64, Paint()..color = const Color(0xFF284F41));

    // Goutte de carburant blanche au centre.
    final double d = r * 0.34;
    final Path drop = Path()
      ..moveTo(cx, cy - d * 1.28)
      ..cubicTo(cx + d * 0.55, cy - d * 0.45, cx + d, cy + d * 0.05, cx + d, cy + d * 0.36)
      ..arcToPoint(Offset(cx - d, cy + d * 0.36), radius: Radius.circular(d), clockwise: true)
      ..cubicTo(cx - d, cy + d * 0.05, cx - d * 0.55, cy - d * 0.45, cx, cy - d * 1.28)
      ..close();
    canvas.drawPath(drop, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Illustration d'accueil : carte, station et reperes, dans des teintes douces.
class AppIllustration extends StatelessWidget {
  const AppIllustration({super.key, this.height = 156});
  final double height;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: SizedBox(
        height: height,
        width: double.infinity,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(24),
          child: DecoratedBox(
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFFEAF3EE), Color(0xFFFBF4E8), Color(0xFFEAF0F7)],
              ),
            ),
            child: Stack(
              clipBehavior: Clip.hardEdge,
              children: [
                Positioned(right: -28, top: -34, child: _blob(116, Colors.white.withValues(alpha: 0.55))),
                Positioned(left: -22, bottom: -38, child: _blob(104, AppColors.sage.withValues(alpha: 0.14))),
                Positioned(right: 52, bottom: 14, child: _blob(34, AppColors.sand.withValues(alpha: 0.22))),
                Positioned(left: 40, top: 18, child: _blob(20, AppColors.slate.withValues(alpha: 0.18))),
                Positioned(
                  left: 0,
                  right: 0,
                  top: 0,
                  bottom: 0,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      _floatCard(
                        icon: Icons.local_gas_station_rounded,
                        background: AppColors.sageSoft,
                        foreground: AppColors.primary,
                        angle: -0.08,
                        label: 'Station',
                        boxShadow: AppColors.sage.withValues(alpha: 0.22),
                      ),
                      SizedBox(
                        width: 168,
                        height: 108,
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: [
                            Positioned(
                              left: 6,
                              right: 6,
                              top: 12,
                              bottom: 10,
                              child: Container(
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(18),
                                  border: Border.all(color: AppColors.softBorder),
                                  boxShadow: const [BoxShadow(color: Color(0x14243A32), blurRadius: 18, offset: Offset(0, 8))],
                                ),
                              ),
                            ),
                            // Tracé de route en pointilles
                            Positioned(
                              left: 24,
                              right: 24,
                              top: 52,
                              child: Row(
                                children: [
                                  for (int i = 0; i < 8; i++) ...[
                                    Expanded(
                                      child: Container(
                                        height: 3,
                                        decoration: BoxDecoration(
                                          color: i < 3 ? AppColors.sage : AppColors.border,
                                          borderRadius: BorderRadius.circular(2),
                                        ),
                                      ),
                                    ),
                                    if (i < 7) const SizedBox(width: 4),
                                  ],
                                ],
                              ),
                            ),
                            Positioned(
                              left: 22,
                              top: 24,
                              child: Container(
                                width: 36,
                                height: 36,
                                decoration: BoxDecoration(color: AppColors.sageSoft, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)),
                                child: const Icon(Icons.my_location_rounded, size: 17, color: AppColors.primary),
                              ),
                            ),
                            Positioned(
                              right: 26,
                              top: 14,
                              child: Container(
                                width: 42,
                                height: 42,
                                decoration: BoxDecoration(
                                  color: AppColors.primary,
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(color: Colors.white, width: 3),
                                  boxShadow: [BoxShadow(color: AppColors.primary.withValues(alpha: 0.32), blurRadius: 12, offset: const Offset(0, 5))],
                                ),
                                child: const Icon(Icons.local_gas_station_rounded, color: Colors.white, size: 20),
                              ),
                            ),
                            Positioned(
                              left: 30,
                              bottom: 16,
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                                decoration: BoxDecoration(color: AppColors.sandSoft, borderRadius: BorderRadius.circular(9), border: Border.all(color: AppColors.sandLine)),
                                child: const Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(Icons.near_me_rounded, size: 12, color: AppColors.sand),
                                    SizedBox(width: 4),
                                    Text('À proximité', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: Color(0xFF8A6535))),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      _floatCard(
                        icon: Icons.qr_code_2_rounded,
                        background: AppColors.sandSoft,
                        foreground: AppColors.sand,
                        angle: 0.08,
                        label: 'Retrait',
                        boxShadow: AppColors.sand.withValues(alpha: 0.22),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  static Widget _blob(double size, Color color) {
    return Container(width: size, height: size, decoration: BoxDecoration(color: color, shape: BoxShape.circle));
  }

  static Widget _floatCard({
    required IconData icon,
    required Color background,
    required Color foreground,
    required double angle,
    required String label,
    required Color boxShadow,
  }) {
    return Transform.rotate(
      angle: angle,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.softBorder),
          boxShadow: [BoxShadow(color: boxShadow, blurRadius: 16, offset: const Offset(0, 8))],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(10)),
              child: Icon(icon, size: 18, color: foreground),
            ),
            const SizedBox(height: 5),
            Text(label, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: AppColors.ink)),
          ],
        ),
      ),
    );
  }
}

class AppButton extends StatelessWidget {
  const AppButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.outlined = false,
    this.loading = false,
    this.expanded = true,
    this.height = 50,
    this.compact = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool outlined;
  final bool loading;
  final bool expanded;
  final double height;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final bool disabled = onPressed == null || loading;
    final Widget content;
    if (loading) {
      content = SizedBox(
        width: 20,
        height: 20,
        child: CircularProgressIndicator(strokeWidth: 2.2, color: outlined ? AppColors.primary : Colors.white),
      );
    } else {
      content = Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (icon != null) ...[Icon(icon, size: compact ? 16 : 19), const SizedBox(width: 8)],
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: compact ? 13 : 15, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      );
    }

    final Widget button = outlined
        ? OutlinedButton(
            onPressed: disabled ? null : onPressed,
            style: OutlinedButton.styleFrom(
              minimumSize: Size(0, height),
              padding: EdgeInsets.symmetric(horizontal: compact ? 16 : 20),
              side: BorderSide(color: disabled ? AppColors.border : AppColors.sageLine, width: 1.3),
              foregroundColor: disabled ? AppColors.grey : AppColors.primary,
              backgroundColor: Colors.white,
              shape: const StadiumBorder(),
            ),
            child: content,
          )
        : ElevatedButton(
            onPressed: disabled ? null : onPressed,
            style: ElevatedButton.styleFrom(
              minimumSize: Size(0, height),
              padding: EdgeInsets.symmetric(horizontal: compact ? 16 : 20),
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
              disabledBackgroundColor: const Color(0xFFB9C8C1),
              disabledForegroundColor: Colors.white,
              elevation: disabled ? 0 : 2,
              shadowColor: AppColors.primary.withValues(alpha: 0.35),
              shape: const StadiumBorder(),
            ),
            child: content,
          );

    if (!expanded) return button;
    return SizedBox(width: double.infinity, height: height, child: button);
  }
}

class AppChoiceChip extends StatelessWidget {
  const AppChoiceChip({super.key, required this.label, required this.selected, required this.onTap, this.icon});

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final Color fg = selected ? Colors.white : AppColors.ink;
    return AnimatedContainer(
      duration: const Duration(milliseconds: 180),
      curve: Curves.easeOut,
      decoration: BoxDecoration(
        color: selected ? AppColors.primary : Colors.white,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: selected ? AppColors.primary : AppColors.border),
        boxShadow: selected
            ? [BoxShadow(color: AppColors.primary.withValues(alpha: 0.24), blurRadius: 10, offset: const Offset(0, 4))]
            : const [],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (icon != null) ...[Icon(icon, size: 15, color: fg), const SizedBox(width: 6)],
                if (selected && icon == null) ...[Icon(Icons.check_rounded, size: 15, color: fg), const SizedBox(width: 5)],
                Text(label, style: TextStyle(color: fg, fontSize: 13, fontWeight: selected ? FontWeight.w700 : FontWeight.w500)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class AppCard extends StatelessWidget {
  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.onTap,
    this.borderColor,
    this.color,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final Color? borderColor;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final Widget content = Padding(padding: padding, child: child);
    return AnimatedContainer(
      duration: const Duration(milliseconds: 180),
      curve: Curves.easeOut,
      decoration: BoxDecoration(
        color: color ?? Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: borderColor ?? AppColors.softBorder),
        boxShadow: const [BoxShadow(color: Color(0x141B3329), blurRadius: 22, offset: Offset(0, 8))],
      ),
      clipBehavior: Clip.antiAlias,
      child: onTap == null ? content : Material(color: Colors.transparent, child: InkWell(onTap: onTap, child: content)),
    );
  }
}

class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.status});
  final String status;

  static const Map<String, Color> _statusStyles = {
    'CONFIRMED': AppColors.primary,
    'PENDING_PAYMENT': Color(0xFF8A6535),
    'COMPLETED': Color(0xFF3D5A7B),
    'EXPIRED': Color(0xFF9A5F52),
    'FAILED': Color(0xFF9A5F52),
  };

  @override
  Widget build(BuildContext context) {
    final Color? fg = _statusStyles[status];
    final bool confirmed = status == 'CONFIRMED';
    final bool pending = status == 'PENDING_PAYMENT';
    final bool completed = status == 'COMPLETED';
    final bool expired = status == 'EXPIRED' || status == 'FAILED';
    final Color bg = confirmed
        ? AppColors.sageSoft
        : pending
            ? AppColors.sandSoft
            : completed
                ? AppColors.slateSoft
                : expired
                    ? AppColors.blushSoft
                    : AppColors.muted;
    final Color border = confirmed
        ? AppColors.sageLine
        : pending
            ? AppColors.sandLine
            : completed
                ? const Color(0xFFCFDDEB)
                : expired
                    ? const Color(0xFFEDD2CA)
                    : AppColors.softBorder;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(20), border: Border.all(color: border)),
      child: Text(reservationStatusLabel(status), style: TextStyle(color: fg ?? AppColors.grey, fontSize: 11.5, fontWeight: FontWeight.w700)),
    );
  }
}

class AvailabilityTag extends StatelessWidget {
  const AvailabilityTag({super.key, required this.available, this.availableLabel = 'Disponible', this.unavailableLabel = 'Indisponible'});
  final bool available;
  final String availableLabel;
  final String unavailableLabel;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: available ? AppColors.sageSoft : AppColors.muted,
        borderRadius: BorderRadius.circular(7),
        border: Border.all(color: available ? AppColors.sageLine : AppColors.softBorder),
      ),
      child: Text(
        available ? availableLabel : unavailableLabel,
        style: TextStyle(color: available ? AppColors.primary : AppColors.grey, fontSize: 10.5, fontWeight: FontWeight.w700),
      ),
    );
  }
}

/// Bannière d'en-tête inspirée du tableau de bord administrateur : dégradé
/// pin profond, pastilles décoratives, pastille d'icône givrée et accent sable.
class HeroBanner extends StatelessWidget {
  const HeroBanner({
    super.key,
    required this.kicker,
    required this.title,
    this.subtitle,
    this.icon = Icons.local_gas_station_rounded,
    this.trailing,
    this.footer,
  });

  final String kicker;
  final String title;
  final String? subtitle;
  final IconData icon;
  final Widget? trailing;
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF1B3329), Color(0xFF2F5D4D), Color(0xFF477864)],
        ),
        boxShadow: [BoxShadow(color: AppColors.primary.withValues(alpha: 0.24), blurRadius: 22, offset: const Offset(0, 10))],
      ),
      child: Stack(
        children: [
          Positioned(
            right: -46,
            top: -52,
            child: Container(width: 170, height: 170, decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.08), shape: BoxShape.circle)),
          ),
          Positioned(
            right: 42,
            bottom: -54,
            child: Container(width: 118, height: 118, decoration: BoxDecoration(color: AppColors.sand.withValues(alpha: 0.26), shape: BoxShape.circle)),
          ),
          Positioned(
            right: -10,
            bottom: -26,
            child: Icon(Icons.local_gas_station_rounded, size: 136, color: Colors.white.withValues(alpha: 0.07)),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 18, 16, 18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(13),
                        border: Border.all(color: Colors.white.withValues(alpha: 0.18)),
                      ),
                      child: Icon(icon, size: 22, color: Colors.white),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            kicker.toUpperCase(),
                            style: const TextStyle(color: Color(0xFFC7DED2), fontSize: 10.5, fontWeight: FontWeight.w800, letterSpacing: 0.9),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            title,
                            style: const TextStyle(color: Colors.white, fontSize: 21, fontWeight: FontWeight.w800, letterSpacing: -0.4, height: 1.18),
                          ),
                          if (subtitle != null && subtitle!.trim().isNotEmpty) ...[
                            const SizedBox(height: 5),
                            Text(
                              subtitle!,
                              style: const TextStyle(color: Color(0xFFDCEBE2), fontSize: 12.5, height: 1.4, fontWeight: FontWeight.w500),
                            ),
                          ],
                        ],
                      ),
                    ),
                    if (trailing != null) ...[const SizedBox(width: 8), trailing!],
                  ],
                ),
                if (footer != null) ...[const SizedBox(height: 14), footer!],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// En-tête mobile clair et dynamique : fond sauge/sable très doux, pastilles
/// décoratives, tuile d'icône en dégradé et typographie affirmée.
class MobileHeader extends StatelessWidget {
  const MobileHeader({
    super.key,
    required this.kicker,
    required this.title,
    this.subtitle,
    this.icon = Icons.local_gas_station_rounded,
    this.trailing,
    this.footer,
  });

  final String kicker;
  final String title;
  final String? subtitle;
  final IconData icon;
  final Widget? trailing;
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(26),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFEAF4EE), Color(0xFFF9FCFA), Color(0xFFFDF5E8)],
        ),
        border: Border.all(color: AppColors.sageLine),
        boxShadow: const [BoxShadow(color: Color(0x14284F41), blurRadius: 24, offset: Offset(0, 10))],
      ),
      child: Stack(
        children: [
          Positioned(
            right: -34,
            top: -44,
            child: Container(width: 132, height: 132, decoration: BoxDecoration(color: AppColors.sage.withValues(alpha: 0.16), shape: BoxShape.circle)),
          ),
          Positioned(
            right: 46,
            bottom: -42,
            child: Container(width: 90, height: 90, decoration: BoxDecoration(color: AppColors.sand.withValues(alpha: 0.20), shape: BoxShape.circle)),
          ),
          Positioned(
            right: 6,
            bottom: -16,
            child: Icon(icon, size: 110, color: AppColors.primary.withValues(alpha: 0.06)),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 14, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [Color(0xFF6F9B86), Color(0xFF284F41)],
                        ),
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: [BoxShadow(color: AppColors.primary.withValues(alpha: 0.28), blurRadius: 14, offset: const Offset(0, 6))],
                      ),
                      child: Icon(icon, size: 24, color: Colors.white),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            kicker.toUpperCase(),
                            style: const TextStyle(color: AppColors.sage, fontSize: 10.5, fontWeight: FontWeight.w800, letterSpacing: 1.0),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            title,
                            style: const TextStyle(color: AppColors.black, fontSize: 22, fontWeight: FontWeight.w800, letterSpacing: -0.5, height: 1.14),
                          ),
                          if (subtitle != null && subtitle!.trim().isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(
                              subtitle!,
                              style: const TextStyle(color: AppColors.ink, fontSize: 12.8, height: 1.38, fontWeight: FontWeight.w500),
                            ),
                          ],
                        ],
                      ),
                    ),
                    if (trailing != null) ...[const SizedBox(width: 8), trailing!],
                  ],
                ),
                if (footer != null) ...[const SizedBox(height: 14), footer!],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Barre de navigation flottante, arrondie, pour donner un vrai relief mobile.
class FloatingBottomNav extends StatelessWidget {
  const FloatingBottomNav({
    super.key,
    required this.selectedIndex,
    required this.onDestinationSelected,
    required this.destinations,
  });

  final int selectedIndex;
  final ValueChanged<int> onDestinationSelected;
  final List<NavigationDestination> destinations;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      minimum: const EdgeInsets.fromLTRB(14, 0, 14, 10),
      child: Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(26),
          border: Border.all(color: AppColors.softBorder),
          boxShadow: const [BoxShadow(color: Color(0x261B3329), blurRadius: 26, offset: Offset(0, 10))],
        ),
        child: NavigationBar(
          height: 64,
          selectedIndex: selectedIndex,
          onDestinationSelected: onDestinationSelected,
          backgroundColor: Colors.white,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          indicatorColor: AppColors.sageSoft,
          destinations: destinations,
        ),
      ),
    );
  }
}

/// Tuile de statistique calquée sur les cartes de l'administration : libellé
/// en petites capitales, valeur forte, indication et pastille d'icône colorée.
class StatTileCard extends StatelessWidget {
  const StatTileCard({
    super.key,
    required this.label,
    required this.value,
    this.hint,
    this.icon,
    this.tone = AppColors.primary,
    this.soft = AppColors.sageSoft,
    this.border = AppColors.sageLine,
  });

  final String label;
  final String value;
  final String? hint;
  final IconData? icon;
  final Color tone;
  final Color soft;
  final Color border;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [soft.withValues(alpha: 0.72), Colors.white]),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: border),
        boxShadow: [BoxShadow(color: tone.withValues(alpha: 0.10), blurRadius: 18, offset: const Offset(0, 7))],
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          Positioned(
            right: -24,
            top: -28,
            child: Container(width: 86, height: 86, decoration: BoxDecoration(color: soft, shape: BoxShape.circle)),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 13, 12, 13),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.only(top: 3),
                        child: Text(
                          label.toUpperCase(),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 0.7, color: AppColors.grey, height: 1.25),
                        ),
                      ),
                    ),
                    if (icon != null) ...[
                      const SizedBox(width: 6),
                      Container(
                        width: 34,
                        height: 34,
                        decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(11), border: Border.all(color: border)),
                        child: Icon(icon, size: 18, color: tone),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 6),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(value, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, letterSpacing: -0.7, color: tone == AppColors.primary ? AppColors.black : tone, height: 1.1)),
                ),
                if (hint != null && hint!.trim().isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(hint!, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11.5, color: AppColors.grey, height: 1.3, fontWeight: FontWeight.w600)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class SectionHeader extends StatelessWidget {
  const SectionHeader({super.key, required this.title, this.subtitle, this.trailing, this.icon});
  final String title;
  final String? subtitle;
  final Widget? trailing;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        if (icon != null) ...[
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(color: AppColors.sageSoft, borderRadius: BorderRadius.circular(10), border: Border.all(color: AppColors.sageLine)),
            child: Icon(icon, size: 17, color: AppColors.primary),
          ),
          const SizedBox(width: 10),
        ],
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, letterSpacing: -0.1)),
              if (subtitle != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text(subtitle!, style: Theme.of(context).textTheme.bodySmall)),
            ],
          ),
        ),
        if (trailing != null) trailing!,
      ],
    );
  }
}

class PageTitle extends StatelessWidget {
  const PageTitle({super.key, required this.title, this.subtitle, this.actions = const [], this.icon, this.kicker});
  final String title;
  final String? subtitle;
  final List<Widget> actions;
  final IconData? icon;
  final String? kicker;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 14, 12, 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (icon != null) ...[
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFE3F1E9), Colors.white]),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.sageLine),
                boxShadow: const [BoxShadow(color: Color(0x14284F41), blurRadius: 14, offset: Offset(0, 6))],
              ),
              child: Icon(icon, size: 24, color: AppColors.primary),
            ),
            const SizedBox(width: 12),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (kicker != null && kicker!.trim().isNotEmpty) ...[
                  Text(
                    kicker!.toUpperCase(),
                    style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, letterSpacing: 1.0, color: AppColors.sage),
                  ),
                  const SizedBox(height: 2),
                ],
                Text(title, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontSize: 25, fontWeight: FontWeight.w800, letterSpacing: -0.7, height: 1.12)),
                if (subtitle != null) Padding(padding: const EdgeInsets.only(top: 3), child: Text(subtitle!, style: Theme.of(context).textTheme.bodySmall?.copyWith(fontSize: 12.8, height: 1.35))),
              ],
            ),
          ),
          ...actions,
        ],
      ),
    );
  }
}

class InfoBanner extends StatelessWidget {
  const InfoBanner({super.key, required this.text, this.icon = Icons.info_outline_rounded, this.dark = false});
  final String text;
  final IconData icon;
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final Color fg = dark ? Colors.white : AppColors.ink;
    final Color accent = dark ? Colors.white : AppColors.primary;
    return Container(
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: dark ? AppColors.primary : AppColors.sageSoft,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: dark ? AppColors.primary : AppColors.sageLine),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: accent),
          const SizedBox(width: 9),
          Expanded(child: Text(text, style: TextStyle(fontSize: 12.5, height: 1.4, color: fg))),
        ],
      ),
    );
  }
}

class LoadingView extends StatelessWidget {
  const LoadingView({super.key, this.label});
  final String? label;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(width: 28, height: 28, child: CircularProgressIndicator(strokeWidth: 2.6, color: AppColors.primary)),
          if (label != null) ...[const SizedBox(height: 12), Text(label!, style: Theme.of(context).textTheme.bodySmall)],
        ],
      ),
    );
  }
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.message, this.onRetry, this.retryLabel = 'Réessayer'});
  final String message;
  final VoidCallback? onRetry;
  final String retryLabel;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 58,
              height: 58,
              decoration: BoxDecoration(color: AppColors.blushSoft, borderRadius: BorderRadius.circular(18)),
              child: const Icon(Icons.cloud_off_rounded, size: 28, color: AppColors.blush),
            ),
            const SizedBox(height: 14),
            Text(message, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodyMedium),
            if (onRetry != null) ...[
              const SizedBox(height: 16),
              AppButton(label: retryLabel, onPressed: onRetry, outlined: true, expanded: false, icon: Icons.refresh_rounded, height: 44, compact: true),
            ],
          ],
        ),
      ),
    );
  }
}

class EmptyView extends StatelessWidget {
  const EmptyView({super.key, required this.icon, required this.title, this.subtitle});
  final IconData icon;
  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    return FadeSlideIn(
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(
                width: 148,
                height: 112,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    Positioned(left: 12, top: 8, child: _circle(64, AppColors.sageSoft)),
                    Positioned(right: 8, top: 2, child: _circle(38, AppColors.sandSoft)),
                    Positioned(right: 24, bottom: 6, child: _circle(22, AppColors.slateSoft)),
                    Positioned(left: 26, bottom: 2, child: _circle(14, AppColors.sage.withValues(alpha: 0.16))),
                    Container(
                      width: 64,
                      height: 64,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(22),
                        border: Border.all(color: AppColors.softBorder),
                        boxShadow: const [BoxShadow(color: Color(0x14243A32), blurRadius: 18, offset: Offset(0, 8))],
                      ),
                      child: Icon(icon, color: AppColors.primary, size: 30),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Text(title, style: Theme.of(context).textTheme.titleMedium, textAlign: TextAlign.center),
              if (subtitle != null) ...[
                const SizedBox(height: 6),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 300),
                  child: Text(subtitle!, style: Theme.of(context).textTheme.bodySmall?.copyWith(height: 1.45), textAlign: TextAlign.center),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  static Widget _circle(double size, Color color) {
    return Container(width: size, height: size, decoration: BoxDecoration(color: color, shape: BoxShape.circle));
  }
}

class DetailRow extends StatelessWidget {
  const DetailRow({super.key, required this.label, required this.value, this.emphasize = false, this.valueWidget});
  final String label;
  final String value;
  final bool emphasize;
  final Widget? valueWidget;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: Text(label, style: Theme.of(context).textTheme.bodySmall?.copyWith(fontSize: 13))),
          const SizedBox(width: 12),
          valueWidget ??
              Flexible(
                child: Text(
                  value,
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    fontSize: emphasize ? 15 : 13.5,
                    fontWeight: emphasize ? FontWeight.w800 : FontWeight.w600,
                    color: AppColors.black,
                  ),
                ),
              ),
        ],
      ),
    );
  }
}

void showMessage(BuildContext context, String text) {
  final ScaffoldMessengerState messenger = ScaffoldMessenger.of(context);
  messenger.hideCurrentSnackBar();
  messenger.showSnackBar(SnackBar(content: Text(text), duration: const Duration(seconds: 3)));
}

Future<bool> showConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  String confirmLabel = 'Confirmer',
  String cancelLabel = 'Annuler',
}) async {
  final bool? result = await showDialog<bool>(
    context: context,
    builder: (BuildContext dialogContext) {
      return AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: Text(cancelLabel)),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.primary, foregroundColor: Colors.white, elevation: 0),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(confirmLabel),
          ),
        ],
      );
    },
  );
  return result ?? false;
}

PreferredSizeWidget appBarFor(BuildContext context, String title, {List<Widget>? actions}) {
  return AppBar(
    title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
    actions: actions,
    bottom: const PreferredSize(
      preferredSize: Size.fromHeight(1),
      child: Divider(height: 1, color: AppColors.softBorder),
    ),
  );
}

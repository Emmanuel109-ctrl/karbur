import 'package:flutter/material.dart';

import '../theme.dart';
import '../widgets/common.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const AppLogo(size: 64),
            const SizedBox(height: 18),
            Text('Karbur', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 4),
            const Text('Le plein, sans attente.', style: TextStyle(fontSize: 12.5, color: AppColors.grey, fontWeight: FontWeight.w600)),
            const SizedBox(height: 22),
            const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.2, color: AppColors.black)),
          ],
        ),
      ),
    );
  }
}

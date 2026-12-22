import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'api/api_client.dart';
import 'screens/agent_shell.dart';
import 'screens/auth_screens.dart';
import 'screens/client_shell.dart';
import 'screens/splash_screen.dart';
import 'screens/welcome_screen.dart';
import 'state/app_state.dart';
import 'theme.dart';
import 'widgets/common.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final AppState appState = AppState(ApiClient());
  runApp(ChangeNotifierProvider<AppState>.value(value: appState, child: const StationsApp()));
}

class StationsApp extends StatefulWidget {
  const StationsApp({super.key});

  @override
  State<StationsApp> createState() => _StationsAppState();
}

class _StationsAppState extends State<StationsApp> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<AppState>().init();
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Stations Carburant',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      home: const RootGate(),
    );
  }
}

class RootGate extends StatelessWidget {
  const RootGate({super.key});

  @override
  Widget build(BuildContext context) {
    final AppState app = context.watch<AppState>();
    if (app.initializing) return const SplashScreen();
    final user = app.user;
    if (user == null) return const WelcomeScreen();
    if (user.role == 'AGENT') return const AgentShell();
    if (user.role == 'ADMIN' || user.role == 'STATION_ADMIN') return const AdminMobileScreen();
    return const ClientShell();
  }
}

/// Un administrateur se connecte sur le tableau de bord web ; sur mobile, un simple ecran d'information.
class AdminMobileScreen extends StatelessWidget {
  const AdminMobileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final AppState app = context.watch<AppState>();
    return Scaffold(
      appBar: appBarFor(context, 'Administration'),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Padding(
            padding: const EdgeInsets.all(28),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const AppLogo(size: 56),
                const SizedBox(height: 18),
                Text('Tableau de bord web', style: Theme.of(context).textTheme.titleLarge, textAlign: TextAlign.center),
                const SizedBox(height: 8),
                Text(
                  'Le compte administrateur (${app.user?.phone}) se connecte au tableau de bord sécurisé depuis un navigateur, pour gérer le réseau ou sa station. Cette application mobile est réservée aux clients et aux agents de station.',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
                const SizedBox(height: 24),
                AppButton(
                  label: 'Se déconnecter',
                  outlined: true,
                  icon: Icons.logout_rounded,
                  onPressed: () async {
                    final NavigatorState navigator = Navigator.of(context);
                    await app.logout();
                    navigator.popUntil((route) => route.isFirst);
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

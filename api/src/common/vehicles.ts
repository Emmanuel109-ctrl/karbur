/** Types d'engins proposes aux clients (profil et reservation). */
export const VEHICLE_TYPES = ['MOTO', 'TRICYCLE', 'VOITURE', 'PICKUP', 'CAMION', 'JERRICAN', 'AUTRE'] as const;

export const VEHICLE_LABELS: Record<string, string> = {
  MOTO: 'Moto',
  TRICYCLE: 'Tricycle',
  VOITURE: 'Voiture',
  PICKUP: 'Pick-up',
  CAMION: 'Camion',
  JERRICAN: 'Jerricans',
  AUTRE: 'Autre engin',
};

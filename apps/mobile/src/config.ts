/**
 * URL de l'API ImmuniQ.
 * Priorité : EXPO_PUBLIC_API_URL (fichier .env ou variable d'environnement).
 * - Sur émulateur Android : http://10.0.2.2:3000/api/v1
 * - Sur appareil physique : http://<IP-LAN-du-PC>:3000/api/v1
 * - Sur iOS simulateur : http://localhost:3000/api/v1
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';

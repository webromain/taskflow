import path from 'node:path';
import dotenv from 'dotenv';

// Hors Docker : charge le .env racine du monorepo.
// Dans Docker, les variables sont injectées par docker-compose et ce fichier n'existe pas.
dotenv.config({ path: path.resolve(import.meta.dirname, '../../.env'), quiet: true });

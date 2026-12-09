import './loadEnv';
import { createApp } from './app';
import { parseEnv } from './config/env';
import { checkDatabase, prisma } from './lib/prisma';

const env = parseEnv(process.env);
const app = createApp({
  corsOrigin: env.CORS_ORIGIN,
  jwtSecret: env.JWT_SECRET,
  secureCookies: env.NODE_ENV === 'production',
  checkDb: checkDatabase,
});

const server = app.listen(env.PORT, () => {
  console.log(`🚀 API TaskFlow démarrée sur http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string) {
  console.log(`${signal} reçu, arrêt du serveur...`);
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

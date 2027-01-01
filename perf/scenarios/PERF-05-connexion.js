import {
  appeler,
  compteDuVu,
  donnees,
  lire,
  optionsCommunes,
  resumer,
  SANS_ERREUR,
  secondes,
  verifier,
} from '../lib/commun.js';

export const options = {
  ...optionsCommunes,
  vus: 10,
  duration: `${secondes(30)}s`,
  thresholds: { ...SANS_ERREUR, http_req_duration: ['p(95)<1000'] },
};

export default function () {
  // Un compte par VU : la limite de tentatives compte aussi les connexions EN COURS, donc plus de
  // 5 connexions simultanées sur un même e-mail seraient refusées (429), même avec le bon mot de passe.
  const { id, email } = compteDuVu(donnees.membres);
  const res = appeler('POST', '/auth/login', { corps: { email, password: donnees.motDePasse } });
  verifier(res, 200, {
    'bon utilisateur': (b) => b.user.id === id && b.user.email === email,
    'aucun hash renvoyé': (b) => !('passwordHash' in b.user),
    'cookie de session posé': () => res.cookies.taskflow_session?.[0].http_only === true,
  });
}

export const handleSummary = resumer(
  {
    id: 'PERF-05',
    titre: 'Connexion',
    objectif: 'POST /auth/login (bcrypt) : temps de réponse et débit maximal',
    charge: '10 VU sans pause, 30 s',
  },
  {
    remarque: (data) =>
      `débit maximal : ${lire(data, 'http_reqs', 'rate').toFixed(1)} connexions par seconde`,
  },
);

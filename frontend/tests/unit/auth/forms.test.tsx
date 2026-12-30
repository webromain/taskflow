import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { queryKeys } from '../../../src/api/queryKeys';
import { jsonResponse } from '../../utils';
import { alice, apiError, mockApi, renderApp, session, unauthorized } from './helpers';

const field = (label: RegExp | string) => screen.getByLabelText(label);
const submit = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const location = () => screen.getByTestId('location').textContent;

async function fill(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    const input = field(new RegExp(`^${label}`));
    await userEvent.clear(input);
    if (value) await userEvent.type(input, value);
  }
}

describe('UT-FRONT-AUTH : page Connexion', () => {
  const open = async (login: () => Response | Promise<Response>) => {
    const api = mockApi({ 'GET /api/auth/me': unauthorized, 'POST /api/auth/login': login });
    renderApp('/login');
    await screen.findByRole('heading', { level: 1, name: 'Connexion' });
    return api;
  };

  it('UT-FRONT-AUTH-21 : champs vides → erreurs sous les champs, focus sur le premier, aucun appel', async () => {
    const { sent } = await open(() => jsonResponse(session(alice)));

    await submit('Se connecter');

    expect(screen.getByText("L'adresse e-mail est obligatoire")).toBeInTheDocument();
    expect(screen.getByText('Le mot de passe est obligatoire')).toBeInTheDocument();
    expect(field(/Adresse e-mail/)).toHaveFocus();
    expect(field(/Adresse e-mail/)).toHaveAttribute('aria-invalid', 'true');
    expect(sent('POST /api/auth/login')).toHaveLength(0);

    await userEvent.type(field(/Adresse e-mail/), 'a');
    expect(screen.queryByText("L'adresse e-mail est obligatoire")).not.toBeInTheDocument();
  });

  it('UT-FRONT-AUTH-22 : envoie l’e-mail normalisé', async () => {
    const { sent } = await open(() => jsonResponse(session(alice)));

    await fill({ 'Adresse e-mail': 'ALICE@test.fr', 'Mot de passe': 'Password123' });
    await submit('Se connecter');

    await waitFor(() => expect(location()).toBe('/'));
    expect(sent('POST /api/auth/login')).toEqual([
      { email: 'alice@test.fr', password: 'Password123' },
    ]);
  });

  it.each([
    [401, 'UNAUTHORIZED', 'Email ou mot de passe incorrect'],
    [429, 'TOO_MANY_REQUESTS', 'Trop de tentatives de connexion. Réessayez dans une minute.'],
  ])('UT-FRONT-AUTH-23 : réponse %i → message du serveur, saisie conservée', async (...error) => {
    await open(() => apiError(...error));

    await fill({ 'Adresse e-mail': 'alice@test.fr', 'Mot de passe': 'Mauvais123' });
    await submit('Se connecter');

    expect(await screen.findByRole('alert')).toHaveTextContent(error[2]);
    expect(location()).toBe('/login');
    expect(field(/Adresse e-mail/)).toHaveValue('alice@test.fr');
    expect(screen.queryByText(/Votre session est terminée/)).not.toBeInTheDocument();
  });

  it('UT-FRONT-AUTH-24 : serveur injoignable → message explicite, nouvel essai possible', async () => {
    await open(() => Promise.reject(new TypeError('Failed to fetch')));

    await fill({ 'Adresse e-mail': 'alice@test.fr', 'Mot de passe': 'Password123' });
    await submit('Se connecter');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de contacter le serveur',
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Se connecter' })).toBeEnabled());
  });

  it('UT-FRONT-AUTH-25 : bouton désactivé pendant l’envoi, une seule requête', async () => {
    const { sent } = await open(() => new Promise(() => {}));

    await fill({ 'Adresse e-mail': 'alice@test.fr', 'Mot de passe': 'Password123' });
    await userEvent.dblClick(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Se connecter/ })).toBeDisabled(),
    );
    expect(sent('POST /api/auth/login')).toHaveLength(1);
  });

  it('UT-FRONT-AUTH-26 : autocomplete adapté aux gestionnaires de mots de passe', async () => {
    await open(unauthorized);
    expect(field(/Adresse e-mail/)).toHaveAttribute('autocomplete', 'username');
    expect(field(/Mot de passe/)).toHaveAttribute('autocomplete', 'current-password');
  });
});

describe('UT-FRONT-AUTH : page Inscription', () => {
  const valid = {
    Nom: 'Alice Martin',
    'Adresse e-mail': 'alice@test.fr',
    'Mot de passe': 'Password123',
    'Confirmer le mot de passe': 'Password123',
  };
  const open = async (register: () => Response) => {
    const api = mockApi({ 'GET /api/auth/me': unauthorized, 'POST /api/auth/register': register });
    renderApp('/register');
    await screen.findByRole('heading', { level: 1, name: 'Inscription' });
    return api;
  };

  it('UT-FRONT-AUTH-27 : crée le compte (sans envoyer la confirmation) et connecte', async () => {
    const { sent } = await open(() => jsonResponse(session(alice), 201));

    await fill(valid);
    await submit('Créer mon compte');

    await waitFor(() => expect(location()).toBe('/'));
    expect(screen.getByText('Bienvenue sur TaskFlow, Alice Martin !')).toBeInTheDocument();
    expect(sent('POST /api/auth/register')).toEqual([
      { name: 'Alice Martin', email: 'alice@test.fr', password: 'Password123' },
    ]);
  });

  it('UT-FRONT-AUTH-28 : confirmation différente → erreur sous la confirmation, aucun appel', async () => {
    const { sent } = await open(() => jsonResponse(session(alice), 201));

    await fill({ ...valid, 'Confirmer le mot de passe': 'Password124' });
    await submit('Créer mon compte');

    expect(screen.getByText('Les mots de passe ne correspondent pas')).toBeInTheDocument();
    expect(field(/Confirmer le mot de passe/)).toHaveFocus();
    expect(sent('POST /api/auth/register')).toHaveLength(0);
  });

  it('UT-FRONT-AUTH-29 : e-mail déjà utilisé (409) → erreur sous le champ e-mail', async () => {
    await open(() => apiError(409, 'CONFLICT', 'Cette adresse e-mail est déjà utilisée'));

    await fill(valid);
    await submit('Créer mon compte');

    const error = await screen.findByText('Cette adresse e-mail est déjà utilisée');
    expect(field(/Adresse e-mail/)).toHaveAttribute('aria-describedby', error.id);
    expect(field(/Adresse e-mail/)).toHaveFocus();
  });

  it('UT-FRONT-AUTH-30 : erreurs de validation du serveur affichées sous leurs champs', async () => {
    await open(() =>
      apiError(400, 'VALIDATION_ERROR', 'Données invalides', [
        { field: 'name', message: 'Le nom contient un caractère interdit' },
      ]),
    );

    await fill(valid);
    await submit('Créer mon compte');

    const error = await screen.findByText('Le nom contient un caractère interdit');
    expect(field(/^Nom/)).toHaveAttribute('aria-describedby', error.id);
  });
});

describe('UT-FRONT-AUTH : page Profil', () => {
  const open = async (patch: () => Response) => {
    const api = mockApi({
      'GET /api/auth/me': () => jsonResponse(session(alice)),
      'PATCH /api/users/me': patch,
    });
    const { queryClient } = renderApp('/profile');
    await screen.findByRole('heading', { level: 1, name: 'Mon profil' });
    return { ...api, queryClient };
  };
  const passwords = {
    'Mot de passe actuel': 'Password123',
    'Nouveau mot de passe': 'Nouveau123',
    'Confirmer le nouveau mot de passe': 'Nouveau123',
  };

  it('UT-FRONT-AUTH-31 : affiche les informations du compte', async () => {
    await open(() => jsonResponse(session(alice)));

    expect(field(/^Nom/)).toHaveValue('Alice Martin');
    expect(field(/Adresse e-mail/)).toHaveValue('alice@test.fr');
    expect(screen.getByText('Membre depuis le 1 décembre 2026')).toBeInTheDocument();
  });

  it('UT-FRONT-AUTH-32 : n’envoie que le champ modifié et met à jour la barre de navigation', async () => {
    const updated = { ...alice, name: 'Alice Durand' };
    const { sent, queryClient } = await open(() => jsonResponse(session(updated)));

    await fill({ Nom: '  Alice Durand ' });
    await submit('Enregistrer');

    expect(await screen.findByText('Profil mis à jour')).toBeInTheDocument();
    expect(sent('PATCH /api/users/me')).toEqual([{ name: 'Alice Durand' }]);
    expect(field(/^Nom/)).toHaveValue('Alice Durand');
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(nav).getByRole('link', { name: /Alice Durand/ })).toBeInTheDocument();
    expect(queryClient.getQueryData(queryKeys.me)).toEqual({ user: updated });
  });

  it('UT-FRONT-AUTH-33 : sans modification, aucun appel', async () => {
    const { sent } = await open(() => jsonResponse(session(alice)));

    await submit('Enregistrer');

    expect(await screen.findByText('Aucune modification à enregistrer')).toBeInTheDocument();
    expect(sent('PATCH /api/users/me')).toHaveLength(0);
  });

  it('UT-FRONT-AUTH-34 : e-mail déjà pris (409) → erreur sous le champ', async () => {
    await open(() => apiError(409, 'CONFLICT', 'Cette adresse e-mail est déjà utilisée'));

    await fill({ 'Adresse e-mail': 'bob@test.fr' });
    await submit('Enregistrer');

    const error = await screen.findByText('Cette adresse e-mail est déjà utilisée');
    expect(field(/Adresse e-mail/)).toHaveAttribute('aria-describedby', error.id);
  });

  it('UT-FRONT-AUTH-35 : change le mot de passe puis vide les champs', async () => {
    const { sent } = await open(() => jsonResponse(session(alice)));

    await fill(passwords);
    await submit('Changer le mot de passe');

    expect(await screen.findByText('Mot de passe modifié')).toBeInTheDocument();
    expect(sent('PATCH /api/users/me')).toEqual([
      { currentPassword: 'Password123', newPassword: 'Nouveau123' },
    ]);
    for (const label of Object.keys(passwords)) {
      expect(field(new RegExp(`^${label}`))).toHaveValue('');
    }
  });

  it('UT-FRONT-AUTH-36 : mot de passe actuel incorrect (401) → erreur sous le champ, session conservée', async () => {
    const message = 'Mot de passe actuel incorrect';
    const { sent } = await open(() =>
      apiError(401, 'UNAUTHORIZED', message, [{ field: 'currentPassword', message }]),
    );

    await fill(passwords);
    await submit('Changer le mot de passe');

    const error = await screen.findByText(message);
    expect(field(/^Mot de passe actuel/)).toHaveAttribute('aria-describedby', error.id);
    await waitFor(() => expect(sent('GET /api/auth/me')).toHaveLength(2)); // session revérifiée
    expect(location()).toBe('/profile');
    expect(screen.queryByText(/Votre session est terminée/)).not.toBeInTheDocument();
  });

  it('UT-FRONT-AUTH-37 : session expirée pendant l’enregistrement → retour à la connexion', async () => {
    const { routes } = await open(unauthorized);
    routes['GET /api/auth/me'] = unauthorized;

    await fill({ Nom: 'Alice Durand' });
    await submit('Enregistrer');

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeInTheDocument();
    expect(screen.getByText(/Votre session est terminée/)).toBeInTheDocument();
  });

  it('UT-FRONT-AUTH-38 : nouveau mot de passe trop faible ou non confirmé → aucun appel', async () => {
    const { sent } = await open(() => jsonResponse(session(alice)));

    await fill({ ...passwords, 'Nouveau mot de passe': 'court1' });
    await submit('Changer le mot de passe');

    expect(
      screen.getByText('Le mot de passe doit contenir au moins 8 caractères'),
    ).toBeInTheDocument();
    expect(screen.getByText('Les mots de passe ne correspondent pas')).toBeInTheDocument();
    expect(sent('PATCH /api/users/me')).toHaveLength(0);
  });
});

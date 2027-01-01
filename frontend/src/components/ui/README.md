# Kit UI (propriétaire : Romain)

Composants réutilisables, tous importables depuis `components/ui` :

```tsx
import { Button, FormField, Input, useToast } from '../../components/ui';
```

| Composant                                  | Usage                                                                                                                                                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Button`                                   | `variant` = `primary` \| `secondary` \| `danger` \| `ghost` \| `onColor` \| `onColorGhost` (sur un aplat de couleur), `size` = `sm` \| `md` \| `icon`, `loading` (spinner + désactivé). `type="button"` par défaut |
| `Input`, `Select`, `Textarea`              | Champs stylés ; `invalid` pose `aria-invalid` et la bordure rouge. `Select` prend `options` et un `placeholder` facultatif (valeur `""`) ; `compact` dans une ligne de liste                                       |
| `FormField`                                | Libellé + erreur/aide reliés au champ (render prop)                                                                                                                                                                |
| `Modal`                                    | Fenêtre accessible : Échap, clic sur le fond, focus piégé puis restauré. `dismissible={false}` pendant un enregistrement                                                                                           |
| `ConfirmDialog`                            | Confirmation avant une action irréversible (`danger`, `loading`)                                                                                                                                                   |
| `ToastProvider` / `useToast`               | Notifications : `toast.success()`, `toast.error()`, `toast.info()`. Le provider est déjà monté dans `main.tsx` et dans `renderWithProviders` (tests)                                                               |
| `Badge`                                    | `tone` = `neutral` \| `info` \| `success` \| `warning` \| `danger` ; raccourcis `TaskStatusBadge`, `TaskPriorityBadge`, `DueBadge` (« En retard » / « Échéance proche »)                                           |
| `EmptyState`                               | Liste vide : titre, description, action                                                                                                                                                                            |
| `Spinner`                                  | Chargement (`role="status"`)                                                                                                                                                                                       |
| `StatusSelect`                             | Statut modifiable dans une ligne de liste, même pastille que `TaskStatusBadge`                                                                                                                                     |
| `StatusBar`                                | Répartition des tâches par statut (décorative : toujours écrire les nombres à côté)                                                                                                                                |
| `Avatar`, `ProjectMark`                    | Initiales d'une personne (rond), d'un projet (carré à sa couleur)                                                                                                                                                  |
| `StatusIcon`, `PriorityIcon`, `ActionIcon` | Pictogrammes, à la couleur du texte qui les entoure                                                                                                                                                                |

## Couleurs

Définies dans `src/index.css` (`@theme`).

- `todo`, `doing`, `done`, `late`, `soon` : aplats clairs qui portent toujours le même sens, chacun avec sa couleur de texte (`-ink`). Pour un statut, passer par `STATUS_FILL`.
- `project-*` : couleurs denses, réservées aux projets. `projectColor(nom)` choisit la couleur à partir du nom : deux projets peuvent avoir la même.
- `ink` : textes, fonds et boutons principaux. `brand` : contour de focus.

## Formulaire type

```tsx
<FormField label="Adresse e-mail" required error={errors.email}>
  {(field) => <Input {...field} type="email" name="email" />}
</FormField>
<Button type="submit" loading={mutation.isPending}>Se connecter</Button>
```

`field` contient `id`, `invalid`, `aria-describedby` et `aria-required` : il suffit de l'étaler sur le contrôle.

## Tests

`frontend/tests/unit/ui/` (identifiants `UT-UI-*`).

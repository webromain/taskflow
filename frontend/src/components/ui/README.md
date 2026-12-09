# Kit UI (propriétaire : Romain)

Composants réutilisables, tous importables depuis `components/ui` :

```tsx
import { Button, FormField, Input, useToast } from '../../components/ui';
```

| Composant                     | Usage                                                                                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Button`                      | `variant` = `primary` \| `secondary` \| `danger` \| `ghost`, `size` = `sm` \| `md`, `loading` (spinner + désactivé). `type="button"` par défaut                          |
| `Input`, `Select`, `Textarea` | Champs stylés ; `invalid` pose `aria-invalid` et la bordure rouge. `Select` prend `options` et un `placeholder` facultatif (valeur `""`)                                 |
| `FormField`                   | Libellé + erreur/aide reliés au champ (render prop)                                                                                                                      |
| `Modal`                       | Fenêtre accessible : Échap, clic sur le fond, focus piégé puis restauré. `dismissible={false}` pendant un enregistrement                                                 |
| `ConfirmDialog`               | Confirmation avant une action irréversible (`danger`, `loading`)                                                                                                         |
| `ToastProvider` / `useToast`  | Notifications : `toast.success()`, `toast.error()`, `toast.info()`. Le provider est déjà monté dans `main.tsx` et dans `renderWithProviders` (tests)                     |
| `Badge`                       | `tone` = `neutral` \| `info` \| `success` \| `warning` \| `danger` ; raccourcis `TaskStatusBadge`, `TaskPriorityBadge`, `DueBadge` (« En retard » / « Échéance proche ») |
| `EmptyState`                  | Liste vide : titre, description, action                                                                                                                                  |
| `Spinner`                     | Chargement (`role="status"`)                                                                                                                                             |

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

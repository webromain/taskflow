import { useLocation } from 'react-router';

/** Affiche l'adresse courante, pour vérifier les redirections. */
export function LocationProbe() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

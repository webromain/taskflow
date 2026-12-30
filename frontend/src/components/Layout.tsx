import { useMutation } from '@tanstack/react-query';
import type { PublicUser } from '@taskflow/shared';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '../features/auth/authContext';
import { Button, useToast } from './ui';

const navItems = [
  { to: '/', label: 'Tableau de bord' },
  { to: '/tasks', label: 'Tâches' },
  { to: '/projects', label: 'Projets' },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-indigo-50 text-indigo-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return navItems.map((item) => (
    // end seulement pour « / » : « Projets » reste surligné sur /projects/:id.
    <NavLink
      key={item.to}
      to={item.to}
      end={item.to === '/'}
      className={linkClass}
      onClick={onNavigate}
    >
      {item.label}
    </NavLink>
  ));
}

/** Lien vers le profil (nom de l'utilisateur) et bouton Déconnexion. */
function AccountItems({ user, onNavigate }: { user: PublicUser; onNavigate?: () => void }) {
  const { logout } = useAuth();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: logout,
    onSuccess: () => toast.info('Déconnexion réussie'),
    // Le cookie est toujours valide : on ne fait pas croire à une déconnexion.
    onError: () => toast.error('La déconnexion a échoué. Réessayez.'),
  });

  return (
    <>
      <NavLink to="/profile" className={linkClass} onClick={onNavigate} title={user.name}>
        <span className="block max-w-40 truncate">
          <span className="sr-only">Mon profil : </span>
          {user.name}
        </span>
      </NavLink>
      <Button
        variant="ghost"
        className="max-md:-ml-1"
        loading={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        Déconnexion
      </Button>
    </>
  );
}

/** Navigation d'un utilisateur connecté : barre sur grand écran, menu repliable sur mobile. */
function UserNavigation({ user }: { user: PublicUser }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <nav
        aria-label="Navigation principale"
        className="hidden flex-1 items-center gap-1 pl-6 md:flex"
      >
        <NavItems />
        <div className="ml-auto flex items-center gap-1">
          <AccountItems user={user} />
        </div>
      </nav>

      <button
        type="button"
        className="rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
        aria-expanded={menuOpen}
        aria-controls="mobile-menu"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>

      {menuOpen && (
        <nav
          id="mobile-menu"
          aria-label="Navigation mobile"
          className="-mx-4 basis-[calc(100%+2rem)] border-t border-slate-200 px-4 py-2 md:hidden"
        >
          <NavItems onNavigate={closeMenu} />
          <div className="mt-2 border-t border-slate-200 pt-2">
            <AccountItems user={user} onNavigate={closeMenu} />
          </div>
        </nav>
      )}
    </>
  );
}

export default function Layout() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between px-4">
          <Link to="/" className="flex h-16 items-center gap-2 text-lg font-bold text-slate-900">
            <span
              className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white"
              aria-hidden
            >
              ✓
            </span>
            TaskFlow
          </Link>
          {/* key : le menu se referme si le compte change */}
          {user && <UserNavigation key={user.id} user={user} />}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        TaskFlow · Projet M1 DEV1
      </footer>
    </div>
  );
}

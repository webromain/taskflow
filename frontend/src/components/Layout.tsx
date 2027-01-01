import { useMutation } from '@tanstack/react-query';
import type { PublicUser } from '@taskflow/shared';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '../features/auth/authContext';
import { Avatar, Button, cx, useToast } from './ui';

const navItems = [
  {
    to: '/',
    label: 'Tableau de bord',
    icon: 'M3 3h6v8H3zM11 3h6v4h-6zM11 9h6v8h-6zM3 13h6v4H3z',
  },
  {
    to: '/tasks',
    label: 'Tâches',
    icon: 'M3 5.5l1.5 1.5L7 4M3 13.5L4.5 15 7 12M10 5.5h7M10 13.5h7',
  },
  { to: '/projects', label: 'Projets', icon: 'M2.5 5h5l2 2.5h8V16h-15z' },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cx(
    'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
    isActive ? 'bg-ink-900 text-white' : 'text-ink-700 hover:bg-ink-100 hover:text-ink-900',
  );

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
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
        className="shrink-0"
        aria-hidden
      >
        <path d={item.icon} />
      </svg>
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
      <NavLink
        to="/profile"
        // Même style que le menu, en plus haut pour loger les initiales.
        className={(state) => cx(linkClass(state), 'py-2')}
        onClick={onNavigate}
        title={user.name}
      >
        <Avatar name={user.name} />
        <span className="block min-w-0 truncate">
          <span className="sr-only">Mon profil : </span>
          {user.name}
        </span>
      </NavLink>
      <Button
        variant="ghost"
        className="mt-1 ml-10"
        loading={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        Déconnexion
      </Button>
    </>
  );
}

/** Navigation d'un utilisateur connecté : colonne sur grand écran, menu repliable en dessous. */
function UserNavigation({ user }: { user: PublicUser }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <nav aria-label="Navigation principale" className="hidden flex-1 flex-col gap-1 pt-6 lg:flex">
        <NavItems />
        <div className="mt-auto">
          <AccountItems user={user} />
        </div>
      </nav>

      <button
        type="button"
        className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-ink-900 hover:bg-ink-100 focus-visible:outline-2 focus-visible:outline-brand-600 lg:hidden"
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
          className="-mx-1 basis-[calc(100%+0.5rem)] pb-4 lg:hidden"
        >
          <NavItems onNavigate={closeMenu} />
          <div className="mt-3 border-t border-ink-200 pt-3">
            <AccountItems user={user} onNavigate={closeMenu} />
          </div>
        </nav>
      )}
    </>
  );
}

/** Trois colonnes, une par statut. */
function Logo() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-ink-900" />
      <rect x="7" y="8" width="5" height="16" rx="2" className="fill-todo" />
      <rect x="13.5" y="8" width="5" height="11" rx="2" className="fill-doing" />
      <rect x="20" y="8" width="5" height="7" rx="2" className="fill-done" />
    </svg>
  );
}

export default function Layout() {
  const { user } = useAuth();

  return (
    <div
      className={cx(
        'flex min-h-screen flex-col',
        user &&
          'relative lg:pl-60 lg:before:absolute lg:before:inset-y-0 lg:before:left-0 lg:before:w-60 lg:before:bg-white',
      )}
    >
      {/* Bandeau en haut ; connecté et sur grand écran, il devient la colonne de gauche. */}
      <header
        className={cx(
          'flex flex-wrap items-center justify-between px-4 sm:px-8',
          user
            ? 'bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:w-60 lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-start lg:overflow-y-auto lg:px-4 lg:pb-5'
            : 'mx-auto w-full max-w-6xl',
        )}
      >
        <Link
          to="/"
          className={cx(
            'flex h-16 shrink-0 items-center gap-2.5 rounded-xl text-lg font-bold tracking-[-0.02em] focus-visible:outline-2 focus-visible:outline-brand-600',
            user && 'lg:mt-2 lg:px-3',
          )}
        >
          <Logo />
          TaskFlow
        </Link>
        {/* key : le menu se referme si le compte change */}
        {user && <UserNavigation key={user.id} user={user} />}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-9">
        <Outlet />
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-6 text-xs text-ink-500 sm:px-8">
        TaskFlow, projet M1 DEV1
      </footer>
    </div>
  );
}

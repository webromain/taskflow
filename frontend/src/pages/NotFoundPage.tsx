import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <div className="max-w-lg py-10 sm:py-16">
      <p className="flex gap-2 text-7xl leading-none font-bold">
        <span className="sr-only">404</span>
        {['bg-todo text-todo-ink', 'bg-doing text-doing-ink', 'bg-done text-done-ink'].map(
          (fill, i) => (
            <span
              key={fill}
              aria-hidden
              className={`grid h-28 w-24 place-items-center rounded-2xl ${fill}`}
            >
              {'404'[i]}
            </span>
          ),
        )}
      </p>
      <h1 className="mt-6 text-[34px] leading-10 font-bold tracking-[-0.035em]">
        Page introuvable
      </h1>
      <p className="mt-2 text-ink-600">La page demandée n’existe pas ou a été déplacée.</p>
      <Link
        to="/"
        className="mt-6 inline-flex h-11 items-center rounded-full bg-ink-900 px-5 text-sm font-semibold text-white hover:bg-ink-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        Retour à l’accueil
      </Link>
    </div>
  );
}

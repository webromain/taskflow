interface PagePlaceholderProps {
  title: string;
  owner: 'Nicolas' | 'Romain';
  sprint: number;
}

/** Page temporaire : à remplacer par la vraie page par son propriétaire. */
export default function PagePlaceholder({ title, owner, sprint }: PagePlaceholderProps) {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-4 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
        Page en construction · {owner} · sprint {sprint}
      </p>
    </div>
  );
}

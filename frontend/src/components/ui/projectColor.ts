/** Classes écrites en entier : Tailwind ne génère que celles qu'il trouve dans le code. */
const PROJECT_COLORS = [
  'bg-project-cobalt',
  'bg-project-pine',
  'bg-project-magenta',
  'bg-project-violet',
  'bg-project-ochre',
  'bg-project-teal',
] as const;

/** Couleur d'un projet, tirée de son nom : la même partout, sans rien enregistrer en base. */
export function projectColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)!) % 9973;
  return PROJECT_COLORS[hash % PROJECT_COLORS.length]!;
}

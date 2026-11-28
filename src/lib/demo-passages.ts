export type DemoPassage = {
  id: string;
  reference: string;
  book: string;
  chapter: number;
  text: string;
  theme: string;
  context: string;
};

export const demoPassages: DemoPassage[] = [
  {
    id: "psaume-23-1",
    reference: "Psaume 23:1",
    book: "Psaumes",
    chapter: 23,
    text: "L’Éternel est mon berger: je ne manquerai de rien.",
    theme: "Confiance",
    context: "Le Psaume 23 est présenté comme un cantique de David. Il comprend six versets.",
  },
  {
    id: "genese-1-1",
    reference: "Genèse 1:1",
    book: "Genèse",
    chapter: 1,
    text: "Au commencement, Dieu créa les cieux et la terre.",
    theme: "Commencement",
    context: "Ce verset ouvre le premier chapitre de la Genèse. La source propose le chapitre complet à consulter.",
  },
  {
    id: "matthieu-6-33",
    reference: "Matthieu 6:33",
    book: "Matthieu",
    chapter: 6,
    text: "Cherchez premièrement le royaume et la justice de Dieu; et toutes ces choses vous seront données par-dessus.",
    theme: "Priorités",
    context: "Pour lire ce verset dans son passage, consultez Matthieu 6:25–34 dans le chapitre complet.",
  },
  {
    id: "jean-3-16",
    reference: "Jean 3:16",
    book: "Jean",
    chapter: 3,
    text: "Car Dieu a tant aimé le monde qu’il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu’il ait la vie éternelle.",
    theme: "Amour",
    context: "Ce verset se trouve dans l’échange entre Jésus et Nicodème (Jean 3:1–21). Consultez le passage complet pour son contexte.",
  },
];

export const translationLabel = "Louis Segond 1910";
export const translationSource = "https://www.ebible.org/Scriptures/details.php?id=fraLSG";

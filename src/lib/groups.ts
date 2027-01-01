/**
 * Long subject pages put their topics under headings: MYP by year, DP sciences and maths by unit of the
 * syllabus. Both versions of the site use this file.
 */
const MATHS = {
  1: "Topic 1: Number and algebra",
  2: "Topic 2: Functions",
  3: "Topic 3: Geometry and trigonometry",
  4: "Topic 4: Statistics and probability",
  5: "Topic 5: Calculus",
};
const UNITS: Record<string, Record<string, string>> = {
  "dp-math-aa-sl": MATHS,
  "dp-math-aa-hl": MATHS,
  "dp-math-ai-sl": MATHS,
  "dp-math-ai-hl": MATHS,
  "dp-global-politics": {
    P: "Core: power",
    S: "Core: sovereignty",
    L: "Core: legitimacy",
    I: "Core: interdependence",
    T: "Core: theoretical perspectives",
    R: "Rights and justice",
    D: "Development and sustainability",
    C: "Peace and conflict",
    H: "HL global political challenges",
    X: "Exam papers and project",
  },
  "dp-geography": {
    A: "Option A: freshwater",
    B: "Option B: oceans and coastal margins",
    C: "Option C: extreme environments",
    D: "Option D: geophysical hazards",
    E: "Option E: leisure, tourism and sport",
    F: "Option F: food and health",
    G: "Option G: urban environments",
    1: "Unit 1: changing population",
    2: "Unit 2: global climate",
    3: "Unit 3: resource consumption and security",
    4: "Unit 4: power, places and networks (HL)",
    5: "Unit 5: human development and diversity (HL)",
    6: "Unit 6: global risks and resilience (HL)",
    X: "Exam papers, skills and fieldwork",
  },
  "dp-environmental-systems-and-societies": {
    1: "Unit 1: foundation",
    2: "Unit 2: ecology",
    3: "Unit 3: biodiversity and conservation",
    4: "Unit 4: water",
    5: "Unit 5: land",
    6: "Unit 6: atmosphere and climate change",
    7: "Unit 7: natural resources",
    8: "Unit 8: human populations and urban systems",
    H: "HL lenses",
    X: "Exam papers and investigation",
  },
  "dp-sports-exercise-and-health-science": {
    A: "Theme A: exercise physiology and nutrition of the human body",
    B: "Theme B: biomechanics",
    C: "Theme C: sports psychology and motor learning",
    X: "Exam papers and investigation",
  },
  "dp-design-technology": {
    A: "Theme A: design in theory",
    B: "Theme B: design in practice",
    C: "Theme C: design in context",
    X: "Exam papers and design project",
  },
  "dp-history": {
    C: "Historical concepts",
    F: "Focused study options (Paper 1)",
    T: "Thematic studies (Paper 2)",
    R: "Regional studies (HL)",
    X: "Exam papers and investigation",
  },
  "dp-philosophy": {
    B: "Core theme: being human",
    O: "Optional themes",
    H: "HL extension",
    X: "Exam papers and analysis",
  },
  "dp-digital-society": {
    2: "Concepts",
    3: "Content",
    4: "Contexts",
    5: "HL challenges and interventions",
    X: "Exam papers and inquiry project",
  },
  "dp-social-and-cultural-anthropology": {
    E: "Engaging with anthropology",
    X: "Exam papers and fieldwork",
    1: "Areas of inquiry",
    2: "Areas of inquiry",
    3: "Areas of inquiry",
    4: "Areas of inquiry",
    5: "Areas of inquiry",
    6: "Areas of inquiry",
    7: "Areas of inquiry",
    8: "Areas of inquiry",
    9: "Areas of inquiry",
  },
  "dp-world-religions-sl": {
    F: "Foundations",
    X: "Exam papers and inquiry",
    1: "Theme: change",
    2: "Theme: identity",
    3: "Theme: interpretation",
    4: "Theme: power",
  },
  "dp-visual-arts": {
    A: "Create",
    C: "Connect",
    S: "Assessment tasks",
  },
  "dp-music": {
    E: "Elements of music",
    A: "Areas of inquiry",
    S: "Assessment",
  },
  "dp-theatre": {
    P: "Elements and staging",
    R: "World theatre traditions",
    C: "Collaborative theatre",
    S: "Theorists and solo piece (HL)",
  },
  "dp-film": {
    L: "Film language",
    C: "Film in context",
    P: "Production",
    S: "Assessment",
  },
  "dp-dance": {
    D: "Making dance",
    K: "Dance in context and performance",
    S: "Assessment",
  },
  "dp-english-a-language-and-literature": {
    R: "Readers, writers and texts",
    T: "Time, space and intertextuality",
    P: "Exam papers",
    I: "Individual oral",
    H: "HL essay",
  },
  "dp-english-a-literature": {
    L: "Literary forms",
    T: "Time, space and intertextuality",
    P: "Exam papers",
    I: "Individual oral",
    H: "HL essay",
  },
  "dp-english-b": {
    G: "Grammar",
    V: "Vocabulary",
    T: "Text types",
    S: "Skills and exams",
  },
  "dp-french-b": {
    G: "Grammar",
    V: "Vocabulary",
    T: "Text types",
    S: "Skills and exams",
  },
  "dp-spanish-b": {
    G: "Grammar",
    V: "Vocabulary",
    T: "Text types",
    S: "Skills and exams",
  },
  "dp-theory-of-knowledge": {
    K: "Core theme",
    O: "Optional themes",
    A: "Areas of knowledge",
    X: "Assessment",
  },
  "dp-extended-essay": {
    E: "Step by step",
  },
  "dp-cas": {
    S: "Step by step",
  },
  "dp-psychology": {
    B: "Biological approach",
    C: "Cognitive approach",
    S: "Sociocultural approach",
    R: "Research methodology",
    H: "Context: health and well-being",
    D: "Context: human development",
    G: "Context: human relationships",
    L: "Context: learning and cognition",
    X: "HL extensions",
    K: "Concepts and exam papers",
  },
  "dp-business-management": {
    1: "Unit 1: Introduction to business management",
    2: "Unit 2: Human resource management",
    3: "Unit 3: Finance and accounts",
    4: "Unit 4: Marketing",
    5: "Unit 5: Operations management",
    T: "Business management toolkit",
  },
  "dp-computer-science": {
    A1: "A1: Computer fundamentals",
    A2: "A2: Networks",
    A3: "A3: Databases",
    A4: "A4: Machine learning",
    B1: "B1: Computational thinking",
    B2: "B2: Programming",
    B3: "B3: Object-oriented programming",
    B4: "B4: Abstract data types",
  },
  "dp-economics": {
    1: "Unit 1: Introduction to economics",
    2: "Unit 2: Microeconomics",
    3: "Unit 3: Macroeconomics",
    4: "Unit 4: The global economy",
  },
  "dp-chemistry": {
    S1: "Structure 1: Models of the particulate nature of matter",
    S2: "Structure 2: Models of bonding and structure",
    S3: "Structure 3: Classification of matter",
    R1: "Reactivity 1: What drives chemical reactions?",
    R2: "Reactivity 2: How much, how fast and how far?",
    R3: "Reactivity 3: What are the mechanisms of chemical change?",
  },
  "dp-biology": {
    A: "Theme A: Unity and diversity",
    B: "Theme B: Form and function",
    C: "Theme C: Interaction and interdependence",
    D: "Theme D: Continuity and change",
  },
  "dp-physics": {
    A: "Theme A: Space, time and motion",
    B: "Theme B: The particulate nature of matter",
    C: "Theme C: Wave behaviour",
    D: "Theme D: Fields",
    E: "Theme E: Nuclear and quantum physics",
  },
};

/** The heading a topic belongs under ("" for none) and the name to show there. */
export function topicGroup(subject: string, topic: string): { heading: string; label: string } {
  if (subject.startsWith("myp-")) {
    const year = /^(MYP [1-5]): (.+)$/.exec(topic);
    return year ? { heading: year[1], label: year[2] } : { heading: "Assessment criteria", label: topic };
  }
  const units = UNITS[subject];
  if (!units) return { heading: "", label: topic };
  const code = /^([A-Z]?\d?)[\d.]* /.exec(topic)?.[1] ?? "";
  return { heading: units[code] ?? units[code[0]] ?? "Overviews", label: topic };
}

/** Topics in order, split into runs that share a heading. */
export function grouped<T extends { name: string }>(subject: string, topics: T[]) {
  const out: { heading: string; topics: { t: T; label: string }[] }[] = [];
  for (const t of topics) {
    const { heading, label } = topicGroup(subject, t.name);
    if (out[out.length - 1]?.heading !== heading) out.push({ heading, topics: [] });
    out[out.length - 1].topics.push({ t, label });
  }
  return out;
}

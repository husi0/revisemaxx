// Guide pages. Written in our own words; check details against the current IB guide your school uses.
export type Guide = { slug: string; title: string; intro: string; sections: { heading: string; points: string[] }[]; link?: string };

export const GUIDES: Guide[] = [
  {
    slug: "internal-assessment",
    title: "Internal assessment",
    intro: "How to plan, write and polish an IA in any DP subject. Your teacher marks it and the IB moderates a sample.",
    link: "https://www.ibo.org/programmes/diploma-programme/assessment-and-exams/",
    sections: [
      { heading: "Workflow", points: [
        "Read the current subject guide's IA criteria before you choose a topic. Criteria changed for several subjects between 2023 and 2027.",
        "Pick a narrow question you can measure, test or argue within the word limit.",
        "Plan backwards from your school's internal deadline, leaving time for one round of teacher feedback.",
        "Keep a log of raw data, sources and decisions as you go. It makes the evaluation section much easier.",
        "Use the criteria as a checklist when you redraft: every strand should be visible on the page.",
      ] },
      { heading: "By subject", points: [
        "Biology, Chemistry, Physics (first assessed 2025): a scientific investigation of up to 3,000 words, marked on research design, data analysis, conclusion and evaluation. Show uncertainties and control variables.",
        "Mathematics AA and AI: an exploration of 12 to 20 pages, marked on presentation, mathematical communication, personal engagement, reflection and use of mathematics.",
        "Economics: a portfolio of three commentaries on real news articles, each linked to a different key concept and a different unit.",
        "Business Management: a business research project built around one of the key concepts, using supporting documents.",
        "History: a historical investigation with an evaluation of sources and a reflection on the historian's methods.",
        "Psychology (first assessed 2027): the IA changed with the new guide, so check the current criteria with your teacher before you plan.",
        "Computer Science (first assessed 2027): a computational solution for a real problem, documented from planning to testing.",
        "Language A and B: the individual oral, a recorded discussion of texts linked by a global issue (Language A) or a theme (Language B).",
        "Visual Arts, Music, Theatre, Film, Dance: portfolio and performance components. See each arts subject page for its components.",
      ] },
      { heading: "Common mistakes", points: [
        "A question that is too broad to answer properly in the word limit.",
        "Describing what you did without explaining why.",
        "Leaving the evaluation until the last night: it is often worth the most marks to improve.",
        "Forgetting to reference sources, which is an academic integrity issue.",
      ] },
    ],
  },
  {
    slug: "extended-essay",
    title: "Extended essay",
    intro: "A 4,000-word independent research essay. For students first assessed in May 2027 or later, it is marked out of 30 across five criteria.",
    link: "https://www.ibo.org/programmes/diploma-programme/curriculum/dp-core/extended-essay/",
    sections: [
      { heading: "Criteria from May 2027", points: [
        "A: Framework for the essay (6 marks). A focused research question, suitable methods and sources, and the subject's structure.",
        "B: Knowledge and understanding (6 marks). Relevant sources used well, with accurate terminology and concepts.",
        "C: Analysis and line of argument (6 marks). Analysis rather than description, with one clear argument from question to conclusion.",
        "D: Discussion and evaluation (8 marks). What your findings mean, backed by evidence, and the strengths and limits of your research.",
        "E: Reflection (4 marks). A reflective statement of up to 500 words on how the process changed you as a learner.",
        "Students sitting exams up to November 2026 use the older criteria: focus and method, knowledge and understanding, critical thinking, presentation and engagement (34 marks).",
      ] },
      { heading: "Timeline", points: [
        "Choose a subject you enjoy and are taking, or an interdisciplinary pathway if your school offers it.",
        "Draft a research question, then narrow it until you can answer it in 4,000 words.",
        "Find credible sources early and keep full references from day one.",
        "Plan, draft and redraft with your supervisor. Supervisors can comment on one full draft.",
        "Finish with the viva voce, a short interview with your supervisor, then write your reflection.",
      ] },
    ],
  },
  {
    slug: "theory-of-knowledge",
    title: "Theory of knowledge",
    intro: "TOK asks how we know what we claim to know. It is assessed by an exhibition and an essay.",
    link: "https://www.ibo.org/programmes/diploma-programme/curriculum/dp-core/theory-of-knowledge/",
    sections: [
      { heading: "Exhibition", points: [
        "Choose one of the IA prompts published in the TOK guide.",
        "Select three real objects that each show how TOK appears in the world around us.",
        "Write a commentary of up to about 950 words in total explaining each object's link to the prompt.",
        "It is marked internally out of 10 and is worth one third of the TOK grade.",
      ] },
      { heading: "Essay", points: [
        "Answer one of six prescribed titles released for your exam session.",
        "Up to 1,600 words, marked externally out of 10, worth two thirds of the TOK grade.",
        "Build claims and counterclaims, use specific examples from at least two areas of knowledge, and reach a reasoned conclusion.",
        "TOK and the EE together can add up to 3 points to your diploma score.",
      ] },
      { heading: "Core ideas", points: [
        "Knowledge questions are open, contestable questions about knowledge itself.",
        "The course has a core theme (knowledge and the knower), two optional themes and five areas of knowledge.",
        "The knowledge framework looks at scope, perspectives, methods and tools, and ethics.",
      ] },
    ],
  },
  {
    slug: "cas",
    title: "Creativity, activity, service",
    intro: "CAS runs for about 18 months of the DP. It is not graded, but you must complete it to get the diploma.",
    link: "https://www.ibo.org/programmes/diploma-programme/curriculum/dp-core/creativity-activity-and-service/",
    sections: [
      { heading: "Essentials", points: [
        "Take part in a balance of creativity, activity and service experiences.",
        "Show evidence of all seven learning outcomes, such as identifying your strengths, showing initiative and working with others.",
        "Complete at least one CAS project lasting a month or more, planned and carried out with others.",
        "Reflect regularly and keep a portfolio. Expect three interviews with your CAS coordinator.",
      ] },
      { heading: "Tips", points: [
        "Start with things you already do, then add something new that stretches you.",
        "Write short reflections soon after each experience rather than all at the end.",
        "Service should meet a real need agreed with the people you are helping.",
      ] },
    ],
  },
  {
    slug: "command-terms",
    title: "Command terms",
    intro: "Exam questions start with a command term. It tells you how much to write and what kind of thinking to show.",
    sections: [
      { heading: "Short answers", points: [
        "Define: give the precise meaning of a word or idea.",
        "State: give a specific name, value or short answer without explanation.",
        "Identify: pick out an answer from a number of possibilities.",
        "Outline: give a brief account or summary.",
        "Calculate: get a numerical answer, showing working.",
      ] },
      { heading: "Longer answers", points: [
        "Describe: give a detailed account.",
        "Explain: give reasons or causes, using words like because and therefore.",
        "Compare and contrast: give similarities and differences, referring to both throughout.",
        "Analyse: break something down to bring out its structure or key parts.",
        "Discuss: offer a balanced review with a range of arguments and evidence.",
        "Evaluate: weigh strengths and limitations and reach a judgement.",
        "Justify: give valid reasons or evidence to support an answer.",
        "To what extent: consider the merits of an argument and reach a supported conclusion.",
      ] },
    ],
  },
  {
    slug: "sat-strategy",
    title: "Digital SAT strategy",
    intro: "The Digital SAT has two sections, each split into two adaptive modules. Your score runs from 400 to 1600.",
    link: "https://satsuite.collegeboard.org/sat/whats-on-the-test",
    sections: [
      { heading: "Format", points: [
        "Reading and Writing: 54 questions in 64 minutes, with a short passage for each question.",
        "Math: 44 questions in 70 minutes. A built-in graphing calculator is available for the whole section.",
        "The second module of each section gets easier or harder depending on how you did in the first.",
        "There is no penalty for a wrong answer, so never leave a question blank.",
      ] },
      { heading: "Reading and Writing", points: [
        "Answer from the text, not from what you already know.",
        "For transitions, decide the relationship between the sentences before you read the options.",
        "For boundaries questions, check whether each side of the punctuation is a full sentence.",
        "Cross out options that are too strong or only partly supported.",
      ] },
      { heading: "Math", points: [
        "Use the graphing calculator to check intersections, roots and maximum points.",
        "When stuck on a multiple-choice question, try substituting the options back in.",
        "Check units and what the question asks for: x, or 2x, or the total cost.",
        "For student-produced responses, a fraction or a decimal is fine; negative answers are allowed.",
      ] },
    ],
  },
  {
    slug: "study-methods",
    title: "Study methods",
    intro: "Methods with good evidence behind them, and how to use each one on this site.",
    sections: [
      { heading: "Methods", points: [
        "Active recall: test yourself instead of rereading. Use the blurt tab and quizzes.",
        "Spaced repetition: review after longer and longer gaps. The flashcards schedule this for you.",
        "Timed practice: answer papers under exam conditions. Use the timed paper on each topic.",
        "Interleaving: mix topics in one session so you learn to choose the right method.",
        "The Feynman technique: explain the idea in plain words as if teaching a younger student.",
        "Pomodoro: 25 minutes of focus, then a 5-minute break. Try the focus timer.",
      ] },
      { heading: "A weekly routine", points: [
        "Clear your due flashcards each day. It usually takes ten minutes.",
        "Read one new topic's notes or lesson, then blurt it the next day.",
        "Take one timed paper a week and go through every explanation.",
        "Keep your streak going with small daily sessions rather than one long one.",
      ] },
    ],
  },
];

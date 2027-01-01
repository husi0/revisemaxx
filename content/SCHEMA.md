# Content format

One JSON file per subject: `content/<subject-slug>.json`. Slugs and exact topic names come from `src/lib/curriculum.ts`.
Check a file with: `npx tsx scripts/check-content.ts <subject-slug>` (prints the number of incomplete topics; must be 0).

```json
{
  "slug": "pre-dp-math-foundations",
  "name": "Mathematics",
  "description": "One or two plain sentences on what the subject covers.",
  "level": "Pre-DP",
  "officialUrl": "https://www.ibo.org/programmes/diploma-programme/curriculum/",
  "topics": [
    {
      "name": "Unit 1: Algebra",
      "summary": "One sentence on what this topic is about.",
      "syllabus": "Optional. Where the topic sits in the official guide, for example: The 2023 guide places this in S1.4 ...",
      "notes": ["4 to 10 short notes."],
      "definitions": [["Term", "definition"], ["Term", "definition"], ["Term", "definition"]],
      "formulas": ["(a + b)² = a² + 2ab + b²", "v = d / t, where v in m s⁻¹, d in m, t in s"],
      "mcq": [
        { "q": "Solve 2x + 3 = 11.", "options": ["3", "4", "5", "7"], "answer": 1, "explanation": "2x = 8, so x = 4." }
      ],
      "flashcards": [["Front", "Back"]],
      "free": [
        {
          "q": "Explain why ...",
          "marks": 3,
          "commandTerm": "Explain",
          "markScheme": [
            { "point": "States that ...", "keywords": ["keyword", "synonym"] }
          ],
          "modelAnswer": "A full-mark answer in two to four sentences."
        }
      ]
    }
  ]
}
```

Exact counts per topic: 4 to 6 notes, exactly 3 definitions, 4 MCQs (4 options each, `answer` is the 0-based index), 4 flashcards, at least 1 free-response question. School units (Pre-DP) are longer: up to 10 notes, 8 MCQs and 8 flashcards. `formulas` may be `[]` when the topic has none; include units where they apply.

Free-response marking: each mark-scheme point earns one mark if the student's answer contains any of its keywords (case-insensitive substring match). So keywords should be short stems a correct answer would really contain ("photosynth", "kinetic energy"), plus common synonyms. `marks` should equal the number of mark-scheme points.

Writing rules:
- Plain, natural English, in your own words. No em dashes (use commas, colons or full stops), no "delve", "seamless", "elevate", "unlock your potential", no "not just X but Y", no hype.
- Never copy past papers, mark schemes, textbooks or competitor notes. Questions are original but in exam style.
- Check every answer and work through every calculation. Vary the position of the correct option across the MCQs.
- Maths: prefer Unicode (x², √, π, ≤, Δ, θ, ⁻¹). Use inline LaTeX between `\(` and `\)` only where Unicode is unclear (fractions, integrals, sums). In JSON the backslashes are doubled: `"\\(\\frac{1}{2}\\)"`. A dollar sign always shows as a plain dollar sign, so write prices as normal ($20).
- School units: keep the unit name exactly as the school writes it, and put the week it starts in `syllabus`. Leave the week out if it is not known. Topics outside the school plan are labelled "Extra foundation topic".
- Pre-DP and MYP: pitch at ages 14 to 16. DP: pitch at the current DP subject guide (note first-assessment years, several guides changed for 2025 to 2027). SAT: follow the current College Board Digital SAT specification.
- Keep study content in normal case (DNA, ΔH, proper nouns). The UI lowercases headings itself.

## Exam-style questions

`content/exam/<subject-slug>.json` holds the long written questions, at most one for each topic. `topic` must match the curriculum name exactly. `also` lists other subjects that share the same topic names. Each part has `marks`, a `commandTerm`, `points` (one mark each, and there can be more points than marks) and a `modelAnswer`. `npm run check:content` checks them.

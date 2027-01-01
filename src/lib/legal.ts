// The contact, terms, privacy and cookie pages. One copy of the words for both versions:
// "single" is the one-file site with no accounts, "accounts" is the Next.js site.
import { SITE } from "./site";

export type LegalBlock = string | string[]; // a paragraph, or a list
export type LegalPage = { slug: string; title: string; sections: { heading: string; body: LegalBlock[] }[] };
export const LEGAL_UPDATED = "december 2026";
/** Stands for the contact address. The pages turn it into a link. */
export const EMAIL = "{email}";

/** ai: the AI comments in the graders are switched on. */
export function legalPages(version: "single" | "accounts", ai = false): LegalPage[] {
  const accounts = version === "accounts";
  const who = SITE.operator || "[operator name goes here]";
  return [
    {
      slug: "about",
      title: "About us",
      sections: [
        {
          heading: "what this is",
          body: [
            `ReviseMaxx is a free revision site for Pre-DP, MYP, DP and the digital SAT, run by ${who}. It has no ads and nothing to buy.`,
            "It started from one idea: a hard topic is often hard because of an older one that never quite made sense. So every DP topic is linked to the earlier topics it relies on, and a ready check tells you which of them to go back to.",
          ],
        },
        {
          heading: "how it is made",
          body: [
            "The notes, questions and flashcards were written for this site with the help of AI tools, following the public subject guides. Examiners have not checked them. If something looks wrong, ask your teacher and tell us.",
            "We don't host past papers or other students' essays. They belong to the people who wrote them.",
          ],
        },
        {
          heading: "what we promise",
          body: [
            [
              "Studying here stays free, and you can do it without an account.",
              accounts ? "We keep only what an account needs, and you can download or delete it yourself." : "Your progress stays in your own browser.",
              "No ads, no tracking and no selling of data.",
              "When we don't know something, we say so.",
            ],
          ],
        },
        { heading: "talk to us", body: [`Write to ${EMAIL} about mistakes, ideas or anything that is hard to use.`] },
        { heading: "not an official site", body: ["ReviseMaxx is independent. It is not affiliated with or endorsed by the International Baccalaureate Organization or the College Board."] },
      ],
    },
    {
      slug: "contact",
      title: "Contact",
      sections: [
        {
          heading: "who runs this site",
          body: [
            `ReviseMaxx is run by ${who}. It is free, shows no ads and sells nothing.`,
            `Write to ${EMAIL}.`,
            ...(SITE.address ? [`Postal address: ${SITE.address}`] : []),
          ],
        },
        {
          heading: "what to write about",
          body: [
            [
              accounts
                ? "A mistake in a note, question or flashcard. The quickest way is the \"report a mistake\" button next to it."
                : "A mistake in a note, question or flashcard. The \"report a mistake\" button next to it starts an email with the topic filled in.",
              accounts ? "Your data, or a child's data, if the buttons on the profile page don't cover it." : "A question about privacy.",
              "Something that is hard to use with a keyboard, a screen reader or large text.",
              "Copyright. Say which page it is on, what work it copies and how to reach you. If you are right, we take it down.",
            ],
          ],
        },
      ],
    },
    {
      slug: "terms",
      title: "Terms and conditions",
      sections: [
        {
          heading: "using revisemaxx",
          body: [`ReviseMaxx is a free revision website run by ${who}. By using it you agree to these terms. If you are under 18, read them with a parent or guardian.`],
        },
        ...(accounts
          ? [
              {
                heading: "your account",
                body: [
                  "You need to be 13 or older to make an account. If you are 13, 14 or 15, a parent or guardian has to agree first. Everyone can use the notes, quizzes and flashcards without an account.",
                  "Keep your password private and tell us if you think someone else has used it. We may close accounts that attack the site or misuse it. You can delete your account at any time on the profile page.",
                ],
              },
            ]
          : [
              {
                heading: "your progress",
                body: ["Your progress is stored in your own browser. If you clear your browser data or switch device, it is gone unless you downloaded a copy from the profile page."],
              },
            ]),
        {
          heading: "the content",
          body: [
            "The notes, questions and flashcards were written for this site with the help of AI tools. We don't use questions from real IB or College Board papers.",
            ...(ai ? ["AI comments in the graders are written by a computer and can be wrong. They are not marks. You are responsible for your own work and for following your school's and the IB's rules on using AI."] : []),
            "Examiners have not checked the content. There will be mistakes, and syllabuses change, so check anything important with your teacher and the official guides. Please tell us when you find an error.",
            "You can use the content for your own study and in class. Please don't sell it or republish large parts of it without asking.",
          ],
        },
        {
          heading: "not an official site",
          body: [
            "ReviseMaxx was developed independently. It is not affiliated with, or endorsed by, the International Baccalaureate Organization.",
            "SAT is a trademark registered by the College Board, which is not affiliated with, and does not endorse, this site.",
          ],
        },
        {
          heading: "price and refunds",
          body: ["Everything is free. There is nothing to buy, so there are no renewals and nothing to refund. If we ever add something paid, the full price, the renewal terms, how to cancel and a refund policy will be shown before anyone can pay."],
        },
        {
          heading: "no guarantee",
          body: ["The site is provided as it is. We can't promise that it will always be available or that using it will lead to a particular grade. As far as the law allows, we are not liable for losses caused by using the site. Nothing here takes away rights that the law gives you."],
        },
        { heading: "changes", body: ["If we change these terms, we update this page and the date at the top."] },
        {
          heading: "credits",
          body: [
            [
              "Fonts: Bricolage Grotesque and Instrument Serif, used under the SIL Open Font License 1.1.",
              "Maths: KaTeX and its fonts, used under the MIT License.",
              "The drawings and icons were made for this site. It uses no stock photos.",
            ],
          ],
        },
      ],
    },
    {
      slug: "privacy",
      title: "Privacy policy",
      sections: accounts
        ? [
            { heading: "in short", body: ["You can study without an account. If you make one, we keep what is needed to save your progress. We don't sell data, show ads, or use analytics or session recording.", `ReviseMaxx is run by ${who}, who is responsible for your data. Write to ${EMAIL}.`] },
            {
              heading: "what we keep if you make an account",
              body: [
                [
                  "The first name or nickname you give us, your email address, your programme and the subjects you pick.",
                  "The answers you give when you set up your account: your grade, exam session or SAT date, the level of each subject, your study hours and how you learn best. You can skip these.",
                  "Your age group: 13 to 15, or 16 and over. We ask for your month and year of birth to work it out, and we don't keep the date.",
                  "A hash of your password. It can't be turned back into the password.",
                  "If you sign in with Google: the email address and account number Google gives us. Google also tells us your first name, which you can change. We never see your Google password.",
                  "Your study activity: topics opened and completed, scores, your latest marks on each question, flashcard schedules and your streak. We mark written answers and don't keep the text.",
                  "Your study plan, if you make one: the exam date, the time you can study, your days off and the subjects.",
                ],
              ],
            },
            { heading: "why we may use it", body: ["We use it to provide the account you asked for, and to keep accounts safe. In European law these are called performance of a contract and legitimate interests."] },
            ...(ai
              ? [{ heading: "AI comments on coursework", body: [
                  "This is optional. If you paste part of a draft into a grader and ask for comments, we send that text and the criterion to Cloudflare, which runs the AI model. We don't send your name or email, and we don't save your text or the comments.",
                  "Cloudflare says it doesn't use this text to train AI models. Please leave out names and anything private.",
                  "To share the free daily amount fairly, we count how many comments you ask for in a day. The comments are only suggestions, and no decision about you is made with them.",
                ] }]
              : []),
            {
              heading: "when you report a mistake",
              body: ["We keep what you write, the page it is about and the date. We don't save your name, email or account with it, and you don't need an account to send one. Please leave out names and anything private. We delete every report within a year."],
            },
            { heading: "protecting logins and reports", body: ["To stop bots guessing passwords or flooding us with reports, we count recent attempts. For that we keep a scrambled code made from your internet address or email. It stops counting within an hour and is cleared the next time someone logs in or sends a report. Our hosting company also keeps short technical logs that include internet addresses."] },
            {
              heading: "children",
              body: [
                "Children under 13 can't make an account, and we don't save the date they enter. If you are 13, 14 or 15, a parent or guardian has to agree before you sign up.",
                `If you think a child under 13 has an account, write to ${EMAIL} and we will delete it.`,
              ],
            },
            { heading: "who else handles it", body: [`Vercel hosts the site, Neon stores the database and Google's Gmail sends password reset emails. ${ai ? "Cloudflare runs the AI comments if you ask for them. " : ""}They work for us and may handle data outside your country. If you press the Google button, Google learns that you use this site. Its own privacy policy covers what it does with that. Nobody else gets your data unless the law requires it.`] },
            { heading: "how long we keep it", body: ["We keep your data until you delete your account. Deleting it on the profile page removes it from the live site straight away. Backup copies are deleted within 30 days."] },
            {
              heading: "your choices",
              body: [
                "On the profile page you can correct your details, download a copy of your data and delete your account.",
                `You can also ask us by email at ${EMAIL}. A parent or guardian can ask for a child. If you are not happy with our answer, you can complain to the data protection authority where you live.`,
              ],
            },
          ]
        : [
            { heading: "in short", body: ["There are no accounts, ads, analytics or session recording here. The site never sends us your name, scores or answers.", `ReviseMaxx is run by ${who}. Write to ${EMAIL}.`] },
            {
              heading: "what your browser keeps",
              body: [
                [
                  "The first name you type on the profile page, if you add one, your programme and the DP subjects you pick.",
                  "Topics you opened and completed, scores, your latest marks on each question, flashcard schedules and your streak.",
                  "Your study plan, if you make one: the exam date, the time you can study, your days off and the subjects.",
                  "Your light or dark mode choice.",
                ],
                "This stays in your browser on this device. We can't see it. We don't keep the text of your written answers anywhere.",
              ],
            },
            { heading: "when you report a mistake", body: ["The button opens your own email app with the topic filled in. Nothing is sent until you press send there. Then we get your email address and what you wrote, and use them only to look into it and answer you."] },
            { heading: "the hosting company", body: ["When you open the site online, your browser asks our hosting company, Cloudflare, for the page. Like any web host, it receives your internet address and browser type and may keep short technical logs. The fonts and all the content come with the page, so nothing is loaded from Google or anyone else."] },
            { heading: "children", body: ["Anyone can use the site at any age, because it doesn't collect names, emails or other personal details."] },
            { heading: "removing your data", body: ['Use "delete everything" on the profile page, or clear the data for this site in your browser settings.'] },
            { heading: "links to other sites", body: ["Links to the IB and College Board open their own websites, which have their own privacy policies."] },
          ],
    },
    {
      slug: "cookies",
      title: "Cookies",
      sections: [
        accounts
          ? {
              heading: "what we store",
              body: [
                "We use no advertising, analytics or tracking cookies. These are the only things the site stores in your browser:",
                [
                  "rm_session keeps you logged in. It lasts 30 days or until you log out.",
                  "rm_age remembers the result of the age check while you sign up. It lasts one hour, or one day if you can't make an account.",
                  "rm_google and rm_google_user are set only if you press the Google button. They last 10 minutes and one hour, and help you finish signing in.",
                  "programme remembers the programme you picked. It lasts one year and is set only when you pick one.",
                  "theme remembers light or dark mode. It is in local storage and is set only when you press the button.",
                  "revisemax:written keeps what you write in the exam-style questions. It is in local storage, is never sent to us, and is set only when you type there. The start again button clears it.",
                  "revisemax:graders remembers your answers in the coursework graders. It is in local storage, is never sent to us, and is set only when you use them. The start again button clears it.",
                ],
              ],
            }
          : {
              heading: "what we store",
              body: [
                "This site sets no cookies. It saves up to four things in your browser's local storage, and none of them is sent to us:",
                ["revisemax:v1 holds your progress, so it is there when you come back.", "theme holds your light or dark mode choice, once you press the button.", "revisemax:graders holds your answers in the coursework graders, once you use them.", "revisemax:written holds what you write in the exam-style questions, so it is not lost if you leave the page."],
              ],
            },
        {
          heading: "why there is no cookie banner",
          body: ["Banners are for asking permission to track people or store things they didn't ask for. We don't do either. If that ever changes, we will ask first, and saying no will be as easy as saying yes."],
        },
      ],
    },
  ];
}
export const legalPage = (version: "single" | "accounts", slug: string, ai = false) => legalPages(version, ai).find((p) => p.slug === slug)!;

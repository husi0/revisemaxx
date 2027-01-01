# ReviseMaxx

Free revision for Pre-DP, MYP, DP and the Digital SAT. Built with Next.js 15, TypeScript, Prisma and SQLite (Postgres in production).

The live site is at [revisemaxx.vercel.app](https://revisemaxx.vercel.app).

The notes and questions were written with AI tools and have not been checked by examiners or teachers. If you find a mistake, use the report button on the site. ReviseMaxx is not connected to the IB or the College Board.

## Two versions

- The version with accounts (sign up, log in, profile, progress saved to the account). Follow the steps below to run it.
- The whole site in one file, with nothing to install and no accounts: progress is saved in that browser. After step 1 below, `npm run build:single` makes it in the `dist` folder.

## Run it on your Windows laptop

You need [Node.js 22 or newer](https://nodejs.org) installed. On GitHub, choose **Code**, then **Download ZIP**, and unzip it. Open **PowerShell** in the unzipped folder (in File Explorer, open the folder, click the address bar, type `powershell` and press Enter).

1. Install the packages:

```
npm install
```

2. Make your settings file from the example:

```
copy .env.example .env
```

3. Make a secret for logins and copy what it prints:

```
npm run secret
```

4. Open `.env` in Notepad and paste that text between the quotes of `AUTH_SECRET`. Save and close.

```
notepad .env
```

5. Create the database, load all the content and build the site. This takes a minute or two:

```
npm run update
```

6. Start the site:

```
npm start
```

7. Open http://localhost:3000 in your browser.

Test accounts, for your own computer only:

- Student: `student@revisemax.local`, password `StudentPass123`
- Admin: `admin@revisemax.local`, password `AdminPass123`

The seed only makes these in the local database file. They are never made on the live site.

## Your contact details

The legal pages show who runs the site and how to reach them. Open `site.json` and fill in `operator` (the name to show) and `email`. `address` can stay empty. Use an email address made for the site, because everyone can read it. Never put your home address there.

```
notepad site.json
```

The live versions refuse to build while the name or the email is empty.

### Updating from an older copy

If you already ran an earlier version, unzip the new one over the old folder (keep your `.env` and `prisma/dev.db`), open PowerShell in that folder and run these one at a time.

1. Install anything new:

```
npm install
```

2. Update the database, load the new content and build the site. Your accounts and progress are kept:

```
npm run update
```

3. Start the site:

```
npm start
```

### Why not npm run dev?

`npm run dev` is for changing the code. It builds every page the first time you open it, so pages take seconds to appear. `npm start` uses pages that are already built.

### Open it on your phone (same Wi-Fi)

1. Stop the site with Ctrl+C, then start it so other devices can reach it:

```
npx next dev --hostname 0.0.0.0
```

2. Find your laptop's address. Look for "IPv4 Address" under your Wi-Fi adapter, for example 192.168.1.82:

```
ipconfig
```

3. On your phone, open `http://192.168.1.82:3000` (use your own number). If it doesn't load, allow Node.js through Windows Firewall when Windows asks.

### Password reset emails

On your computer, reset links are printed in the PowerShell window instead of being emailed. On the live site they are never printed. Without an email key, the site tells people who forgot their password to write to your contact address. DEPLOYMENT.md explains how to set up email.

## Useful commands

Check that every topic has full content (prints the number of incomplete topics, which should be 0):

```
npm run check:content
```

Check the ready-check map (every link points at a real topic and question, prints 0 when it is clean):

```
npm run check:prereqs
```

Run the tests:

```
npm test
```

Check the production build:

```
npm run build
```

Check whether the settings in `.env` are ready for a live site:

```
npm run check:launch
```

Make the folder to upload for the one-file site, `dist/publish` (needs `site.json` filled in):

```
npm run build:publish
```

Make the one-file version of the site, `revisemax-site.html`, from the same content (it is saved in the `dist` folder and opens with a double click, no install needed):

```
npm run build:single
```

## How the project is laid out

- `content/` holds one JSON file per subject. This is where all notes, questions and flashcards live. `content/SCHEMA.md` explains the format.
- `src/lib/curriculum.ts` lists every subject and topic.
- `prisma/schema.prisma` is the database model, `prisma/seed.ts` loads the content.
- `prisma/postgres/` is the same model for the live Postgres database. After you change `prisma/schema.prisma`, run `npm run db:postgres`.
- `src/lib/legal.ts` holds the contact, terms, privacy and cookies pages for both versions. `src/lib/site.ts` reads `site.json`.
- `src/lib/rules.ts` holds the age check and the password and name rules. `src/lib/security.ts` holds the login limits.
- `src/app/` holds the pages. `src/components/` holds the quiz, flashcards and other interactive parts.
- `src/lib/marking.ts` marks quizzes on the server. `src/lib/sm2.ts` schedules flashcards.
- `src/lib/prerequisites.ts` is the ready-check map: for each DP topic, the Pre-DP and MYP topics it builds on. The ready check on each DP topic page and the bridge page (`/bridge`) both read it.
- `src/lib/worlds.ts` draws the programme selectors, the topic map and the icons. `src/lib/fx.ts` makes them move and `src/app/motion.css` holds the colours and animations. The website and the double-click file share all three.

After you edit a content file, run `npm run seed` again. Student progress is kept.

## Payments

Everything is free. `PAYWALL_ENABLED=false` in `.env` keeps it that way. The Stripe checkout and webhook code is in `src/app/api/stripe/` and only switches on when that flag is `true` and the Stripe keys are filled in. Before you switch it on, rewrite "price and refunds" in `src/lib/legal.ts`, because the terms page says everything is free.

## Deploying

See [DEPLOYMENT.md](DEPLOYMENT.md). Never upload this whole folder: it holds your settings and your local accounts. `npm run build:upload` makes a clean one.

## Fonts

Bricolage Grotesque and Instrument Serif are used under the SIL Open Font License. The licence texts are in `single/fonts/`.

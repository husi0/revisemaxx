# Putting ReviseMaxx online

There are two versions. Pick one.

- **The one-file site** has no accounts and no database. Progress stays in each visitor's browser. It is the quickest to publish and there is almost nothing to look after.
- **The accounts site** has sign-up, saved progress on every device and an admin page. It needs a database, backups and someone who answers emails about people's data.

Both need `site.json` filled in first (see the README).

# The one-file site on Cloudflare Pages

1. Make the upload folder. Skip this if you were given a ready `publish` folder:

```
npm run build:publish
```

2. Make a free account at [dash.cloudflare.com](https://dash.cloudflare.com).
3. Go to **Workers & Pages**, choose **Create application**, then **Get started** under Pages, then **Drag and drop your files**.
4. Name the project. The name becomes the address, for example `revisemaxx.pages.dev`.
5. Drag in the `dist/publish` folder and deploy.

To update it later, open the project, choose **Create deployment** and upload the new folder.

# The accounts site on Vercel with Neon

## 1. Make the database

1. Make a free account at [neon.com](https://neon.com) and create a project. You only need Postgres.
2. For the region, choose **AWS Europe Central 1 (Frankfurt)**. The region can't be changed later.
3. In the project, choose **Connect**, keep **Connection pooling** on, and copy the address. It starts with `postgresql://` and has `-pooler` in it.

Anyone with this address can open the database. Never send it to anyone or put it in the code.

The site's own code runs in Frankfurt too (`regions` in `vercel.json`), so pages load quickly. If you choose another Neon region, change `fra1` there to the [Vercel region](https://vercel.com/docs/regions) closest to it.

## 2. Make the upload folder

1. Fill in `operator` and `email` in `site.json` (see the README).
2. In PowerShell, in the project folder, run:

```
npm run build:upload
```

This makes `dist/vercel-upload` with only the files Vercel needs. **Never upload the project folder itself.** It has your `.env` file and your local database, with the names, emails and scores of everyone who signed up on your computer.

## 3. Create the project on Vercel

1. Sign in at [vercel.com/drop](https://vercel.com/drop) and drag in the `vercel-upload` folder. Check the file list: there should be no `.env` and nothing ending in `.db`.
2. Name the project `revisemaxx` and deploy. The first build stops and asks for `DATABASE_URL`. That is expected.
3. Open the project. Under **Settings > Environment Variables**, add `DATABASE_URL` with the address you copied from Neon, for **Production** only.
4. Open **Deployments** and redeploy the latest one.

The site works out the rest by itself. You can still set these if you want to:
   - `APP_URL`: the site address with `https://` in front and no `/` at the end. Without it, the site uses the project's address on Vercel.
   - `AUTH_SECRET`: a long random string from `npm run secret`, used to sign logins. Without it, one is made from the database address, so changing the database password logs everyone out. Don't reuse the one on your computer.
   - `DATABASE_URL_UNPOOLED`: the direct database address. Without it, the site removes `-pooler` from the Neon one.

The build checks the settings, creates the tables, loads the content and builds the site. The first one takes several minutes, because it puts all the content into the database. Later ones only write what changed. If a build stops halfway, redeploy and it carries on. You don't need to change the database settings in the code.

**To update the site later**, run `npm run build:upload` again and drop the new `vercel-upload` folder onto the project in the Vercel dashboard. Dropping it on vercel.com/drop would make a second project.

## 4. Make yourself the admin

1. Sign up on the live site.
2. In your Neon project, choose **Connect** and copy the address with `-pooler` in it.
3. On your computer, make a file called `.env.live` in the project folder:

```
notepad .env.live
```

4. Put one line in it, with the address you copied between the quotes, and save:

```
DATABASE_URL="paste it here"
```

5. Run this with your own email:

```
npm run make-admin -- you@example.com
```

This file opens the live database. Never send it to anyone.

## 5. Back up the database

Neon's free plan only keeps a few hours of history, so keep a copy somewhere else. Do this once a week, and before every update.

1. Save a copy into the `backups` folder:

```
npm run backup
```

2. The file holds people's names, emails and scores. Keep it on your own computer or a private drive, and delete copies older than 30 days, because the privacy page promises that.

Test a backup before you need it. Run these in one PowerShell window, one at a time.

1. Point this window at a new, empty database file:

```
$env:DATABASE_URL="file:./restore-test.db"
```

2. Create the tables:

```
npx prisma migrate deploy
```

3. Put the backup in, using the name of your own file:

```
npm run restore -- backups/2027-01-31-0900.json
```

4. Start the site and log in with your live account. Your progress should be there:

```
npm run dev
```

5. Stop the site with Ctrl+C, close the window and delete `prisma/restore-test.db`.

To restore the live site, make a new empty Neon database and follow the same steps with its address in step 1. In step 2 use this command instead:

```
npx prisma migrate deploy --schema prisma/postgres/schema.prisma
```

Then set that address as `DATABASE_URL` in Vercel and redeploy. If someone deleted their account after the backup was made, delete it again.

## 6. Email for forgotten passwords

This is optional. Without it, the site asks people to write to your contact address.

1. Log in to the site's Gmail account (the address in `site.json`) and turn on 2-Step Verification.
2. Open [App passwords](https://myaccount.google.com/apppasswords), make one called ReviseMaxx and copy the 16 letters.
3. In Vercel, add `GMAIL_APP_PASSWORD` with those letters, then redeploy.

Gmail sends about 500 emails a day. If you own a domain, you can use [Resend](https://resend.com) instead: leave `GMAIL_APP_PASSWORD` out, add `EMAIL_API_KEY` and `EMAIL_FROM`, and change "who else handles it" in `src/lib/legal.ts`.

The site only sends password reset emails. If you ever send news or offers, those need an unsubscribe link and a postal address.

### Sign in with Google

Also optional. The button stays hidden until both settings are there.

1. In the [Google Cloud console](https://console.cloud.google.com/auth/overview), make a project and fill in the app name and your contact email. Choose **External**.
2. Under **Clients**, create one of the type **Web application**. Under **Authorized redirect URIs**, add `https://revisemaxx.vercel.app/api/auth/google/callback`. If you move to your own domain, add the same path there.
3. In Vercel, add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then redeploy.
4. Under **Audience**, press **Publish app** so that everyone can use it.

### AI comments in the graders

Also optional, and hidden until both settings are there. Cloudflare gives a free daily amount and stops when it runs out, as long as the account stays on the free plan.

1. Make a free account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up). Don't add a card or the Workers Paid plan.
2. Open **Workers AI**, choose **Use REST API**, and create an API token for Workers AI. Copy the token and the account ID.
3. In Vercel, add `CLOUDFLARE_AI_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, then redeploy.

Each student gets 5 comments a day and the whole site gets 120. Both numbers are in `src/lib/security.ts`.

## 7. Your own domain

1. In the Vercel project, open **Settings > Domains** and add your domain.
2. Add the DNS records Vercel shows you at the company you bought the domain from, and wait for the check to go green.
3. Set `APP_URL` to the new address, starting with https:// and redeploy.

## 8. Looking after it

- Answer emails about data. People can download and delete their own data on the profile page, but a parent may write to you instead.
- Update the packages once a month, then run the tests and push:

```
npm audit
```

- If the secret or the database address ever leaks, make new ones in Vercel and Neon and redeploy. A new `AUTH_SECRET` logs everyone out.

## 9. Before you ever charge money

Don't switch payments on until all of this is done:

- Check the age rules for a Stripe account. If you are under 18, ask a parent or guardian first. Check that your hosting plan allows sites that take payments.
- Rewrite "price and refunds" in `src/lib/legal.ts` with the real prices, renewal terms and refund rules.
- Create the two prices in Stripe and add `STRIPE_SECRET_KEY`, `STRIPE_PRICE_DP_MONTHLY` and `STRIPE_PRICE_ALL_ACCESS_ANNUAL`.
- Add a webhook to `https://your-domain/api/stripe/webhook` with the events `checkout.session.completed`, `customer.subscription.updated` and `customer.subscription.deleted`, and put its signing secret in `STRIPE_WEBHOOK_SECRET`.
- Set `PAYWALL_ENABLED=true` last.

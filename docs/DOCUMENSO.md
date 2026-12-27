# Sign contracts with your own Documenso

[Documenso](https://documenso.com) is the open-source tool that handles signatures. Running your own copy is free, with no monthly plan. It needs Docker and about 1 GB of memory.

You can also use a paid account on documenso.com. Then skip to step 3 and leave the address empty.

## 1. Start it

**On your computer, to try it** (with the app running through `npm run dev`):

```bash
cd docker/documenso
./setup.sh
docker compose up -d
```

Open http://localhost:3300. The first start takes about a minute.

**On your server**, next to the app. Point a second address, such as `sign.youragency.com`, at the same server first. The app must already be running:

```bash
cd docker/documenso
./setup.sh sign.youragency.com
nano .env                      # fill in SMTP_HOST, SMTP_USERNAME and SMTP_PASSWORD
docker compose up -d
cd ../.. && docker compose up -d --force-recreate gateway
```

Open https://sign.youragency.com.

## 2. Create your account

1. Choose **Sign up**, and use a password that doesn't contain your name or email.
2. Open the confirmation email. On your computer it's in the test inbox: http://localhost:54324.
3. On a server, set `DISABLE_SIGNUP=true` in `docker/documenso/.env` and run `docker compose up -d` again, so nobody else can sign up.

## 3. Connect it to the app

1. In Documenso, open **Team Settings → API Tokens → Create token**. Set **Expires in** to **Never**. The default is 3 months, and contracts stop sending when it runs out.
2. In the app, open **Settings → Integrations → Documenso**. Enter the address (`http://localhost:3300` or `https://sign.youragency.com`) and paste the token.
3. The app now shows a webhook URL and a secret. In Documenso, open **Team Settings → Webhooks → Create Webhook** and paste both.
4. Under **Triggers**, pick `document.opened`, `document.completed`, `document.rejected` and `document.cancelled`. Then press **Create**.

Without the webhook, the app never hears that a contract was signed.

## 4. Test it

Send a contract to a made-up client. Open it from the email, press **Continue to sign**, and sign. Within a few seconds the app shows it as signed and prepares the first invoice. The client and you both get the signed PDF by email.

## Good to know

- **Back up `docker/documenso/.env` and the database.** The signed documents are in the database: `docker compose exec -T database pg_dump -U documenso documenso > documenso.sql`
- **The signing certificate is made on your machine.** The PDF is sealed against changes, but Adobe Reader says it can't verify who signed it. To remove that message, buy a certificate: see [Documenso's guide](https://docs.documenso.com/docs/self-hosting/configuration/signing-certificate).
- **Never run `docker compose down -v`.** It deletes your signed contracts.
- **Update:** change the version in `docker/documenso/docker-compose.yml`, then `docker compose up -d`. Read their release notes first.

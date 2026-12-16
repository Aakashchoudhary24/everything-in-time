# Everything, in time

A single-page goal board in HTML, CSS and vanilla JavaScript. The local board requires no build step. Cloud sync optionally loads Supabase JS from jsDelivr.

## Try it locally

From the extracted folder, run `python3 -m http.server 8000` in WSL or `py -m http.server 8000` in Windows. Open http://localhost:8000/.

## Deploy

Extract the ZIP. Put the contents in the root of a new GitHub repository named `everything-in-time`. Check that `index.html` is alongside `board.js`, `style.css` and the image files. Push to `master`.

- **GitHub Pages** — In Settings → Pages, choose Deploy from a branch. Select master and / (root), then save. Use the published URL shown in Pages. [Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- **Vercel** — Import that repository as a new project. Use Other for the framework, leave the build command empty, and keep the default output directory. Deploy. [Static build settings](https://vercel.com/docs/builds/configure-a-build)

## Future address

Once you own aakashchoudhary.com, choose one host for goals.aakashchoudhary.com. Add the full subdomain to that project's domain settings first. Create a CNAME for goals at your DNS provider using the target supplied by the host. For GitHub Pages use your account's username.github.io address without a repository path. Verify HTTPS. Leave the root domain available for your portfolio.

[GitHub custom domains](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) · [Vercel custom domains](https://vercel.com/docs/domains/set-up-custom-domain)

## Photos and sync

Open the cloud icon on the device with your existing goals. Download a backup before moving to another device. The JSON file contains notes and compressed cover photos. Keep it private. Importing replaces the current board after confirmation.

The local board uses IndexedDB and stays on its original browser and domain. A private cloud board requires a Supabase project.

1. Run [setup.sql](setup.sql) in that project's SQL editor. This creates a table with access restricted by the signed-in user's ID.
2. Set the project URL and publishable key at the top of [sync.js](sync.js). Never put a secret or service role key here. Set the project's authentication Site URL to your production URL and enable email/password sign-in.
3. Deploy and use the cloud icon to create an account on the device holding your photos. Confirm the email if prompted and sign in. Wait for Synced before signing in with the same account elsewhere.
4. When a cloud board already exists, use Import local goals to add device-only cards. A separate browser copy remains after sign-out. Use a trusted browser.

Checks run on focus, on reconnect and every 30 seconds while visible. The board saves compressed images within one private JSON record. Every change sends a full snapshot, so this design is intended for small personal collections. Concurrent edits to the same card can produce a local copy. If sync pauses, keep your browser data, download a backup and retry.

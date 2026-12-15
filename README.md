# everythingintime

A single-page goal board in HTML, CSS and vanilla JavaScript. No package installation, API keys, build command or external assets are needed.

## Try it locally

From the extracted folder, run `python3 -m http.server 8000` in WSL or `py -m http.server 8000` in Windows. Open http://localhost:8000/.

## Deploy

Extract the ZIP. Put the contents in the root of a new GitHub repository named `everythingintime`. Check that `index.html` is alongside `board.js`, `style.css` and the image files. Push to `main`.

- **GitHub Pages** — In Settings → Pages, choose Deploy from a branch. Select main and / (root), then save. Use the published URL shown in Pages. [Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- **Vercel** — Import that repository as a new project. Use Other for the framework, leave the build command empty, and keep the default output directory. Deploy. [Static build settings](https://vercel.com/docs/builds/configure-a-build)

## Future address

Once you own aakashchoudhary.com, choose one host for goals.aakashchoudhary.com. Add the full subdomain to that project's domain settings first. Create a CNAME for goals at your DNS provider using the target supplied by the host. For GitHub Pages use your account's username.github.io address without a repository path. Verify HTTPS. Leave the root domain available for your portfolio.

[GitHub custom domains](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) · [Vercel custom domains](https://vercel.com/docs/domains/set-up-custom-domain)

## Privacy and saved goals

This static copy has no sign-in. Anyone with access to the deployment can see the starter content and assets. Keep private details out of the source. You can change the starter goals in board.js before publishing.

Edits and uploaded covers stay in IndexedDB in that browser profile on that origin. A new hostname, browser or device starts with the examples. Clearing site data can erase edits. There is no automatic backup or migration. Keep original photos and a separate copy of important notes. Changes to the starter array do not replace an already saved board.

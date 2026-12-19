# Sky

[Open Sky](https://everything-in-time.vercel.app/) · [On my plate](https://everything-in-time.vercel.app/on-my-plate.html) · [Job](https://everything-in-time.vercel.app/job.html) · [Everything, in time](https://everything-in-time.vercel.app/everything-in-time.html)

A personal dashboard built with vanilla JavaScript and Supabase. Vercel serves the static pages from the repository root. No build step is required.

## Layout

| Location | Purpose |
| --- | --- |
| Root HTML files | Stable page URLs and the legacy job redirect |
| [assets/css](assets/css) | Shared layout, theme and page styles |
| [assets/js](assets/js) | Navigation, account sync and page logic |
| [assets/images](assets/images) | Default wallpaper, goal covers and texture |
| [data](data) | Daily job listings and government calendar |
| [database](database) | Supabase schema and owner access rules |

## Local development

Run `python3 -m http.server 8000` from the repository root and visit [localhost](http://localhost:8000/). Local testing uses a separate browser storage origin. Signing in connects to the configured production project.

## Data and access

Public visitors can use the static pages in guest mode. Guest changes stay on their own device. Only the existing owner can sign in and sync private records. The app uses the publishable Supabase key. Never commit credentials, private backups or service keys.

The live database is already configured. For a new project, apply [setup.sql](database/setup.sql) and [tasks.sql](database/tasks.sql), provision one verified account and initialize its board, then apply [owner-only.sql](database/owner-only.sql) once. The migration closes registration and binds access to that account ID.

The board stores local images in IndexedDB. Task and job records share an account-specific sync queue. Discover and Govt 2027 read data/openings.json and data/government.json directly. The daily refresh updates these files on master. The browser keeps the last valid feeds for offline use.

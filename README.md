# Florens Institite

## Commands

All commands are run from the root of the project, from a terminal:

| Command                    | Action                                                                     |
| :------------------------- | :------------------------------------------------------------------------- |
| `npm install`              | Installs dependencies                                                      |
| `npm run dev`              | Starts local dev server at `localhost:4321`                                |
| `npm run build`            | Build your production site to `./dist/`                                    |
| `npm run preview`          | Preview your build locally, before deploying                               |
| `npm run start`            | Starts the application in production mode                                  |
| `npm run start:compressed` | Starts the application in production mode with gzip and brotli compression |
| `npm run astro ...`        | Run CLI commands like `astro add`, `astro check`                           |
| `npm run astro -- --help`  | Get help using the Astro CLI                                               |

## Variables

Copy `.env.example` to `.env` for local development and set the same on server.

| Variable         | Required         | Description                                                                                                                                |
| :--------------- | :--------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| `SITE_URL`       | Yes              | Full address of the site, for example `https://florens.bio`. Used for links that need the whole address.                                   |
| `RESEND_API_KEY` | For contact form | API key from [Resend](https://resend.com), the service that sends contact form messages. Kept on the server and never sent to the browser. |
| `CONTACT_TO`     | For contact form | Address that receives contact form messages. Separate several addresses with commas.                                                       |
| `CONTACT_FROM`   | For contact form | Address the messages are sent from, for example `Florens <contact@florens.bio>`. Its domain must be verified in Resend.                    |

## Deployment

The site runs as a Node 24 server.

| Setting | Value           |
| :------ | :-------------- |
| Build   | `npm run build` |
| Start   | `npm run start` |

Both start commands run `server.mjs`, a thin layer around the Astro server. Use `npm run start:compressed` as the start command when the host does not compress responses itself, for example on Railway without a CDN in front. It compresses pages, scripts and styles for browsers that support it.

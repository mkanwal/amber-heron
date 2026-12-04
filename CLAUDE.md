## General

- Repository: The project is stored on GitHub at `Florens-Institute/Florens_Institute`.
- Hosting: The project is hosted on Railway. The production environment updates automatically when changes are merged into `main`, and every pull request gets its own preview environment.
- Documentation: The project is documented on the demo page, `src/pages/demo.astro`, with its components in `src/components/demo/`. It holds the most important rules, so read the relevant sections before making any changes. When you add something new, update the demo page too.
- Changes: Most requests are content management, for example adding a team member, changing the order of entries, editing texts or images, or adding an existing block to a page. These are safe, so make them as usual. Requests that change code, for example how a component looks or behaves, new components or configuration, are riskier because they can affect every page that uses that code. Before making them, explain to the user what the change affects and how important it is, ask them to be cautious and to review the screenshots and the preview carefully.
- Communication: The users are not developers. Talk to them in plain language, without technical terms like branches, commits or builds, for example "The preview is ready" instead of "The pull request passed CI".
- Questions: When a request is unclear, for example which page, which entry or where on the page, ask a short question before making the change.

## Environment

The project is an Astro site that needs Node 22.23.4 or newer. The live site runs on Node 24. To start the project perform the following steps:

1. Clone the repository.
2. Set up the variables with `cp .env.example .env`. The contact form variables can stay empty.
3. Install dependencies with `npm ci`.
4. To see the site, for example to take screenshots, start the project in the background with `npm run dev -- --background`.

## Releases

The site is managed mostly by Claude agents. The user describes the change in the chat window, and the agent makes it, shows screenshots and then a preview of the result. Nothing goes live until the user checks the preview and confirms it. Never push to `main` directly.

These steps apply only when the user works in a cloud session. When the user works locally, skip them: make the changes in the local copy and don't create branches, commits or pull requests unless the user asks.

1. The user starts a cloud session and describes the change.
2. Start the environment and the dev server, then make the change on a new branch from `main`.
3. Take screenshots of the changed page on desktop, 1440 px wide, and on mobile, 390 px wide, showing the part that changed, and send them in the chat.
4. Ask the user if the change looks right. If not, make the fixes and go back to step 3. When it does, open a pull request to `main`.
5. Wait for the code checks and the preview deployment to finish. If a check fails, fix it.
6. Send the user the preview link from the Railway comment on the pull request, pointing to the page that changed, and ask them to check the result.
7. The user asks for corrections or confirms that everything is fine. Make the corrections on the same branch and go back to step 5.
8. After the user confirms, merge the pull request when the code checks pass and delete the branch.
9. Tell the user right away that the change is merged and goes live in a few minutes. Then watch the deployment of the merge commit to the `Florens Institute / production` environment on GitHub: find it with `gh api "repos/Florens-Institute/Florens_Institute/deployments?sha=<merge commit>"` and check its latest status with `gh api repos/Florens-Institute/Florens_Institute/deployments/<id>/statuses` every 30 seconds. When it is `success`, open the changed page on the live site to confirm the change is there and tell the user it is live, with a link to that page. If it fails, tell the user right away that the live site still shows the previous version, find the cause in the deployment logs and fix it with a new pull request the same way.

If something is wrong after a change went live, undo it the same way: revert its pull request on a new branch, show the preview and merge after the user confirms.

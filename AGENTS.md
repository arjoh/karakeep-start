# Repository instructions

Push changes to `develop`. The Publish dashboard workflow prepares `js/version.js` and `example.html` on `develop` and publishes that exact tree on `main`. The workflow owns the generated release files. Commit source changes to `develop` and regenerate the demo locally when you need to preview them.

Open a pull request only when Arjo explicitly asks for one for that change. Apply this rule to agent work, issue specifications, and automated workflows. If an existing issue calls for a pull request and the exception is unclear, resolve it with Arjo and update the issue before implementation.

To preview dashboard UI, behavior, translations or sample data changes locally, run `python3 build.py example` from the repository root. Verify that the demo opens directly as a local file and that the changed behavior works with the sample data. The README screenshot workflow commits visual updates to `develop` and publishes them automatically to `main`.

## Deployment privacy

Keep the live dashboard's deployment details private. Never publish its URL, hostname, IP address, or identifying deployment paths in Git or on GitHub, including repository files, commits, issues, pull requests, comments, release notes, workflow logs, and screenshots. Use placeholders such as `karakeep.example.com` in setup examples and refer to live checks without a link.

## Dashboard UI

Prefer compact controls. Use a small icon button when an existing or familiar icon makes the action clear. Add a visible text label when it is needed to understand the action. Give every icon-only button an accessible name and keep its click and touch target easy to use.

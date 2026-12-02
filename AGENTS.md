# Repository instructions

Push changes to `develop`. The Publish dashboard workflow merges the change, increments the patch version and rebuilds the standalone `example.html` in the publish commit on `main`. The workflow owns the published version and demo. Commit source changes to `develop` and regenerate the demo locally when you need to preview them.

To preview dashboard UI, behavior, translations or sample data changes locally, run `python3 build.py example` from the repository root. Verify that the demo opens directly as a local file and that the changed behavior works with the sample data. Refresh README screenshots when a change visibly affects the layout or controls they show.

## Dashboard UI

Prefer compact controls. Use a small icon button when an existing or familiar icon makes the action clear. Add a visible text label when it is needed to understand the action. Give every icon-only button an accessible name and keep its click and touch target easy to use.

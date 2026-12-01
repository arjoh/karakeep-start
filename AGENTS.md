# Repository instructions

Push changes to `develop`. The Publish dashboard workflow merges the change, increments the patch version and rebuilds the standalone `example.html` in the publish commit on `main`.

To preview dashboard UI, behavior, translations or sample data changes locally, run `python3 build-example.py` from the repository root. Verify that the demo opens directly as a local file and that the changed behavior works with the sample data. Refresh README screenshots when a change visibly affects the layout or controls they show.

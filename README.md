# Cairn · Pinky Tracker Viewer 1.0.0

Open the release HTML file in a modern browser, then choose **Open snapshot**. The viewer reads a saved Pinky Tracker v1 JSON object or an estimates response containing it under the tracker key. It runs locally without a server, login, or network connection. No data is bundled.

The same renderer runs on the live Flowboard. This edition reads a local file in place of the dashboard's live data feed. It requires the compatible tracker build identified in component.html. The hashes of the renderer and component markup are recorded below. The versioned source archive contains only this component, its offline wrapper, build script, this document and license.

The snapshot must already exist. A compatible deployment can supply it through its read-only estimates endpoint. Keep exported files private. Counts refer to the recorded time. Lease expiry and snapshot age are separate. The display becomes stale after 300 seconds. Only use snapshots you trust. The viewer validates the shape and totals without authenticating the file.

## Rebuild and verify

Use Python 3.9 or later. Run these commands from the extracted source directory.

    python3 build.py
    cd dist
    shasum -a 256 -c pinky-tracker-viewer-1.0.0.html.sha256

Compare the rebuilt checksum with the one published on the release. The build uses no dependencies, clock values, network access, or machine-specific settings.

## Renderer provenance

* Component version 575d0d626c40064fba776c578aee8ea3eb62f184
* tracker.js SHA-256 4536de842e95b6193305ce08cdc793072c0cffc8dd589b595e5362e40b792499
* component.html SHA-256 0e1ee8065c1480fab815d7fcddca151a241dff4b498528106837388cdc6d0ff8

This is a viewer-only release. The offline edition adds a local file picker and disables network access. The Cairn engine, data collection, and deployment tools are outside this package.

Distributed under GNU AGPL version 3. See LICENSE. The viewer includes its readable HTML, CSS, JavaScript and a copy of the license.

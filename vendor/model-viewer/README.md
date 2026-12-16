# Local model-viewer library

- Package: `@google/model-viewer` 4.4.0
- Distribution: `model-viewer-4.4.0.min.js` (ES module)
- License: Apache-2.0; see `LICENSE`.
- The library is self-hosted so the interactive GLB view works with this site's existing `script-src 'self'` policy.
- Official documentation: https://modelviewer.dev/docs/
- Local edit: this module build imports the bare specifier `"three"`, which browsers cannot resolve without an import map (an inline map is blocked by the CSP). Both `from"three"` imports were changed to `from"../three/three.r187.model-viewer.min.js"`; see `../three/README.md`.
- The site CSP allows `blob:` in `img-src` and `connect-src` because three.js loads GLB-embedded textures through blob URLs.

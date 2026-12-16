# three.js for model-viewer

- Package: `three` 0.187.0 (r187), MIT; see `LICENSE`.
- `three.r187.model-viewer.min.js` is an esbuild bundle (ES module, minified) that
  re-exports only the 153 names `vendor/model-viewer/model-viewer-4.4.0.min.js`
  imports from `three`.
- model-viewer 4.4.0 ships as a module that imports the bare specifier `"three"`.
  The site's CSP (`script-src 'self'`) rules out an inline import map, so the
  vendored model-viewer file was edited to import this file by relative path.

Rebuild (from a folder with `three` and `esbuild` installed):

```
# entry.mjs: export { <names imported by model-viewer> } from 'three';
esbuild entry.mjs --bundle --format=esm --minify --target=es2020 --legal-comments=eof --outfile=three.r187.model-viewer.min.js
```

model-viewer 4.4.0 declares `three ^0.183.0`; r187 provides every imported name
and was tested in the 3D tab (model, textures and camera focus buttons).

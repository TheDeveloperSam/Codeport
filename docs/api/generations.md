# Generation targets

`POST /v1/generations` accepts a validated Universal IR project and generates static HTML/CSS, a multi-page Vite project, React or Vue single-page applications, a statically rendered Astro site, or a Next.js App Router static export. The request requires a Better Auth session or a Codeport API key with `exports:write`.

`GET /v1/generators` lists the implemented generator capabilities. It is intentionally separate from `GET /v1/frameworks`, which lists all ten planned export targets.

```json
{
  "target": "static-html",
  "project": { "irVersion": "1.0", "id": "...", "name": "...", "source": {}, "pages": [], "provenance": {} },
  "options": { "assetMode": "cdn" }
}
```

The successful response contains `{ target, files, warnings }`. Each file has a relative `path` and `content`. Static HTML returns pages, `styles.css`, and a README. Vite returns the same pages with module entries, shared CSS entry, `vite.config.js`, `package.json`, and a development README. React returns a React component tree, path-based page selection, shared CSS, Vite config, and package manifest. Astro returns native `.astro` page routes with shared CSS bundled through a stylesheet import. Vue + Vite returns a Vue Single File Component, path-based page selection, shared CSS, and the official Vue plugin config. Next.js returns App Router page files for each route, a shared React element module and CSS, and static export configuration. Write the returned paths relative to a new output directory.

The generator escapes text and attributes, drops executable/event attributes and unsupported tags, and rejects unsafe output paths and CSS values. It preserves supported layout/style and breakpoint rules. Source interactions are reported as warnings because they are not converted yet. The current generator references validated source asset URLs (`cdn`); `local` asset packaging is not implemented.

Vite currently uses CDN asset URLs; local asset bundling is not supported. The generator produces separate Vite HTML entry points for the project's routes. React and Vue currently use CDN asset URLs and a client-side route lookup; configure the production host to serve `index.html` for application routes. Astro creates static routes from individual `.astro` files. Next.js uses `output: "export"` to build static route files. Project generators currently use CDN assets; local asset bundling is not supported.

`GET /v1/generators` lists implemented generator capabilities. It is intentionally separate from `GET /v1/frameworks`, which lists all ten planned export targets. Other targets remain planned until their generators are implemented.

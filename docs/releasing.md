# Releasing

This page is for the person who publishes SuperBrain to npm. The package is `@m3talux/superbrain`. It has no runtime dependencies, so a release is the committed bundle plus the `content/` folder.

## Before publishing

Work from a clean checkout of the `v1` branch, with `npm ci` run in it. Then run the four checks:

```sh
npm run typecheck
npm run build
npm test
npm run release:check
```

`release:check` rebuilds the bundle and fails if `dist/superbrain.mjs` differs from what is committed. All four must pass.

To see what the tarball would hold without publishing, run `npm pack --dry-run`. It lists the bundle, `content/`, `LICENSE`, `README.md`, `CHANGELOG.md` and `package.json`, and nothing else.

## Publishing by hand

Sign in to npm as an account that can publish to the `@m3talux` scope, then:

```sh
npm login
npm publish
```

`npm publish` reads `publishConfig` from `package.json`: the package is public, and it goes out under the `alpha` dist-tag.

## Publishing from GitHub

The `Release` workflow (`.github/workflows/release.yml`) runs the same checks and then publishes with provenance. It only runs when started by hand from the Actions tab, and it needs a repository secret named `NPM_TOKEN` holding an npm automation token.

## What the dist-tag means

A dist-tag is a name for a version. `npm install` and `npx` with no version take the `latest` tag. While the version is a pre-release, `publishConfig` sets the tag to `alpha`, so `latest` is not moved and nobody gets an alpha by accident. People ask for it by tag:

```sh
npx @m3talux/superbrain@alpha install
```

After the first publish, check where the tags point with `npm dist-tag ls @m3talux/superbrain`.

## Moving the tag to latest

When a version is ready to be the default, point `latest` at it, from a signed-in account:

```sh
npm dist-tag add @m3talux/superbrain@<version> latest
```

For a stable release, remove `"tag": "alpha"` from `publishConfig` in the same change as the version bump, so a plain `npm publish` goes to `latest`.

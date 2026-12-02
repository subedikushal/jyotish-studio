# Contributing to Jyotish Studio

Thank you for helping. Astrologers, developers and translators are all welcome. This guide covers what you need for a first change; `AGENTS.md` holds the full conventions of the code and is worth reading before a larger one.

## The one rule about content

Jyotish Studio states the chart and leaves the reading to the astrologer, or to the AI agent the astrologer connects. No page and no MCP tool may carry sentences written in advance about what a sign, house, graha or period means for a person, nor ratings or predictions. A one-line note saying which rule or definition a table follows is welcome. Pull requests that add interpretation will be asked to remove it.

## Set up

You need Node 22.12 or later (below 27); `.nvmrc` names the version CI uses.

```bash
npm install
npm run dev
```

The site opens on the sample kundali. `node tools/mcp-serve.mjs` compiles the MCP server and serves it on `http://127.0.0.1:4174/mcp`.

## Before you open a pull request

```bash
npm run check
```

This runs the linter, all tests, both type checks, the MCP smoke test and the production build, as CI does. In addition:

- **Changed a calculation rule?** Add a hand-worked case to `tests/engine.test.ts` and say in the pull request which text or program the rule comes from. Rules that depart from the reference program carry a comment in parentheses saying what the program does and why the site does not.
- **Changed the interface (`src/ui`, `src/styles.css`)?** Every visible English text needs a Nepali entry in `src/ui/i18n/ne-words.ts`; a sentence with values in it is written with `tx("... {0} ...", value)`. Build the site, run `npx vite preview --port 4173 --strictPort --host 127.0.0.1`, then `node tools/uicheck/first-visit.mjs`, `node tools/uicheck/screens.mjs` and `node tools/uicheck/after.mjs` (they need a Chromium binary: `CHROME=/path/to/chrome`). Look at the screenshots they write.
- **Changed a chart drawing (`src/ui/ChartSvg.tsx`)?** Also run `node tools/uicheck/charts.mjs`.
- **Changed a page that the README shows?** Run `node tools/readme-screenshots.mjs` against the preview to take the screenshots in `docs/images` again, and look at them before committing.
- **Changed a colour?** Run `node tools/contrast.mjs`.
- **Changed the MCP server?** Tool names and input fields are a public interface: add, do not rename or remove. Every tool stays read-only and returns facts only. Never log tool arguments or results.

## Pull requests

- Keep one change per pull request, with tests passing at every commit.
- Write commit messages in the imperative ("Add the Shoola dasa of D-60"), saying what changes and why.
- Dependencies are pinned to exact versions (`.npmrc` sets `save-exact`). Prefer releases that have been public for at least a week, and say why a new dependency is needed.
- Do not copy code, text, fonts, images or help content from other astrology programs. Tables that a program also carries must come from a published source, cited in the code.

## Reporting problems

- A wrong value: open an issue with the birth data (date, time, place, time zone), the options you used, the value Jyotish Studio gives and the value you expect, and where the expected value comes from (a text, a hand calculation, another program).
- A security problem: see `SECURITY.md`; do not open a public issue.

By contributing you agree that your contribution is released under the MIT licence of the project.

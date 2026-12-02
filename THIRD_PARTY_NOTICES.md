# Third-party notices

Jyotish Studio is released under the MIT licence (`LICENSE`). It uses, bundles or derives data from the works below, each under its own licence.

## Bundled into the website or the MCP function

| Work | Used for | Licence |
| --- | --- | --- |
| [astronomy-engine](https://github.com/cosinekitty/astronomy) by Donald Cross | Positions of the Sun, Moon and planets | MIT |
| [React](https://github.com/facebook/react) and React DOM by Meta Platforms | The web interface | MIT |
| [Zod](https://github.com/colinhacks/zod) by Colin McDonnell | Validation of MCP tool inputs and outputs | MIT |
| [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) (`@modelcontextprotocol/server`) | The MCP server | Apache-2.0 |
| [Inter](https://github.com/rsms/inter), [Fraunces](https://github.com/undercasetype/Fraunces) and [Noto Serif Devanagari](https://github.com/notofonts/devanagari), packaged by [Fontsource](https://fontsource.org/) | Fonts of the interface and the cheena | SIL Open Font License 1.1 |

The full licence of each package is in its directory under `node_modules/` after `npm install`.

## Data

- `public/atlas.json` and `public/atlas-np.json` are built from [GeoNames](https://www.geonames.org/) (`cities15000`, the Nepal country dump, and the administrative code tables) by `tools/build-atlas.mjs` and `tools/build-atlas-np.mjs`. GeoNames data is licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/); the atlases are a reduced and reshaped form of it.
- `tools/data/bs/` holds copies of published Bikram Sambat month-length tables from open-source libraries, each under its own licence (Apache-2.0 or MIT), with the source and licence of each file listed in `tools/data/bs/README.md`. The Apache-2.0 licence is at <https://www.apache.org/licenses/LICENSE-2.0>. `src/engine/bs.ts` holds the table these sources agree on, as facts of the calendar.
- `tests/oracle/astro.json` holds reference positions computed with the [Swiss Ephemeris](https://www.astro.com/swisseph/) by `tools/gen_oracle.py`. The Swiss Ephemeris is used only to produce these test values and is not a dependency of the site or the server.
- The nadyamsa names in `src/engine/nadyamsa.ts` are from Table 1 of A. V. Raveendran, "A ready reckoner for names and Rasis of Nadi Amsas", *International Journal of Jyotish Research* 10(2), 2025.
- The verses on the cheena are quoted from the forms for writing a janma patrika in *Manasagari* (chapter 2) and *Jyotish Sarva Sangraha*, which are traditional texts.

## Reference program

The calculations follow the default options of [Jagannatha Hora](https://www.vedicastrologer.org/jh/) 8.0 by P. V. R. Narasimha Rao and were compared with its output (`tests/reference.test.ts`, `tools/refcheck`). Jyotish Studio is an independent implementation, is not affiliated with or endorsed by its author, and contains none of its code, text, help content or images.

# Figma — Scrappy's Nest - Design System

- fileKey: `fUit46yXT949j3okyQeERG`
- URL: https://www.figma.com/design/fUit46yXT949j3okyQeERG
- Piano Starter: 1 solo mode per collection (Theme = solo `dark`), rate limit sulle chiamate tool.

## Pagine

- Foundations (`0:1`), Components (`2:72`), Mockups (mockup Stash 4a/4b/4c/4d/4g; Skill tree 6a/6d a y=2800).

## Variabili (collection)

| Collection | Id |
|---|---|
| Theme | `2:2` (solo `dark`) |
| Common | `2:24` |
| Rarity | `2:34` |
| Size | `2:42` |
| Radius | `2:56` |
| Branch | `VariableCollectionId:23:70` (11 var: `branch/conditioning`, `branch/mobility`, `branch/survival`, `node/ink`, `node/bg`, `node/unreached-bg`, `node/unreached-ring`, `node/unreached-glyph`, `pill/unreached-border`, `pill/unreached-text`, `edge/off`) |

10 text styles, 17 componenti base.

## Componenti Skill tree (pagina Components)

- `SkillNode/Circle` (`23:154`): 12 varianti Branch × State (Maxed/Partial/Available/Unreachable)
- `SkillNode/Diamond` (`23:215`): 9 varianti (Locked / Available "?" / Chosen)
- `SkillNode/Root` (`23:228`): 3 varianti
- Glifi: placeholder (freccia/lucchetto).

## Mockup Skill tree

- `6a · Skill tree — desktop Tridente`: node `24:1170`, 1440×900
- `6d · Skill tree — mobile ramo Mobilità`: node `24:1506`, 390×844 (x=1560)
- Lacune: tab mobile senza pallini colorati; mancano Build/Reset/zoom su mobile.

## Non costruito in Figma (esiste solo nell'artifact locale)

6b, 6c, 6e–6m (incl. modali scelta 2/3 skill), Stash mobile per banco/griglia, Nuove pagine 5a–5k, icone reali oggetti/skill, temi chiaro/crema.

## Token

Colori ramo: `#00E65B` conditioning, `#F5B800` mobility, `#FF5A5A` survival. Dark: bg `#080C16`, surface `#0E1322`, muted `#8E98AD`, CTA `#F5A600`. Font: Urbanist (display), Barlow (body), JetBrains Mono. Export completo in `../project/docs/figma-tokens.json`.

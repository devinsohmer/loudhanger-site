# Loud Hanger site

Plain HTML pages with the styles inside them, plus a Three.js rail built from `rail-src/`. Project rules and status live in the `devinsohmer/loud-hanger-notes` repo.

## Design tools in this repo
- Read `DESIGN.md` before changing anything people see. It describes the look that is live now. Keep that look unless Devin asks for a new one. If a change he approves alters a color, font or rule, update `DESIGN.md` in the same commit.
- `impeccable` skill: use it for polish, critique, audit and layout work. Run one command for the job (`polish`, `audit`, `critique`), not several, to save usage. Its findings are suggestions: check each against `DESIGN.md` before changing anything. Do not turn on its hooks or its usage reporting.
- `gsap-*` skills: open these only when a task needs real animation work. Load the one that fits, not all of them.
- All motion must respect `prefers-reduced-motion`, and the page must read fine with no motion at all.
- Work on a branch. Nothing goes to `main` without Devin's yes, because `main` is the live site.

## For this site
- The whole repo folder is published. Anything that should stay off the site must be listed in `.assetsignore`.
- GSAP is not installed. The rail already runs on Three.js, so add GSAP only for a feature that CSS can't do, and save the file in `assets/`.

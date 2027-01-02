---
version: alpha
name: Loud Hanger
description: Shop setup for merch creators, shown as a real clothing rail, cloth labels and hang tags.
colors:
  primary: "#3a0f3f"
  on-primary: "#ffffff"
  plum-deep: "#230727"
  ink: "#220b26"
  muted: "#5c4560"
  marigold: "#ffc21a"
  marigold-soft: "#ffe48a"
  pink: "#ff7bac"
  sky: "#8fd6ff"
  red: "#e8432e"
  stitch-red: "#d5281a"
  cream: "#fdfbf6"
  line: "#e9dfec"
typography:
  display:
    fontFamily: Bagel
    fontSize: 59px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: -0.01em
  headline:
    fontFamily: Bagel
    fontSize: 52px
    fontWeight: 400
    lineHeight: 1.06
  title:
    fontFamily: Bagel
    fontSize: 29px
    fontWeight: 400
    lineHeight: 1.06
  lead:
    fontFamily: Hanken
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.58
  body:
    fontFamily: Hanken
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.58
  button:
    fontFamily: Hanken
    fontSize: 15.5px
    fontWeight: 800
    lineHeight: 1.58
rounded:
  field: 12px
  sm: 14px
  tag: 18px
  lg: 24px
  pill: 999px
spacing:
  sm: 10px
  md: 16px
  lg: 32px
  section: 72px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: 12px 22px
    height: 48px
  button-marigold:
    backgroundColor: "{colors.marigold}"
    textColor: "{colors.plum-deep}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: 12px 22px
    height: 48px
  page:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.ink}"
  secondary-text:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.muted}"
  kicker:
    backgroundColor: "{colors.marigold-soft}"
    textColor: "{colors.primary}"
    rounded: "{rounded.pill}"
    padding: 5px 12px
  kicker-dark:
    backgroundColor: "{colors.pink}"
    textColor: "{colors.plum-deep}"
    rounded: "{rounded.pill}"
  label-sky:
    backgroundColor: "{colors.sky}"
    textColor: "{colors.plum-deep}"
  live-dot:
    backgroundColor: "{colors.red}"
    textColor: "{colors.plum-deep}"
  stamp:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.stitch-red}"
  divider:
    backgroundColor: "{colors.line}"
    textColor: "{colors.ink}"
---

# Loud Hanger

## Overview

A merch shop you could walk into, expanded to cover general websites too. The page is made of things from a clothing store: a rail you can shove, hang tags on twine, woven labels, a receipt on a hanger, a fitting room curtain. Loud color, chunky friendly lettering and plain talk about price.

This file was written from the live code on December 31, 2026 and updated January 1, 2027.

## Colors

- **Plum (#3a0f3f):** main buttons, headings and the dark bands.
- **Marigold (#ffc21a):** the shop wall, the top bar and the button that stands out on plum.
- **Ink (#220b26) and muted plum (#5c4560):** text and secondary text on light backgrounds.
- **Pink, sky and red:** whole walls or labels, one color per section. Red also does the stitching, the pen marks and the stamp.
- **Cream (#fdfbf6):** the plain page behind everything.

## Typography

**Bagel** is for headings, prices and the logo, always at normal weight. **Hanken** is for everything else, heavy (700 to 800) on buttons and labels. All pages load both fonts from `assets/fonts/` (preloaded on the home page).

## Layout

Content is at most 1140 px wide with 16 px side margins. Sections usually have 72 px above and below. The large layout starts at 860 px, three-column pricing tags start at 1080 px, and most grids drop to one column at 760 px.

## Elevation & Depth

Depth comes from objects, not from floating cards. Paper, cloth and tags cast a warm shadow down and to the right, with a thin darker edge that makes them look thick. Use the pictures in `assets/` before drawing a new box.

## Shapes

Buttons are full pills with a dashed stitch line inside. Hang tags have cut top corners and a metal eyelet. Labels and tiles are turned by less than one degree, so they look placed by hand.

## Motion & Micro-interaction

Things move like real objects: the rail swings, tags drop and settle, the stamp lands with a thud, curtains part. The small overshoot (`cubic-bezier(.3,1.25,.5,1)`) belongs to tags and the tape measure marker. Art loads only when a visitor gets close to it. All of it stops for reduced motion.

## Voice & Content Strategy

Plain and a little cheeky, like a shop owner who knows the trade. Say the price, say what the customer owns, and skip marketing words. Only claim what has really been delivered.

## Components

- **Buttons:** 48 px tall, 44 px for small ones.
- **Hang tag:** product name, short facts, then the action. It can be flipped.
- **Cost calculator:** rows on a receipt, ticked or crossed out with a pen.
- **Form page (/start/):** five hang tags on a brass rail. The picked one drops, gets a red inked tick, and a pinned paper slip shows its questions. On phones the tags lie on their side. Every question lives in `start/questions.js`.
- **Reviews & Desk (/review/<token>, /desk):** sky-blue felt backdrop with pinned paper sheets matching `/start/`. Unselected rating stars use `#947e68` for >= 3:1 non-text contrast against the paper slip.
- **Price tags:** three hang tags side-by-side on wide screens (Starter, Shop Launch, Website); the matching package gets the round red "Best fit for you" sticker.

## Do's and Don'ts

- Do give each new section one shop object and one wall color.
- Do use deep plum text on marigold, pink and sky.
- Do keep white text on #dc3222 or darker red, like the "Best fit for you" sticker and darkened `label-red.webp` woven tile. On lighter red (#e8432e) it is hard to read.
- Don't use plain white cards with gray shadows, or stock icons.
- Don't put fake reviews, client logos or numbers on the page.
- Don't add a second 3D scene. One rail is enough for phones.

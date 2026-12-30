---
name: "CrownMode Editorial Design System"
description: "A modern, editorial-first Indian fashion e-commerce design system balancing warm stone minimalism with muted brass accents across Light and Dark modes."
---

## Overview

CrownMode is a modern Indian fashion marketplace offering contemporary apparel for Men, Women, and Kids. The design system pairs **Editorial Minimalism** with **High-Contrast Typographic Drama**: generous warm stone negative space, crisp white product cards, subtle hairline dividers, and oversized serif headlines anchored by clean geometric sans-serif navigation and INR pricing.

A muted brass gold (`#C9A227`) acts as a disciplined brand signatureâ€”reserved for the AI Stylist experience, subtle editorial highlights, and key status cuesâ€”never used for loud gradients, bright yellow blocks, or decorative clutter. Both Light Mode and Dark Mode are first-class experiences, ensuring product photography remains the visual focal point.

## Colors

CrownMode supports two full-precision themes: a warm stone **Light Mode** (`#F8F7F4`) and a deep charcoal **Dark Mode** (`#171717`), united by a shared muted gold/brass accent (`#C9A227`).

- **Accent (`accent`)**: Muted gold/brass (`#C9A227`) used sparingly for AI Stylist pills, active editorial markers, and subtle brand highlights. Paired with `#1E1E1E` dark text when used as a solid fill, or `#9E7D14` / `#C9A227` on dark surfaces.
- **Light Mode**: Warm off-white stone canvas (`#F8F7F4`), crisp white product cards (`#FFFFFF`), soft neutral borders (`#E6E3DC`), deep charcoal primary text & buttons (`#1E1E1E`), and muted grey secondary text (`#77736C`).
- **Dark Mode**: Deep charcoal canvas (`#171717`), elevated dark grey product cards (`#222222`), subtle charcoal-grey borders (`#383838`), soft off-white primary text (`#F5F3EF`), and muted grey secondary text (`#AAA69E`).
- **Semantic Status**: Restrained, high-contrast status tones for `In Stock`, `Low Stock`, and `Out of Stock` inventory cues.

```yaml
colors:
  accent: "#C9A227"
  on-accent: "#1E1E1E"
  accent-dark-surface: "#D4B13E"
  success: "#2D6A4F"
  on-success: "#FFFFFF"
  warning: "#9A6700"
  on-warning: "#FFFFFF"
  error: "#B42318"
  on-error: "#FFFFFF"
  charcoal-band: "#171717"
  on-charcoal-band: "#F5F3EF"
  charcoal-band-muted: "#AAA69E"
  charcoal-band-surface: "#222222"
  charcoal-band-border: "#383838"
  light:
    surface: "#F8F7F4"
    on-surface: "#1E1E1E"
    surface-card: "#FFFFFF"
    on-surface-card: "#1E1E1E"
    surface-subtle: "#EFECE6"
    on-surface-subtle: "#1E1E1E"
    secondary-text: "#74706A"
    border: "#E6E3DC"
    primary: "#1E1E1E"
    on-primary: "#F8F7F4"
  dark:
    surface: "#171717"
    on-surface: "#F5F3EF"
    surface-card: "#222222"
    on-surface-card: "#F5F3EF"
    surface-subtle: "#2A2A2A"
    on-surface-subtle: "#F5F3EF"
    secondary-text: "#AAA69E"
    border: "#383838"
    primary: "#F5F3EF"
    on-primary: "#171717"
```

## Typography

CrownMode pairs **Playfair Display** (an expressive editorial serif for campaign headlines, section titles, and brand wordmarks) with **Raleway** (a clean, modern geometric sans-serif for navigation, product titles, INR pricing, descriptions, and buttons) and **Source Code Pro** for tabular numeric codes or SKU/discount tags where precision matters.

Every display and headline token larger than `32px` defines a `-mobile` counterpart (`<= 32px`) for the 390px mobile layout. All prices, MRPs, and percentages use `tabular-nums`.

```yaml
typography:
  display-xl:
    fontFamily: "Playfair Display"
    fontSize: 72px
    fontWeight: 700
    lineHeight: 76px
    letterSpacing: -1.5px
  display-xl-mobile:
    fontFamily: "Playfair Display"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  display-lg:
    fontFamily: "Playfair Display"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 62px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Playfair Display"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Playfair Display"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 48px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Playfair Display"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Playfair Display"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Raleway"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Raleway"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Raleway"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0.1px
  body-md:
    fontFamily: "Raleway"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0.1px
  body-sm:
    fontFamily: "Raleway"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.2px
  label-lg:
    fontFamily: "Raleway"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.4px
  label-md:
    fontFamily: "Raleway"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.8px
  label-sm:
    fontFamily: "Raleway"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 1.2px
```

## Layout & Spacing

Desktop (`1440px`) uses a spacious **12-column grid** with `48px` outer page margins and `24px` column gutters, allowing editorial photography and 4-column product grids to breathe. Mobile (`390px`) adapts to a **4-column fluid grid** with `16px` outer margins and `12px` gutters, converting the 4-column product showcase into a crisp 2-column portrait grid and rethinking the editorial splits into stacked vertical compositions.

A strict `4px` / `8px` spacing scale governs all internal padding and section rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  gutter-2xl: 32px
  page-desktop: 48px
  section-sm: 48px
  section-md: 64px
  section-lg: 80px
```

## Elevation & Depth

CrownMode relies on **Tonal Contrast & Hairline Borders** rather than heavy drop shadows. In Light Mode, crisp `#FFFFFF` product cards sit cleanly on the `#F8F7F4` warm stone background, framed by `1px` `#E6E3DC` borders where structural definition is needed. In Dark Mode, `#222222` cards step outward from the `#171717` charcoal canvas with `1px` `#383838` borders. Sticky headers use solid or high-opacity surface fills with a crisp bottom hairline borderâ€”never heavy shadows or glassmorphism blur.

## Shapes

The shape language is **tailored and architectural**: clean rectangular frames with subtle `8px` (`DEFAULT`) or `12px` (`md`) corner radii for editorial imagery and product cards, `4px` (`sm`) for sharp discount/stock badges, and `9999px` (`full`) reserved exclusively for the AI Stylist pill button, theme toggle, and compact category filter pills. Avoid overly bubbly or pill-shaped product cards.

```yaml
rounded:
  none: 0px
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is restrained, tactile, and deliberateâ€”never bouncy or decorative. Interactive states (hover quick-add reveal, wishlist heart fill, theme switch, and button feedback) respond within `150msâ€“200ms` using `transform` and `opacity` only.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  card-hover:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  drawer-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone**: Confident, editorial, modern Indian fashionâ€”concise and refined without hype or generic e-commerce clichÃ©s.
- **Capitalisation**: Title Case for collection/product names and primary CTAs (`Shop Collection`, `Try AI Stylist`, `Discover Your Style`); uppercase with wide tracking (`label-sm`) for category tags (`MEN`, `WOMEN`, `KIDS`).
- **Currency & Pricing**: Exclusive INR (`â‚¹`) formatting with Indian comma grouping (e.g., `â‚¹1,299`, `MRP â‚¹1,999`, `35% OFF`).
- **Inventory Cues**: Subtle, honest stock labels (`In Stock`, `Low Stock`, `Out of Stock`) without noisy countdowns or fake urgency.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** â†’ `@components/badge.html` â€” `badge-numeric`, `badge-dot`
- **Button** â†’ `@components/button.html` â€” `button-primary`, `button-icon`, `button-with-icon`
- **Card** â†’ `@components/card.html` â€” `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** â†’ `@components/input-field.html` â€” `input-field-text`, `input-field-icon`

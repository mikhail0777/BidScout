# BidScout design system

**Mandatory visual reference for Steps 03–12.** Read this together with the [master product specification](BidScout_Master_Prompt.md), especially sections 02, 03 and 11. The current numbered instruction controls which features may be built. This document authorizes no stage on its own.

## Source coverage

The master supplies the visual foundations. The supplied video, `v142ffg50001dce3s77og65mklseim9g(1).mp4`, demonstrates 20 transitions. The table records those visual examples with approximate playback times. Its BidScout applications are design interpretations. A separate written premium brief was unavailable at review time.

## Visual foundations from the master

Make the work site, trade, deadline and any blocker easy to identify on a phone between jobs. Keep the same hierarchy when moving from a result to its detail view.

| Element | Specification |
|---|---|
| Surfaces | Warm off-white `#F7F8F5` canvas, white surfaces, thin rules, 10 px corners and restrained shadows |
| Text and action | Ink `#152C32`, evergreen `#086451` for primary actions, pale mint `#E1F3EA` for subtle emphasis |
| Status | Amber for attention and red for blockers. Pair colour with an icon and explicit text. Verify contrast in each state |
| Typography | Humanist sans such as Source Sans 3. Use 16 px body text, 14 px metadata and tabular numerals for amounts, times and counts |
| Layout | 8 px spacing grid. Desktop app uses a 224 px left rail and a 1440 px maximum content width. Mobile uses bottom navigation, stacked results and full-screen details with a sticky action |
| Identity | Original folded-document and compass SVG mark. Keep the name and mark replaceable |
| Content | English first, French-ready strings and bilingual source text. CAD, metric distance and local time with zone. Label unknown values, approximate distances and stale data explicitly |

## Motion reference and BidScout applications

Choose an effect for the state change it explains. The video is a vocabulary of examples. Showing all 20 on every screen would obscure the work. Keep controls usable while transitions run. Preserve reading position, focus and the size of interaction targets.

| # | Time | Demonstration | Application when the corresponding feature is in scope |
|---|---|---|---|
| 01 | 0:00 | Pointer tilt and moving highlight | Reserve for a feature preview. Keep dense result rows flat and readable |
| 02 | 0:01 | Staggered number entry | Update a real result count in place with stable digit widths. Announce the final value once |
| 03 | 0:02 | Soft text state swap | Transition from a pending label to its outcome without resizing the button |
| 04 | 0:04 | Confetti burst | Reserve celebration for a rare, explicit milestone such as a user-confirmed win |
| 05 | 0:05 | Stretching plus reveal | Expand related creation actions from their trigger. Keep a labelled keyboard path |
| 06 | 0:06 | Icon scale and blur swap | Change between open and close icons while the control stays anchored |
| 07 | 0:07 | Success check | Show a check with confirmation text after a successful write |
| 08 | 0:08 | Grouped avatars lift together | Reveal team member names on focus or hover and make them available on touch |
| 09 | 0:10 | Stacked cards fan out and settle | Preview grouped attachments with a visible count and an accessible list |
| 10 | 0:11 | Diminishing error shake | Give one brief cue after invalid submission. Keep the error message linked to the field |
| 11 | 0:13 | Cleared input dissolves | Clear the actual query immediately, retain focus and let the visual text fade independently |
| 12 | 0:14 | Skeleton cross-fades into content | Reserve final row dimensions while loading. Keep existing results visible during refresh |
| 13 | 0:16 | Secondary line trails the heading | Introduce supporting copy after a heading. Keep deadlines and warnings immediately visible |
| 14 | 0:17 | Soft light sweep across text | Indicate real ongoing work with a readable progress label |
| 15 | 0:19 | Organic edge shimmer | Use sparingly for a pending preview. Stop on success, empty response or failure |
| 16 | 0:20 | Menu grows from its button | Anchor filter menus to the trigger. Escape closes the menu and returns focus |
| 17 | 0:22 | Toast enters and exits faster | Confirm a completed change unobtrusively. Keep actionable errors available until addressed |
| 18 | 0:23 | Like toggle with particles | Adapt to a bookmark toggle with an explicit saved state. Revert and explain failed saves |
| 19 | 0:24 | Link chevron opens | Give a detail link a small directional cue with equivalent focus feedback |
| 20 | 0:26 | Checkmark draws into the box | Reflect the checked state immediately for filter and alert choices |

## Review before accepting a screen

- Verify keyboard navigation, visible focus, accessible names, screen-reader announcements, WCAG AA contrast and 44 px touch targets. Provide touch access to anything exposed on hover.
- Respect reduced-motion preferences. Replace tilt, shake, particles, shimmer and spring effects with immediate state changes. Keep every label, outcome and warning intact.
- Exercise loading, empty, stale, error and offline states. Verify rapid repeated actions and slow responses. A delayed response must never overwrite a newer selection.
- Check 360, 390, 768 and 1440 px widths. Inspect long French titles, missing values, sticky controls and focus after returning from detail. Preserve query, filters, sort and scroll.
- Use verified data or label examples clearly. Never imply that opening, saving or tracking a notice submits a tender. Avoid decorative charts, invented counts and fake testimonials.

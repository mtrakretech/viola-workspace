# Viola motion baseline

Apply only to user-approved sections. Reuse `src/lib/observeArrival.ts` for cards/records, including future approved sections.

- 320 ms, 65 ms stagger (390 ms maximum delay), cubic-bezier(.16,1,.3,1), 12 px slide, .97 scale.
- Replay after leaving/re-entering the scroll viewport, both directions; no idle loops. Decode images first.
- Dashboard task rows slide left-to-right. Preserve Dashboard count-up; Calendar numbers/dates remain static.
- Use `useOverlayArrival` for top-level notices/search; existing Calendar overlay timings remain unchanged.
- Report charts use the local `chartArrival` plugin: staggered bars, line reveal, circular sweep on viewport re-entry.
- Preserve text, palette, layout, data, focus and native controls. Respect reduced motion.

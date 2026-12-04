// Representative journeys complement the full seven-size, both-theme layout checks.
export const interactionProfiles = [
  { viewport: { width: 1280, height: 800 }, theme: 'light', layout: 'regular-sidebar' },
  { viewport: { width: 320, height: 568 }, theme: 'dark', layout: 'compact-top' },
  { viewport: { width: 844, height: 390 }, theme: 'light', layout: 'compact-sidebar' },
] as const;

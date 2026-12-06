export const releaseMeta = (r) =>
  r.type === 'Single'
    ? `Single · ${r.year}`
    : `${r.type} · ${r.year} · ${r.trackCount} song${r.trackCount === 1 ? '' : 's'}`;
// songs that actually have audio
export function playable(release) {
  return (release.tracks ?? []).filter((t) => t.snippet);
}

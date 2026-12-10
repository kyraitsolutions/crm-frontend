/**
 * Reads a one-time token from #token= (or ?token= for hand-edited links) and removes it from the
 * address bar. A #fragment never reaches a server or a Referer header (reset and invitation links).
 */
export const takeTokenFromUrl = (): string => {
  const { hash, search, pathname } = window.location;
  const token = new URLSearchParams(hash.replace(/^#/, "")).get("token") ?? new URLSearchParams(search).get("token") ?? "";
  if (token) window.history.replaceState(window.history.state, "", pathname);
  return token.trim();
};

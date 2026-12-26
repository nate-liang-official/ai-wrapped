/** Keeps the scene in the address bar where the browser allows it. Embedded previews forbid it, and the story works the same without it. */
export function setAddress(hash = '') { try { history.replaceState(null, '', hash ? `#${hash}` : location.pathname + location.search); } catch { /* restricted frame */ } }

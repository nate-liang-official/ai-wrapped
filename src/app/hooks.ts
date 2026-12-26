import { useEffect, useState } from 'react';
export function useMedia(q: string) { const [v, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q); const f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]); return v; }

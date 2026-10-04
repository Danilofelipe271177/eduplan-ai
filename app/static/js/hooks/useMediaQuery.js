const { useState, useEffect } = React;

function useMediaQuery(query) {
  const getMatches = (q) => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(q).matches;
  };

  const [matches, setMatches] = useState(() => getMatches(query));

  useEffect(() => {
    const mediaQueryList = window.matchMedia(query);
    const handler = (event) => setMatches(event.matches);

    mediaQueryList.addEventListener?.('change', handler);

    setMatches(mediaQueryList.matches);

    return () => {
      mediaQueryList.removeEventListener?.('change', handler);
    };
  }, [query]);

  return matches;
}

if (typeof window !== 'undefined') {
  window.useMediaQuery = useMediaQuery;
}

export default useMediaQuery;
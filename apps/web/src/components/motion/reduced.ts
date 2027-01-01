const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

export function hasReducedMotion(): boolean {
    return window.matchMedia(REDUCED_QUERY).matches;
}

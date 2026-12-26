export const UNTIL_BROWSER_CLOSES = null;

export function writeCookie(
    name: string,
    value: string,
    secondsKept: number | typeof UNTIL_BROWSER_CLOSES,
): void {
    const period =
        secondsKept === UNTIL_BROWSER_CLOSES ? '' : `; Max-Age=${secondsKept}`;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${value}${period}; Path=/; SameSite=Lax${secure}`;
}

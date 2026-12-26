export function writeCookie(
    name: string,
    value: string,
    secondsKept: number,
): void {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${value}; Max-Age=${secondsKept}; Path=/; SameSite=Lax${secure}`;
}

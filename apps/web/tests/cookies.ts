import {
    UNTIL_BROWSER_CLOSES,
    writeCookie,
} from '~/features/consent/write-cookie';

export function setCookies(...cookies: readonly string[]): void {
    for (const cookie of cookies) {
        const end = cookie.indexOf('=');
        writeCookie(
            cookie.slice(0, end),
            cookie.slice(end + 1),
            UNTIL_BROWSER_CLOSES,
        );
    }
}

export function clearCookies(): void {
    for (const cookie of document.cookie.split(';')) {
        writeCookie(cookie.split('=')[0]?.trim() ?? '', '', -1);
    }
}

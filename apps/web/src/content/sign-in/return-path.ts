import { folders } from '~/lib/routes';

const STATE_LENGTH = 43;
const LONGEST_IN_COOKIE = 3000;
const ANY_SITE = 'https://shop.example.test';

export function readReturnPath(asked: null | string | undefined): string {
    const target =
        !asked || encodeURIComponent(asked).length > LONGEST_IN_COOKIE
            ? null
            : URL.parse(asked, ANY_SITE);
    return target?.origin === ANY_SITE && !target.pathname.startsWith('//')
        ? `${target.pathname}${target.search}`
        : folders.admin;
}

export function keepState(state: string, path: string): string {
    return `${state}${path}`;
}

export function readState(kept: string | undefined) {
    return {
        path: readReturnPath(kept?.slice(STATE_LENGTH)),
        state: kept?.slice(0, STATE_LENGTH),
    };
}

import { MADE_PER_VISIT } from '~/lib/made-per-visit';
import { MISSING_PAGE } from '~/lib/missing-page';
import { isUnder } from '~/lib/paths';
import { folders, routes } from '~/lib/routes';

import { isShopAddress } from './fixed-addresses';

const BROWSER = 'user-agent';
const ASKED_FOR = 'sec-fetch-dest';
const ASKED_BY_SCRIPT = 'empty';
const WITHOUT_PAGES = [folders.api, folders.monitoring] as const;
const KEPT_ITEMS: ReadonlySet<string> = new Set([
    folders.dish,
    folders.package,
]);

function holdsAddress(path: string, search: string): boolean {
    return search !== '' || path === MISSING_PAGE;
}

export function isKeptItem(path: string): boolean {
    const [, first = '', item = ''] = path.split('/', 3);
    return item !== '' && KEPT_ITEMS.has(`/${first}`);
}

function mayBeKept(path: string): boolean {
    const [, first = ''] = path.split('/', 2);
    return path === routes.home || !isShopAddress(first) || isKeptItem(path);
}

function isPerVisit(headers: Headers, path: string, search: string): boolean {
    if (WITHOUT_PAGES.some((folder) => isUnder(path, folder))) {
        return false;
    }
    return (
        holdsAddress(path, search) ||
        (headers.get(ASKED_FOR) !== ASKED_BY_SCRIPT && !mayBeKept(path))
    );
}

export function headersOfPage(
    headers: Headers,
    path: string,
    search: string,
): Headers {
    if (!isPerVisit(headers, path, search)) {
        return headers;
    }
    const marked = new Headers(headers);
    marked.set(
        BROWSER,
        `${headers.get(BROWSER) ?? ''} ${MADE_PER_VISIT}`.trim(),
    );
    return marked;
}

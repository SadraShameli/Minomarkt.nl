import { insideFolders } from '~/lib/inside-paths';
import { isSameForEverybody } from '~/lib/list-question';
import { MADE_PER_VISIT } from '~/lib/made-per-visit';
import { MISSING_PAGE } from '~/lib/missing-page';
import { isUnder } from '~/lib/paths';
import { folders, routes } from '~/lib/routes';

import { isShopAddress } from './fixed-addresses';
import { isItem, isPlace } from './inside-address';

const BROWSER = 'user-agent';
const ASKED_FOR = 'sec-fetch-dest';
const ASKED_BY_SCRIPT = 'empty';
const WITHOUT_PAGES = [folders.api, folders.monitoring] as const;
const KEPT_SCREENS: ReadonlySet<string> = new Set([
    routes.home,
    routes.offers,
    routes.packages,
    routes.search,
]);

function holdsAddress(path: string, search: string): boolean {
    const question = path.split('/', 3)[2] ?? '';
    return (
        search !== '' ||
        path === MISSING_PAGE ||
        (isUnder(path, insideFolders.list) &&
            !isSameForEverybody(decodeURIComponent(question)))
    );
}

function mayBeKept(path: string): boolean {
    const [, first = ''] = path.split('/', 2);
    return (
        KEPT_SCREENS.has(path) ||
        isItem(path) ||
        isPlace(path) ||
        !(isShopAddress(first) || isUnder(path, insideFolders.visit))
    );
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

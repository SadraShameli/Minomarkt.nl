import { folders, routes } from '~/lib/routes';

import { isShopAddress } from './fixed-addresses';

const KEPT_ITEMS: ReadonlySet<string> = new Set([
    folders.dish,
    folders.package,
]);

export function mayBeKept(path: string, search: string): boolean {
    if (search !== '') {
        return false;
    }
    if (path === routes.home) {
        return true;
    }
    const [, first = '', item = ''] = path.split('/', 3);
    return (
        !isShopAddress(first) || (item !== '' && KEPT_ITEMS.has(`/${first}`))
    );
}

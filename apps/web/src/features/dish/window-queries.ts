import { queryOptions } from '@tanstack/react-query';

import { documentLocale } from '~/lib/i18n/document-locale';
import { askSite } from '~/lib/query/ask-site';
import { currentQueryClient } from '~/lib/query/query-client';
import { queryKeys } from '~/lib/query/query-keys';
import { apiRoutes } from '~/lib/routes';

import { DishForWindow, PackageForWindow } from './window-shapes';

export function dishWindow(address: string) {
    return queryOptions({
        queryFn: ({ signal }) =>
            askSite(apiRoutes.dishWindow(address), DishForWindow, signal),
        queryKey: queryKeys.dishWindow(address, documentLocale()),
    });
}

export function packageWindow(address: string) {
    return queryOptions({
        queryFn: ({ signal }) =>
            askSite(apiRoutes.packageWindow(address), PackageForWindow, signal),
        queryKey: queryKeys.packageWindow(address, documentLocale()),
    });
}

export function askWindowAgain(
    { queryKey }: ReturnType<typeof dishWindow | typeof packageWindow>,
): void {
    const client = currentQueryClient();
    void client.invalidateQueries({ queryKey });
    void client.invalidateQueries({ queryKey: queryKeys.everyMenuNow });
}

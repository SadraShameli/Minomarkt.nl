import type { MedusaContainer } from '@medusajs/framework/types';
import type {
    AddressBookOfMenu,
    LocalAddresses,
} from '@minomarkt/shared/shapes/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';

export async function readOwnAddresses(
    scope: MedusaContainer,
    locale: Locale,
): Promise<ReadonlyMap<string, string>> {
    const rows = await scope
        .resolve<DishService>(DISH_MODULE)
        .listLocalAddresses({ is_current: true, locale });
    return new Map(rows.map(({ address, thing_id }) => [thing_id, address]));
}

export async function readEveryAddress(
    scope: MedusaContainer,
): Promise<AddressBookOfMenu> {
    const rows = await scope
        .resolve<DishService>(DISH_MODULE)
        .listLocalAddresses({});
    const current: Record<string, LocalAddresses> = {};
    for (const { address, is_current, locale, thing_id } of rows) {
        if (is_current) {
            current[thing_id] = { ...current[thing_id], [locale]: address };
        }
    }
    return {
        current,
        former: rows
            .filter(({ is_current }) => !is_current)
            .map(({ address, thing_id }) => ({ address, id: thing_id })),
    };
}

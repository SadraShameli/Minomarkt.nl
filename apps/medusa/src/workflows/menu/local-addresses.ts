import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type {
    AddressBookOfMenu,
    LocalAddresses,
} from '@minomarkt/shared/shapes/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { z } from 'zod';

import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';

const EVERY_ADDRESS = `
    select "thing_id", "locale", "address"
    from "local_address"
    where "deleted_at" is null
    order by "id"`;

const Addresses = z.object({
    rows: z.array(
        z.object({
            address: z.string(),
            locale: z.enum(Locale),
            thing_id: z.string(),
        }),
    ),
});

export async function readOwnAddresses(
    scope: MedusaContainer,
    locale: Locale,
): Promise<ReadonlyMap<string, string>> {
    const rows = await scope
        .resolve<DishService>(DISH_MODULE)
        .listLocalAddresses({ locale });
    return new Map(rows.map(({ address, thing_id }) => [thing_id, address]));
}

export async function readEveryAddress(
    scope: MedusaContainer,
): Promise<AddressBookOfMenu> {
    const { rows } = Addresses.parse(
        await scope
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)
            .raw(EVERY_ADDRESS),
    );
    const current: Record<string, LocalAddresses> = {};
    for (const { address, locale, thing_id } of rows) {
        current[thing_id] = { ...current[thing_id], [locale]: address };
    }
    return { current };
}

export function addressesIn(
    { current }: AddressBookOfMenu,
    locale: Locale,
): ReadonlyMap<string, string> {
    return new Map(
        Object.entries(current).flatMap(([id, addresses]) => {
            const address = addresses[locale];
            return address === undefined ? [] : [[id, address] as const];
        }),
    );
}

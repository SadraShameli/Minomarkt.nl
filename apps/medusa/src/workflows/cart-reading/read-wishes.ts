import type { MedusaContainer } from '@medusajs/framework/types';
import { ClockTime } from '@minomarkt/shared/shapes/basics';

import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import type { ShopCart } from '~/workflows/cart/read-cart';

export interface Wishes {
    readonly allergenIdsToAvoid: readonly string[];
    readonly preferredTime: ClockTime | null;
}

export async function readWishes(
    scope: MedusaContainer,
    { customer }: Pick<ShopCart, 'customer'>,
): Promise<Wishes> {
    if (customer === null) {
        return { allergenIdsToAvoid: [], preferredTime: null };
    }
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles(
            { customer_id: customer.id },
            { select: ['id', 'allergens', 'preferred_pickup_time'], take: 1 },
        );
    return {
        allergenIdsToAvoid: profile?.allergens ?? [],
        preferredTime:
            ClockTime.safeParse(profile?.preferred_pickup_time).data ?? null,
    };
}

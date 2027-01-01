import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { addMinutes } from '@minomarkt/shared/dates';
import type { AccountOverview } from '@minomarkt/shared/shapes/account';
import type { Locale } from '@minomarkt/shared/values/locale';
import { BookingState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';

import { readOrdersToClaim } from './claim-orders';
import { isConfirmed } from './email-address';
import { type OwnOrder, readOwnOrders, readViews } from './read-orders';

const LAST_ORDERS = 3;
const MINUTES_OF_PATIENCE = 4 * 60;

async function findNextOrder(
    scope: MedusaContainer,
    orders: readonly OwnOrder[],
): Promise<OwnOrder | undefined> {
    const coming = orders.filter(({ state }) =>
        TO_BE_PICKED_UP.includes(state),
    );
    if (coming.length === 0) {
        return undefined;
    }
    const [booking] = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            {
                order_id: coming.map(({ orderId }) => orderId),
                starts_at: {
                    $gte: addMinutes(new Date(), -MINUTES_OF_PATIENCE),
                },
                state: BookingState.Active,
            },
            { order: { starts_at: 'ASC' }, take: 1 },
        );
    return coming.find(({ orderId }) => orderId === booking?.order_id);
}

async function readShownOrders(
    scope: MedusaContainer,
    customerId: string,
    language: Locale,
): Promise<Pick<AccountOverview, 'lastOrders' | 'nextOrder'>> {
    const orders = await readOwnOrders(scope, customerId);
    const next = await findNextOrder(scope, orders);
    const last = orders.filter((order) => order !== next).slice(0, LAST_ORDERS);
    const views = await readViews(
        scope,
        next ? [next, ...last] : last,
        language,
    );
    const [nextOrder = null] = next ? views : [];
    return { lastOrders: next ? views.slice(1) : views, nextOrder };
}

async function countOrdersToClaim(
    scope: MedusaContainer,
    customerId: string,
): Promise<number | null> {
    const [{ email }, [profile]] = await Promise.all([
        scope
            .resolve(Modules.CUSTOMER)
            .retrieveCustomer(customerId, { select: ['email'] }),
        scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles({ customer_id: customerId }, { take: 1 }),
    ]);
    return isConfirmed(email, profile?.confirmed_email)
        ? (await readOrdersToClaim(scope, email)).length
        : null;
}

export async function readOverview(
    scope: MedusaContainer,
    customerId: string,
    language: Locale,
): Promise<AccountOverview> {
    const [shown, ordersToClaim] = await Promise.all([
        readShownOrders(scope, customerId, language),
        countOrdersToClaim(scope, customerId),
    ]);
    return { ...shown, ordersToClaim };
}

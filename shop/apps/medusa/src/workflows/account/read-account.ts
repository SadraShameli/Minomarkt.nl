import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { addMinutes } from '@minomarkt/shared/dates';
import type { Account } from '@minomarkt/shared/shapes/account';
import { BookingState, OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { OLD_PASSWORD_PROVIDER } from '../../modules/old-password/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import type { PointsService } from '../../modules/points/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readOrdersToClaim } from './claim-orders.ts';
import { isConfirmed } from './email-address.ts';
import { type OwnOrder, readOwnOrders, readViews } from './read-orders.ts';
import { readMessages } from './save-messages.ts';
import { keepOffered, readOfferedTimes } from './save-pickup-time.ts';

const LAST_ORDERS = 3;
const MINUTES_OF_PATIENCE = 4 * 60;
const PASSWORD_PROVIDER = 'emailpass';
const GOOGLE_PROVIDER = 'google';

const IN_THE_KITCHEN: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
];

function nameToShow(
    displayName: string | null | undefined,
    firstName: string | null | undefined,
    email: string,
): string {
    const [beforeAt = ''] = email.split('@', 1);
    return displayName || firstName || beforeAt;
}

async function readProviders(
    scope: MedusaContainer,
    customerId: string,
): Promise<ReadonlySet<string>> {
    const identities = await scope
        .resolve(Modules.AUTH)
        .listAuthIdentities(
            { app_metadata: { customer_id: customerId } },
            { relations: ['provider_identities'] },
        );
    return new Set(
        identities.flatMap(({ provider_identities }) =>
            (provider_identities ?? []).map(({ provider }) => provider),
        ),
    );
}

async function findNextOrder(
    scope: MedusaContainer,
    orders: readonly OwnOrder[],
): Promise<OwnOrder | undefined> {
    const coming = orders.filter(({ state }) =>
        IN_THE_KITCHEN.includes(state),
    );
    if (coming.length === 0) {
        return undefined;
    }
    const [booking] = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            {
                order_id: coming.map(({ orderId }) => orderId),
                starts_at: { $gte: addMinutes(new Date(), -MINUTES_OF_PATIENCE) },
                state: BookingState.Active,
            },
            { order: { starts_at: 'ASC' }, take: 1 },
        );
    return coming.find(({ orderId }) => orderId === booking?.order_id);
}

async function readBalance(
    scope: MedusaContainer,
    customerId: string,
): Promise<Account['points']> {
    const { enabled } = await readSettings(SettingGroup.Points);
    if (!enabled) {
        return null;
    }
    const { balance, pending } = await scope
        .resolve<PointsService>(POINTS_MODULE)
        .readBalance(customerId);
    return { balance, pending };
}

export async function readAccount(
    scope: MedusaContainer,
    customerId: string,
): Promise<Account> {
    const [customer, [profile], orders] = await Promise.all([
        scope.resolve(Modules.CUSTOMER).retrieveCustomer(customerId),
        scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles({ customer_id: customerId }, { take: 1 }),
        readOwnOrders(scope, customerId),
    ]);
    const { email, first_name, last_name, phone } = customer;
    const emailConfirmed = isConfirmed(email, profile?.confirmed_email);
    const next = await findNextOrder(scope, orders);
    const [
        providers,
        nextOrders,
        lastOrders,
        ordersToClaim,
        points,
        messages,
        pickupTimes,
    ] = await Promise.all([
        readProviders(scope, customerId),
        readViews(scope, next ? [next] : []),
        readViews(
            scope,
            orders.filter((order) => order !== next).slice(0, LAST_ORDERS),
        ),
        emailConfirmed ? readOrdersToClaim(scope, email) : null,
        readBalance(scope, customerId),
        readMessages(scope, customerId),
        readOfferedTimes(),
    ]);
    return {
        customerId,
        displayName: nameToShow(profile?.display_name, first_name, email),
        email,
        emailConfirmed,
        firstName: first_name ?? '',
        googleConnected: providers.has(GOOGLE_PROVIDER),
        hasPassword:
            providers.has(PASSWORD_PROVIDER) ||
            providers.has(OLD_PASSWORD_PROVIDER),
        lastName: last_name ?? '',
        lastOrders,
        messages,
        nextOrder: nextOrders[0] ?? null,
        ordersToClaim: ordersToClaim?.length ?? null,
        phone: phone ?? '',
        pickupTime: keepOffered(profile?.preferred_pickup_time, pickupTimes),
        pickupTimes,
        points,
    };
}

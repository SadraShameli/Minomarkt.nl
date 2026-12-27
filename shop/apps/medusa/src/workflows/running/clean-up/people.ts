import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { LinkKind, PrivacyState } from '@minomarkt/shared/values/people';
import { SignupState } from '@minomarkt/shared/values/requests';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subDays, subYears } from 'date-fns';

import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { readSettings } from '~/modules/system/settings/read';

import {
    forEachRow,
    inBatches,
    ONE_BATCH,
    ROWS_AT_ONCE,
    StoredRows,
} from './batches.ts';
import { KEEP_DAYS, KEEP_YEARS } from './periods.ts';

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

export function removeUnconfirmedSignups(
    scope: MedusaContainer,
): Promise<number> {
    const people = peopleOf(scope);
    const old = {
        created_at: { $lt: subDays(new Date(), KEEP_DAYS.signups) },
        state: { $ne: SignupState.Accepted },
    };
    return inBatches(
        () => people.listNewsletterSignups(old, ONE_BATCH),
        async (ids) => {
            await people.deleteOneTimeLinks({
                kind: LinkKind.Newsletter,
                subject: ids,
            });
            await people.deleteNewsletterSignups(ids);
        },
    );
}

export function removeStockAlerts(scope: MedusaContainer): Promise<number> {
    const people = peopleOf(scope);
    const now = new Date();
    const old = {
        $or: [
            { sent_at: { $lt: subDays(now, KEEP_DAYS.stockAlertsSent) } },
            {
                created_at: {
                    $lt: subYears(now, KEEP_YEARS.stockAlertsUnsent),
                },
                sent_at: null,
            },
        ],
    };
    return inBatches(
        () => people.listStockAlerts(old, ONE_BATCH),
        (ids) => people.deleteStockAlerts(ids),
    );
}

export function forgetPrivacyFiles(scope: MedusaContainer): Promise<number> {
    const people = peopleOf(scope);
    const old = { file: { $ne: null }, file_ends_at: { $lt: new Date() } };
    return inBatches(
        () => people.listPrivacyRequests(old, ONE_BATCH),
        (ids) =>
            people.updatePrivacyRequests({
                data: { file: null },
                selector: { id: ids },
            }),
    );
}

export function forgetPrivacyContacts(scope: MedusaContainer): Promise<number> {
    const people = peopleOf(scope);
    const oldest = {
        $lt: subYears(new Date(), KEEP_YEARS.privacyRequests),
    };
    const old = {
        $or: [
            { done_at: oldest },
            { created_at: oldest, state: PrivacyState.Asked },
        ],
        contact: { $ne: null },
    };
    return inBatches(
        () => people.listPrivacyRequests(old, ONE_BATCH),
        (ids) =>
            people.updatePrivacyRequests({
                data: { contact: null, file: null, result: null },
                selector: { id: ids },
            }),
    );
}

export async function removeGuestsWithoutOrder(
    scope: MedusaContainer,
): Promise<number> {
    const { cartDays } = await readSettings(SettingGroup.Ordering);
    const customers = scope.resolve(Modules.CUSTOMER);
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const before = subDays(new Date(), cartDays);
    const ownedByGuest = (table: 'cart' | 'order') =>
        database(table)
            .select('id')
            .whereNull(`${table}.deleted_at`)
            .whereRaw('?? = ??', [`${table}.customer_id`, 'customer.id']);
    return forEachRow(
        async ({ id: { $gt: last } }) =>
            StoredRows.parse(
                await database('customer')
                    .select('id')
                    .where({ has_account: false })
                    .whereNull('deleted_at')
                    .where('created_at', '<', before)
                    .where('id', '>', last)
                    .whereNotExists(ownedByGuest('order'))
                    .whereNotExists(ownedByGuest('cart'))
                    .orderBy('id')
                    .limit(ROWS_AT_ONCE),
            ),
        async ({ id }) => {
            const ofGuest = { customer_id: id };
            const one = { select: ['id' as const], take: 1 };
            const [orders, carts] = await Promise.all([
                scope.resolve(Modules.ORDER).listOrders(ofGuest, one),
                scope.resolve(Modules.CART).listCarts(ofGuest, one),
            ]);
            if (orders.length > 0 || carts.length > 0) {
                return false;
            }
            await customers.deleteCustomers(id);
            return true;
        },
    );
}

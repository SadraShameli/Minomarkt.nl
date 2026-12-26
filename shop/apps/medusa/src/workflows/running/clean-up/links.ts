import type { MedusaContainer } from '@medusajs/framework/types';
import { LinkKind } from '@minomarkt/shared/values/people';
import { subDays } from 'date-fns';

import { PEOPLE_MODULE } from '../../../modules/people/index.ts';
import type { PeopleService } from '../../../modules/people/service.ts';
import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';
import { TELEGRAM_MODULE } from '../../../modules/telegram/index.ts';
import type { TelegramService } from '../../../modules/telegram/service.ts';
import { KeyStart } from '../../../telegram/session-store.ts';
import { inBatches, ONE_BATCH } from './batches.ts';
import { KEEP_DAYS } from './periods.ts';

function usedOrExpired() {
    const oldest = { $lt: subDays(new Date(), KEEP_DAYS.links) };
    return { $or: [{ used_at: oldest }, { expires_at: oldest }] };
}

export function removeOneTimeLinks(scope: MedusaContainer): Promise<number> {
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    const old = { ...usedOrExpired(), kind: { $ne: LinkKind.Newsletter } };
    return inBatches(
        () => people.listOneTimeLinks(old, ONE_BATCH),
        (ids) => people.deleteOneTimeLinks(ids),
    );
}

export function removeConfirmations(scope: MedusaContainer): Promise<number> {
    const staff = scope.resolve<StaffService>(STAFF_MODULE);
    const old = usedOrExpired();
    return inBatches(
        () => staff.listConfirmations(old, ONE_BATCH),
        (ids) => staff.deleteConfirmations(ids),
    );
}

export function removeTelegramSessions(
    scope: MedusaContainer,
): Promise<number> {
    const telegram = scope.resolve<TelegramService>(TELEGRAM_MODULE);
    const now = new Date();
    return inBatches(
        () =>
            telegram.listTelegramSessions(
                {
                    $not: { key: { $like: `${KeyStart.Shown}%` } },
                    expires_at: { $lt: now },
                },
                ONE_BATCH,
            ),
        (ids) => telegram.deleteTelegramSessions(ids),
    );
}

export function removeTelegramUpdates(
    scope: MedusaContainer,
): Promise<number> {
    const telegram = scope.resolve<TelegramService>(TELEGRAM_MODULE);
    const oldest = { $lt: subDays(new Date(), KEEP_DAYS.links) };
    const old = {
        $or: [
            { handled_at: oldest },
            { handled_at: null, received_at: oldest },
        ],
    };
    return inBatches(
        () => telegram.listTelegramUpdates(old, ONE_BATCH),
        (ids) => telegram.deleteTelegramUpdates(ids),
    );
}

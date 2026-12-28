import { createHmac, timingSafeEqual } from 'node:crypto';

import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import type { LinkAddress } from '@minomarkt/emails/lib/addresses';
import type { MailDish } from '@minomarkt/emails/lib/values';
import { lowestPrice } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readEnvironment } from '~/environment';
import { SmallLock, underSmallLock } from '~/lib/locks';
import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { StockAlert } from '~/modules/people/models/stock-alert';
import type { PeopleService } from '~/modules/people/service';
import { readSettings } from '~/modules/system/settings/read';

export const STOCK_ALERT = 'stock_alert';
const PURPOSE = 'stock-alert-stop:';
const BETWEEN = '.';

export type StockAlertRow = InferTypeOf<typeof StockAlert>;

export function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

export async function areStockAlertsOn(): Promise<boolean> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    return kinds[MessageKind.StockAlertConfirm];
}

export async function requireStockAlerts(): Promise<void> {
    if (!(await areStockAlertsOn())) {
        throwProblem(ProblemCode.MessageOff, {
            kind: MessageKind.StockAlertConfirm,
        });
    }
}

export async function findAlert(
    scope: MedusaContainer,
    id: string,
): Promise<StockAlertRow | null> {
    const [alert] = await peopleOf(scope).listStockAlerts({ id }, { take: 1 });
    return alert ?? null;
}

export function underAddressLock<Result>(
    scope: MedusaContainer,
    email: string,
    work: () => Promise<Result>,
): Promise<Result> {
    const { emailKey } = personKeys({ email });
    if (emailKey === undefined) {
        throw new Error('A stock alert needs an address');
    }
    return underSmallLock(scope, SmallLock.address(emailKey), work);
}

export function mailDishOf(dish: Dish): MailDish {
    const { id, name, photo } = dish;
    return {
        choices: [],
        id,
        name,
        photo,
        priceCents: lowestPrice(dish),
    };
}

function signatureOf(alertId: string, key: string): Buffer {
    return createHmac('sha256', key).update(`${PURPOSE}${alertId}`).digest();
}

export function stopAddressOf(
    alertId: string,
    key: string = readEnvironment().PERSON_KEY,
): LinkAddress {
    const signature = signatureOf(alertId, key).toString('base64url');
    const stop = `${alertId}${BETWEEN}${signature}`;
    return `/voorraadmelding/?${new URLSearchParams({ stop })}`;
}

export function readStopCode(
    code: string,
    key: string = readEnvironment().PERSON_KEY,
): string | null {
    const [alertId = '', signature = ''] = code.split(BETWEEN);
    const wanted = signatureOf(alertId, key);
    const given = Buffer.from(signature, 'base64url');
    return given.length === wanted.length && timingSafeEqual(given, wanted)
        ? alertId
        : null;
}

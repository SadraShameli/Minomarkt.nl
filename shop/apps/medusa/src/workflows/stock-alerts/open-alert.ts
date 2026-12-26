import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { personKeys } from '../../lib/person-key.ts';
import { throwProblem } from '../../lib/problem.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { StockAlert } from '../../modules/people/models/stock-alert.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

export const STOCK_ALERT = 'stock_alert';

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
    const [alert] = await peopleOf(scope).listStockAlerts(
        { id },
        { take: 1 },
    );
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

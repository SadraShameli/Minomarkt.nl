import type { MedusaContainer } from '@medusajs/framework/types';
import { captureError } from '@minomarkt/observability/logger';
import { MailMonth } from '@minomarkt/shared/mail-month';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';

import { throwProblem } from '~/lib/problem';

import {
    findUsedUp,
    isMonthNearlyUsed,
    type MailLimit,
    mailLimitAlert,
} from './mail-month';
import { raiseAlertAlone } from './raise-alert';

export async function tellMailLimit(
    scope: MedusaContainer,
    limit: MailLimit,
): Promise<void> {
    try {
        const { result } = await raiseAlertAlone(scope).run({
            input: mailLimitAlert(limit),
        });
        if (result.ids.length > 0) {
            captureError(new Error(`The limit ${limit} is reached`));
        }
    } catch (error) {
        captureError(error);
    }
}

export async function hasMonthRoom(
    scope: MedusaContainer,
    kind: MessageKind,
    excludeId?: string,
): Promise<boolean> {
    const usedUp = await findUsedUp(scope, kind, excludeId);
    if (usedUp !== null) {
        await tellMailLimit(scope, usedUp);
    }
    return usedUp === null;
}

export async function requireMonthRoom(
    scope: MedusaContainer,
    kind: MessageKind,
): Promise<void> {
    if (!(await hasMonthRoom(scope, kind))) {
        throwProblem(ProblemCode.MailLimit, { period: MailLimitPeriod.Month });
    }
}

export async function tellNearlyUsed(scope: MedusaContainer): Promise<void> {
    try {
        if (await isMonthNearlyUsed(scope)) {
            await tellMailLimit(scope, MailMonth.All);
        }
    } catch (error) {
        captureError(error);
    }
}

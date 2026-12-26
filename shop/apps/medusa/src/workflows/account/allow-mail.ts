import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { countAttempt, giveBackAttempt } from '../../api/limits/count.ts';
import { throwProblem } from '../../lib/problem.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

const EVERYBODY = '';

export async function requireAccountMail(kind: MessageKind): Promise<void> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    if (!kinds[kind]) {
        throwProblem(ProblemCode.MessageOff, { kind });
    }
    const { allowed } = await countAttempt(LimitName.AccountMailTotal);
    if (!allowed) {
        throwProblem(ProblemCode.MailLimit, { period: MailLimitPeriod.Day });
    }
}

export const allowAccountMail = createStep(
    'allow-account-mail',
    async (kind: MessageKind) => {
        await requireAccountMail(kind);
        return new StepResponse(kind, true);
    },
    async (isCounted) => {
        if (isCounted) {
            await giveBackAttempt(LimitName.AccountMailTotal, EVERYBODY);
        }
    },
);

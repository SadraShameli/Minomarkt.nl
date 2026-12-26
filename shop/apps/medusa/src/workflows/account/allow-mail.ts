import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { countAttempt, giveBackAttempt } from '../../api/limits/count.ts';
import { throwProblem } from '../../lib/problem.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

const EVERYBODY = '';

export const allowAccountMail = createStep(
    'allow-account-mail',
    async (kind: MessageKind) => {
        const { kinds } = await readSettings(SettingGroup.Messages);
        if (!kinds[kind]) {
            return throwProblem(ProblemCode.MessageOff, { kind });
        }
        const { allowed } = await countAttempt(LimitName.AccountMailTotal);
        return allowed
            ? new StepResponse(kind, true)
            : throwProblem(ProblemCode.MailLimit, {
                  period: MailLimitPeriod.Day,
              });
    },
    async (isCounted) => {
        if (isCounted) {
            await giveBackAttempt(LimitName.AccountMailTotal, EVERYBODY);
        }
    },
);

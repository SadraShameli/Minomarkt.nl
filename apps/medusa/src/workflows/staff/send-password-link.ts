import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { generateResetPasswordTokenWorkflow } from '@medusajs/medusa/core-flows';
import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { isReached } from '~/api/limits/count';
import { throwProblem } from '~/lib/problem';
import { actorOf, writeLog } from '~/modules/staff/access/log';
import { PASSWORD_PROVIDER } from '~/workflows/account/password-identity';
import { requireMonthRoom } from '~/workflows/messages/tell-mail-limit';

import { requireStaffMail } from './staff-mail';
import { requireMember, type StaffAct } from './staff-rules';

const STAFF_ACTOR = 'user';

export async function sendPasswordLink(
    scope: MedusaContainer,
    { channel, key, person, staffId }: StaffAct & { readonly staffId: string },
): Promise<void> {
    const { email, on, user_id } = await requireMember(scope, staffId);
    if (user_id === null || !on) {
        throwProblem(ProblemCode.NotPossibleNow, {
            at: null,
            person: null,
            state: null,
        });
    }
    await requireStaffMail(scope, email, MessageKind.StaffPasswordReset);
    const limit = LimitName.StaffPasswordMail;
    const { allowed, waitSeconds } = await isReached(limit, staffId);
    if (!allowed) {
        throwProblem(ProblemCode.TooManyAttempts, { limit, waitSeconds });
    }
    await requireMonthRoom(scope, MessageKind.StaffPasswordReset);
    const { http } = scope.resolve(
        ContainerRegistrationKeys.CONFIG_MODULE,
    ).projectConfig;
    await generateResetPasswordTokenWorkflow(scope).run({
        input: {
            actorType: STAFF_ACTOR,
            entityId: email,
            jwtOptions: http.jwtOptions,
            provider: PASSWORD_PROVIDER,
            secret: http.jwtSecret ?? '',
        },
    });
    await writeLog(scope, {
        action: StaffAction.StaffChange,
        channel,
        details: { work: 'password_link' },
        key,
        person: actorOf(person),
        result: ActionResult.Done,
        subject: staffId,
    });
}

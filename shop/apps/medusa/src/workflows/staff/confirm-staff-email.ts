import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';
import { readIdentity, writeStaffEmail } from './change-email.ts';
import { withStaffLock } from './staff-lock.ts';
import {
    refuseUsedEmail,
    requireMember,
    type StaffAct,
} from './staff-rules.ts';

const EMAIL_ENTITY = 'email';

export interface ConfirmStaffEmailInput extends Omit<StaffAct, 'key'> {
    readonly code: string;
}

const confirmStep = createStep(
    'confirm-staff-email',
    async ({ code, person }: ConfirmStaffEmailInput, { container }) => {
        const { email: before, user_id: userId } = await requireMember(
            container,
            person.id,
        );
        if (userId === null) {
            return throwProblem(ProblemCode.LinkUnknown, {});
        }
        const { id: identityId } = await readIdentity(container, userId);
        const auth = container.resolve(Modules.AUTH);
        const confirmed = await auth
            .confirmAuthVerification({ code })
            .catch(() => throwProblem(ProblemCode.LinkExpired, {}));
        if (
            confirmed.auth_identity_id !== identityId ||
            confirmed.entity_type !== EMAIL_ENTITY
        ) {
            return throwProblem(ProblemCode.LinkUnknown, {});
        }
        const place = { staffId: person.id, userId };
        await refuseUsedEmail(container, confirmed.entity_id);
        await writeStaffEmail(container, {
            ...place,
            email: confirmed.entity_id,
        });
        return new StepResponse(
            { verificationId: confirmed.id },
            { ...place, email: before },
        );
    },
    async (before, { container }) => {
        if (before) {
            await writeStaffEmail(container, before);
        }
    },
);

export const confirmStaffEmail = createWorkflow(
    'confirm-staff-email',
    (input: WorkflowData<ConfirmStaffEmailInput>) => {
        const confirmed = withStaffLock(() => confirmStep(input));
        logAction(
            transform({ confirmed, input }, (given) => ({
                action: StaffAction.StaffChange,
                channel: given.input.channel,
                details: { fields: ['email'], work: 'confirm_email' },
                key: `staff-email:${given.confirmed.verificationId}`,
                person: actorOf(given.input.person),
                result: ActionResult.Done,
                subject: given.input.person.id,
            })),
        );
        return new WorkflowResponse(undefined);
    },
);

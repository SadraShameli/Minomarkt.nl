import type { MedusaContainer } from '@medusajs/framework/types';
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

import { throwProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';
import { logAction } from '~/workflows/access/log-action';
import { PASSWORD_PROVIDER } from '~/workflows/account/password-identity';

import {
    refuseUsedEmail,
    requireMember,
    type StaffAct,
    staffOf,
    withStaffLock,
} from './staff-rules';

export interface StaffEmail {
    readonly email: string;
    readonly staffId: string;
    readonly userId: string;
}

export async function readIdentity(scope: MedusaContainer, userId: string) {
    const [identity] = await scope
        .resolve(Modules.AUTH)
        .listAuthIdentities(
            { app_metadata: { user_id: userId } },
            { relations: ['provider_identities'], take: 1 },
        );
    return identity ?? throwProblem(ProblemCode.NotFound, {});
}

export async function writeStaffEmail(
    scope: MedusaContainer,
    { email, staffId, userId }: StaffEmail,
): Promise<void> {
    const { provider_identities: ways = [] } = await readIdentity(
        scope,
        userId,
    );
    const auth = scope.resolve(Modules.AUTH);
    await auth.updateProviderIdentities(
        ways
            .filter(({ provider }) => provider === PASSWORD_PROVIDER)
            .map(({ id }) => ({ entity_id: email, id })),
    );
    const user = { email, id: userId };
    await scope.resolve(Modules.USER).updateUsers(user);
    await staffOf(scope).updateStaffMembers({ email, id: staffId });
}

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

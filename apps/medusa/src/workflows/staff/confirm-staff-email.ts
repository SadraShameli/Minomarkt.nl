import { randomUUID } from 'node:crypto';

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
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';
import { logAction } from '~/workflows/access/log-action';
import { PASSWORD_PROVIDER } from '~/workflows/account/password-identity';
import { raiseAlert } from '~/workflows/messages/raise-alert';

import {
    refuseUsedEmail,
    requireMember,
    type StaffAct,
    staffOf,
    withStaffLock,
} from './staff-rules';

export interface StaffEmail {
    readonly askedEmail: string | null;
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
    { askedEmail, email, staffId, userId }: StaffEmail,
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
    await staffOf(scope).updateStaffMembers({
        asked_email: askedEmail,
        email,
        id: staffId,
    });
}

export interface ChangedStaffEmail {
    readonly event: string;
    readonly name: string;
    readonly newEmail: string;
    readonly oldEmail: string;
    readonly staffId: string;
}

export function tellNewStaffEmail(
    changed: WorkflowData<ChangedStaffEmail>,
): void {
    const alert = transform({ changed }, (given) => {
        const { event, ...values } = given.changed;
        return {
            subject: { event, id: values.staffId, type: 'staff_member' },
            values,
        };
    });
    raiseAlert(AlertKind.StaffEmailChanged, alert.subject, alert.values);
}

const EMAIL_ENTITY = 'email';

export interface ConfirmStaffEmailInput extends Omit<StaffAct, 'key'> {
    readonly code: string;
}

const confirmStep = createStep(
    'confirm-staff-email',
    async ({ code, person }: ConfirmStaffEmailInput, { container }) => {
        const {
            asked_email: askedEmail,
            email: before,
            name,
            user_id: userId,
        } = await requireMember(container, person.id);
        if (userId === null || askedEmail === null) {
            return throwProblem(ProblemCode.LinkUnknown, {});
        }
        const { id: identityId } = await readIdentity(container, userId);
        const auth = container.resolve(Modules.AUTH);
        const confirmed = await auth
            .confirmAuthVerification({ code })
            .catch(() => throwProblem(ProblemCode.LinkExpired, {}));
        if (
            confirmed.auth_identity_id !== identityId ||
            confirmed.entity_type !== EMAIL_ENTITY ||
            confirmed.entity_id !== askedEmail
        ) {
            return throwProblem(ProblemCode.LinkUnknown, {});
        }
        const place = { staffId: person.id, userId };
        await refuseUsedEmail(container, askedEmail);
        await writeStaffEmail(container, {
            ...place,
            askedEmail: null,
            email: askedEmail,
        });
        const changed: ChangedStaffEmail = {
            event: randomUUID(),
            name,
            newEmail: askedEmail,
            oldEmail: before,
            staffId: person.id,
        };
        return new StepResponse(changed, {
            ...place,
            askedEmail,
            email: before,
        });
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
        tellNewStaffEmail(confirmed);
        logAction(
            transform({ confirmed, input }, (given) => ({
                action: StaffAction.StaffChange,
                channel: given.input.channel,
                details: { fields: ['email'], work: 'confirm_email' },
                key: `staff-email:${given.confirmed.event}`,
                person: actorOf(given.input.person),
                result: ActionResult.Done,
                subject: given.input.person.id,
            })),
        );
        return new WorkflowResponse(undefined);
    },
);

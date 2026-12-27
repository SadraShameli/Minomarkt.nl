import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    MessageKind,
    type MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { type Channel, Role } from '@minomarkt/shared/values/people';

import { stateOf } from '~/workflows/catalogue/state-of';
import { SYSTEM_MODULE } from '../system/index.ts';
import type { SystemService } from '../system/service.ts';
import { logView, type StaffActor } from './access/log.ts';
import { STAFF_MODULE } from './index.ts';
import type { StaffService } from './service.ts';

const SCREEN = 'staff';
const MFA_ENABLED = 'enabled';

export interface StaffReader {
    readonly channel: Channel;
    readonly person: StaffActor;
}

export interface OpenInvitation {
    readonly expiresAt: string | null;
    readonly isExpired: boolean;
    readonly mail: MessageState | null;
}

export interface StaffOverview {
    readonly email: string;
    readonly id: string;
    readonly invitation: OpenInvitation | null;
    readonly lastSignInAt: string | null;
    readonly name: string;
    readonly on: boolean;
    readonly role: Role;
    readonly savedState: string;
    readonly secondStepDone: boolean;
    readonly telegramNumbers: readonly string[];
    readonly userId: string | null;
}

interface MemberFields {
    readonly accounts: readonly { readonly telegram_user_id: string }[];
    readonly email: string;
    readonly name: string;
    readonly on: boolean;
    readonly role: Role;
}

export function savedStateOfMember({
    accounts,
    email,
    name,
    on,
    role,
}: MemberFields): string {
    const numbers = accounts.map((account) => account.telegram_user_id);
    return stateOf([email, name, on, role, numbers.toSorted()]);
}

async function hasSecondStep(
    scope: MedusaContainer,
    userId: string,
): Promise<boolean> {
    const auth = scope.resolve(Modules.AUTH);
    const identities = await auth.listAuthIdentities(
        { app_metadata: { user_id: userId } },
        { select: ['id'] },
    );
    const factors = await Promise.all(
        identities.map(({ id }) =>
            auth.listAuthMfa(
                { auth_identity_id: id, status: MFA_ENABLED },
                { select: ['id'], take: 1 },
            ),
        ),
    );
    return factors.some(({ length }) => length > 0);
}

async function readInvitation(
    scope: MedusaContainer,
    { email, id }: { readonly email: string; readonly id: string },
): Promise<OpenInvitation> {
    const [[invite], [mail]] = await Promise.all([
        scope
            .resolve(Modules.USER)
            .listInvites({ email }, { select: ['expires_at'], take: 1 }),
        scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
            {
                kind: MessageKind.StaffInvite,
                subject: `staff_member:${id}`,
            },
            { order: { created_at: 'DESC' }, select: ['state'], take: 1 },
        ),
    ]);
    const end = invite ? new Date(invite.expires_at) : null;
    return {
        expiresAt: end?.toISOString() ?? null,
        isExpired: end === null || end <= new Date(),
        mail: mail?.state ?? null,
    };
}

export async function readStaff(
    scope: MedusaContainer,
    { channel, person }: StaffReader,
    { id }: { readonly id?: string } = {},
): Promise<StaffOverview[]> {
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers(
            { removed_at: null, ...(id !== undefined && { id }) },
            { order: { name: 'ASC' }, relations: ['accounts'], take: null },
        );
    await logView(scope, { channel, person, screen: SCREEN, subject: SCREEN });
    const overview = await Promise.all(
        members.map(
            async (member): Promise<StaffOverview> => ({
                email: member.email,
                id: member.id,
                invitation:
                    member.user_id === null
                        ? await readInvitation(scope, member)
                        : null,
                lastSignInAt: member.last_sign_in_at
                    ? new Date(member.last_sign_in_at).toISOString()
                    : null,
                name: member.name,
                on: member.on,
                role: member.role,
                savedState: savedStateOfMember(member),
                secondStepDone:
                    member.user_id !== null &&
                    (await hasSecondStep(scope, member.user_id)),
                telegramNumbers: member.accounts.map(
                    ({ telegram_user_id }) => telegram_user_id,
                ),
                userId: member.user_id,
            }),
        ),
    );
    return overview.toSorted(
        (one, other) =>
            Number(other.role === Role.Owner) -
            Number(one.role === Role.Owner),
    );
}

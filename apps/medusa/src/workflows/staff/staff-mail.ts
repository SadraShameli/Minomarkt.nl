import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { readStaff, type StaffOverview } from '~/modules/staff/overview';
import { readSettings } from '~/modules/system/settings/read';
import { isBlockedAddress } from '~/workflows/messages/person-message';
import { requireMailOn } from '~/workflows/messages/require-mail';

import { NoMail } from './staff-input';

type StaffMailKind =
    | typeof MessageKind.StaffEmailConfirm
    | typeof MessageKind.StaffInvite
    | typeof MessageKind.StaffPasswordReset;

export interface StaffWithBlocks extends StaffOverview {
    readonly blockedEmails: readonly string[];
}

export async function readNoMail(
    scope: MedusaContainer,
    email: string,
    kind: StaffMailKind,
): Promise<NoMail | null> {
    if (await isBlockedAddress(scope, email)) {
        return NoMail.Blocked;
    }
    const { kinds } = await readSettings(SettingGroup.Messages);
    return kinds[kind] ? null : NoMail.Off;
}

export async function requireStaffMail(
    scope: MedusaContainer,
    email: string,
    kind: StaffMailKind,
): Promise<void> {
    if (await isBlockedAddress(scope, email)) {
        throwProblem(ProblemCode.AddressBlocked, {});
    }
    await requireMailOn(kind);
}

export async function readBlockedEmails(
    scope: MedusaContainer,
    emails: readonly (string | null)[],
): Promise<string[]> {
    const known = emails.filter((email) => email !== null);
    const answers = await Promise.all(
        known.map((email) => isBlockedAddress(scope, email)),
    );
    return known.filter((_, place) => answers[place]);
}

export async function readStaffWithBlocks(
    ...asked: Parameters<typeof readStaff>
): Promise<StaffWithBlocks[]> {
    const [scope] = asked;
    const staff = await readStaff(...asked);
    return Promise.all(
        staff.map(async (member) => ({
            ...member,
            blockedEmails: await readBlockedEmails(scope, [
                member.email,
                member.askedEmail,
            ]),
        })),
    );
}

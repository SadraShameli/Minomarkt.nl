import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';

import { FORMAT_ARGS, type Row, ui } from '~/cli/ui';
import { NoInput, PERSON_ARGS, showPersonal } from '~/cli/work';
import { actorOf } from '~/modules/staff/access/log';
import { readStaff, type StaffOverview } from '~/modules/staff/overview';
import { ROLE_NAMES } from '~/workflows/staff/change-staff';

function invitationOf({ invitation }: StaffOverview): string | null {
    if (invitation === null) {
        return null;
    }
    return invitation.isExpired ? 'verlopen' : 'open';
}

function rowOf(member: StaffOverview): Row {
    const { email, name, on, role, secondStepDone, telegramNumbers } = member;
    return {
        naam: name,
        'e-mailadres': email,
        rol: ROLE_NAMES[role],
        aan: on,
        'tweede stap': secondStepDone,
        telegram: telegramNumbers.join(', ') || null,
        uitnodiging: invitationOf(member),
    };
}

export const command = defineCommand({
    args: { ...FORMAT_ARGS, ...PERSON_ARGS },
    meta: { description: 'Show all staff with their role', name: 'list' },
    run: ({ args }) =>
        showPersonal(args, {
            action: StaffAction.StaffChange,
            input: NoInput,
            run: async ({ person, scope }) => {
                const staff = await readStaff(scope, {
                    channel: Channel.System,
                    person: actorOf(person),
                });
                ui.rows(staff.map(rowOf), args.format);
            },
        }),
});

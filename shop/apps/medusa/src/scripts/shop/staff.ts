import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import {
    readStaff,
    type StaffOverview,
} from '../../modules/staff/overview.ts';
import { ROLE_NAMES } from '../../workflows/staff/change-staff.ts';
import {
    makeOwner,
    NewOwner,
    OwnerWork,
    planOwner,
} from '../make-owner.ts';
import {
    actorFrom,
    defineCommand,
    defineWork,
    NoInput,
    type Row,
} from '../shop-runner/define-command.ts';

const PLANNED: Readonly<Record<OwnerWork, string>> = {
    [OwnerWork.Invited]:
        'Deze persoon wordt uitgenodigd als eigenaar. Je krijgt een link die één keer werkt.',
    [OwnerWork.Made]:
        'Deze persoon heeft al een login en wordt eigenaar. Openstaande sessies stoppen.',
    [OwnerWork.Reset]:
        'De tweede stap van de eigenaar gaat uit en alle sessies stoppen.',
};

const DONE: Readonly<Record<OwnerWork, string>> = {
    [OwnerWork.Invited]:
        'De eigenaar is uitgenodigd. Open deze link één keer:',
    [OwnerWork.Made]: 'Deze persoon is nu eigenaar. Inloggen kan hier:',
    [OwnerWork.Reset]:
        'De tweede stap staat uit en alle sessies zijn gestopt. Inloggen kan hier:',
};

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

export default defineCommand({
    summary: 'Medewerkers',
    works: {
        list: defineWork({
            action: StaffAction.StaffChange,
            changes: false,
            input: NoInput,
            run: async (context) => {
                const staff = await readStaff(context.scope, {
                    channel: Channel.System,
                    person: actorFrom(context),
                });
                return { rows: staff.map(rowOf) };
            },
            summary: 'Toont alle medewerkers met hun rol',
        }),
        owner: defineWork({
            changes: true,
            input: NewOwner,
            needsConfirm: true,
            run: async ({ scope }, wanted) => {
                const { link, work } = await makeOwner(scope, wanted);
                return { lines: [DONE[work], link] };
            },
            summary:
                'Maakt de eerste eigenaar of zet de tweede stap uit: email= name=',
            test: async ({ scope }, wanted) => {
                const { work } = await planOwner(scope, wanted);
                return { lines: [PLANNED[work]] };
            },
            withoutPerson: true,
        }),
    },
});

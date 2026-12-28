import { defineCommand } from 'citty';

import {
    makeOwner,
    NewOwner,
    OwnerWork,
    planOwner,
} from '~/cli/commands/staff/owner/make-owner';
import { ui } from '~/cli/ui';
import { changeWithoutPerson, CONFIRM_ARGS } from '~/cli/work';

const PLANNED: Readonly<Record<OwnerWork, string>> = {
    [OwnerWork.Invited]:
        'Deze persoon wordt uitgenodigd als eigenaar. Je krijgt een link die één keer werkt.',
    [OwnerWork.Made]:
        'Deze persoon heeft al een login en wordt eigenaar. Openstaande sessies stoppen.',
    [OwnerWork.Reset]:
        'De tweede stap van de eigenaar gaat uit en alle sessies stoppen.',
};

const DONE: Readonly<Record<OwnerWork, string>> = {
    [OwnerWork.Invited]: 'De eigenaar is uitgenodigd. Open deze link één keer:',
    [OwnerWork.Made]: 'Deze persoon is nu eigenaar. Inloggen kan hier:',
    [OwnerWork.Reset]:
        'De tweede stap staat uit en alle sessies zijn gestopt. Inloggen kan hier:',
};

export const command = defineCommand({
    args: {
        ...CONFIRM_ARGS,
        email: {
            description: 'Email address of the owner',
            required: true,
            type: 'string',
        },
        name: {
            description: 'Name of the owner',
            required: true,
            type: 'string',
        },
    },
    meta: {
        description: 'Make the first owner, or take the second step off',
        name: 'owner',
    },
    run: ({ args }) =>
        changeWithoutPerson(args, {
            input: NewOwner,
            preview: async (scope, wanted) => {
                const { work } = await planOwner(scope, wanted);
                ui.lines([PLANNED[work]]);
            },
            run: async (scope, wanted) => {
                const { link, work } = await makeOwner(scope, wanted);
                ui.lines([DONE[work], link]);
            },
        }),
});

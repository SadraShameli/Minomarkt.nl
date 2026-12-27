import type { MedusaContainer } from '@medusajs/framework/types';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import type { ArgsDef } from 'citty';
import { z } from 'zod';

import { Words } from '~/cli/commands/availability/words';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import {
    type AvailabilityItem,
    AvailabilityState,
} from '~/workflows/catalogue/availability';
import { readAvailability } from '~/workflows/catalogue/read/read-availability';
import { startSettingAvailability } from '~/workflows/catalogue/set-availability';

export const SWITCH_ARGS = {
    ...CHANGE_ARGS,
    id: { description: 'Id of the dish or choice', type: 'string' },
    words: {
        description: 'Part of the name, instead of --id',
        required: false,
        type: 'positional',
        valueHint: 'words...',
    },
} satisfies ArgsDef;

export const STATE_NAMES = {
    [AvailabilityState.On]: 'aan',
    [AvailabilityState.Off]: 'uit',
    [AvailabilityState.OffUntilTomorrow]: 'uit tot morgen',
} as const satisfies Readonly<Record<AvailabilityState, string>>;

const SwitchQuestion = z
    .object({ id: Id.optional(), words: Words.optional() })
    .refine(({ id, words }) => (id === undefined) !== (words === undefined), {
        path: ['id'],
    });

type SwitchQuestion = z.infer<typeof SwitchQuestion>;

function nameOf({ name, place }: AvailabilityItem): string {
    return place === null ? name : `${name} (${place})`;
}

async function findItem(
    scope: MedusaContainer,
    question: SwitchQuestion,
    wanted: AvailabilityState,
): Promise<AvailabilityItem> {
    const isWantedOn = wanted === AvailabilityState.On;
    const { found } = await readAvailability(scope, question);
    const possible =
        question.id === undefined
            ? found.filter(
                  ({ state }) =>
                      (state === AvailabilityState.On) !== isWantedOn,
              )
            : found;
    const [item, ...others] = possible;
    if (item === undefined) {
        throw new Error(
            `Niets gevonden dat nu ${isWantedOn ? 'uit' : 'aan'} staat.`,
        );
    }
    if (others.length > 0) {
        throw new Error(
            `Er zijn meer treffers. Kies er één met --id: ${possible
                .map((one) => `${nameOf(one)} --id ${one.id}`)
                .join('; ')}.`,
        );
    }
    return item;
}

export function switchItem(
    flags: Parameters<typeof change>[0],
    wanted: typeof AvailabilityState.Off | typeof AvailabilityState.On,
): Promise<void> {
    return change(flags, {
        action: StaffAction.AvailabilitySet,
        input: SwitchQuestion,
        preview: async (scope, question) => {
            const item = await findItem(scope, question, wanted);
            ui.lines([
                `${nameOf(item)} staat nu ${STATE_NAMES[item.state]} en zou ${STATE_NAMES[wanted]} gaan.`,
            ]);
        },
        run: async ({ person, scope }, question) => {
            const item = await findItem(scope, question, wanted);
            await startSettingAvailability(
                scope,
                person,
                { id: item.id, seen: item.state, wanted },
                { channel: Channel.System },
            );
            ui.lines([`${nameOf(item)} staat nu ${STATE_NAMES[wanted]}.`]);
        },
    });
}

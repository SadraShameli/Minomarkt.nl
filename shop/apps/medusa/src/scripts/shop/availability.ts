import type { MedusaContainer } from '@medusajs/framework/types';
import { shortMomentText } from '@minomarkt/emails/chat/texts';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import {
    type AvailabilityItem,
    AvailabilityState,
} from '../../workflows/catalogue/availability.ts';
import { readAvailability } from '../../workflows/catalogue/read/read-availability.ts';
import { startSettingAvailability } from '../../workflows/catalogue/set-availability.ts';
import {
    type CommandWork,
    defineCommand,
    defineWork,
    personFrom,
    type Row,
} from '../shop-runner/define-command.ts';

const STATE_NAMES = {
    [AvailabilityState.On]: 'aan',
    [AvailabilityState.Off]: 'uit',
    [AvailabilityState.OffUntilTomorrow]: 'uit tot morgen',
} as const satisfies Readonly<Record<AvailabilityState, string>>;

const Words = z
    .array(z.string())
    .transform((words) => words.join(' '))
    .pipe(z.string().trim().min(1).max(100));

const ListInput = z.strictObject({ words: Words.optional() });

const SwitchInput = z
    .strictObject({ id: Id.optional(), words: Words.optional() })
    .refine(({ id, words }) => (id === undefined) !== (words === undefined), {
        path: ['id'],
    });

type SwitchInput = z.infer<typeof SwitchInput>;

function nameOf({ name, place }: AvailabilityItem): string {
    return place === null ? name : `${name} (${place})`;
}

function rowOf(item: AvailabilityItem): Row {
    const { id, name, offBy, offSince, place, state, stock } = item;
    return {
        id,
        naam: name,
        bij: place,
        staat: STATE_NAMES[state],
        voorraad: stock,
        'uit sinds': offSince === null ? null : shortMomentText(offSince),
        'uitgezet door': offBy,
    };
}

async function findItem(
    scope: MedusaContainer,
    question: SwitchInput,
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
            `Er zijn meer treffers. Kies er één met id=: ${possible
                .map((one) => `${nameOf(one)} id=${one.id}`)
                .join('; ')}.`,
        );
    }
    return item;
}

function switchWork(
    wanted: typeof AvailabilityState.Off | typeof AvailabilityState.On,
    summary: string,
): CommandWork {
    return defineWork({
        action: StaffAction.AvailabilitySet,
        changes: true,
        input: SwitchInput,
        run: async (context, question) => {
            const { scope } = context;
            const item = await findItem(scope, question, wanted);
            await startSettingAvailability(
                scope,
                personFrom(context),
                { id: item.id, seen: item.state, wanted },
                { channel: Channel.System },
            );
            return {
                lines: [`${nameOf(item)} staat nu ${STATE_NAMES[wanted]}.`],
            };
        },
        summary,
        test: async ({ scope }, question) => {
            const item = await findItem(scope, question, wanted);
            return {
                lines: [
                    `${nameOf(item)} staat nu ${STATE_NAMES[item.state]} en zou ${STATE_NAMES[wanted]} gaan.`,
                ],
            };
        },
    });
}

export default defineCommand({
    summary: 'Beschikbaarheid',
    works: {
        list: defineWork({
            changes: false,
            input: ListInput,
            run: async ({ scope }, { words }) => {
                const { found, off } = await readAvailability(scope, {
                    words,
                });
                return { rows: (words === undefined ? off : found).map(rowOf) };
            },
            summary:
                'Toont wat uit staat of op is, of zoekt een gerecht of keuze: [<woorden>]',
        }),
        off: switchWork(
            AvailabilityState.Off,
            'Zet een gerecht of keuze uit: <woorden> of id=',
        ),
        on: switchWork(
            AvailabilityState.On,
            'Zet een gerecht of keuze weer aan: <woorden> of id=',
        ),
    },
});

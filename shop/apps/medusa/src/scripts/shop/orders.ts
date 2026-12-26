import { shortDayText } from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { logView } from '../../modules/staff/access/log.ts';
import {
    type Board,
    BoardFilter,
    BoardShown,
    readBoard,
} from '../../workflows/staff-orders/read/board.ts';
import {
    actorFrom,
    type CommandContext,
    defineCommand,
    defineWork,
    NoInput,
    type Row,
} from '../shop-runner/define-command.ts';

const SCREEN = 'orders';

const TodayInput = z.strictObject({
    state: z.enum(BoardShown).default(BoardShown.Open),
});

function rowOf({
    name,
    number,
    phone,
    pickup,
    state,
    toCollectCents,
    totalCents,
}: OrderInShort): Row {
    return {
        bestelling: `#${number}`,
        dag: pickup === null ? null : shortDayText(pickup.day),
        tijd: pickup === null ? null : `${pickup.start}–${pickup.end}`,
        status: ORDER_STATE_NAMES[state],
        naam: name || null,
        telefoon: phone || null,
        totaal: amountText(totalCents),
        'nog te betalen': toCollectCents > 0 ? amountText(toCollectCents) : null,
    };
}

function rowsOf(
    orders: readonly OrderInShort[],
    { broken }: Pick<Board, 'broken'>,
): Row[] {
    return [
        ...orders.map(rowOf),
        ...broken.map(({ number }) => ({
            bestelling: `#${number}`,
            status: 'Kan niet worden getoond',
        })),
    ];
}

async function lookAt(
    context: CommandContext,
    shown: BoardShown,
): Promise<Board> {
    const { scope } = context;
    await logView(scope, {
        channel: Channel.System,
        person: actorFrom(context),
        screen: SCREEN,
        subject: SCREEN,
    });
    return readBoard(scope, { day: null, filter: BoardFilter.All, shown });
}

export default defineCommand({
    summary: 'Bestellingen',
    works: {
        open: defineWork({
            action: StaffAction.PersonView,
            changes: false,
            input: NoInput,
            run: async (context) => {
                const board = await lookAt(context, BoardShown.Open);
                return {
                    rows: rowsOf(
                        board.open.groups.flatMap(({ orders }) => orders),
                        board,
                    ),
                };
            },
            summary: 'Toont alle bestellingen die nog open staan',
        }),
        today: defineWork({
            action: StaffAction.PersonView,
            changes: false,
            input: TodayInput,
            run: async (context, { state }) => {
                const board = await lookAt(context, state);
                return {
                    rows: rowsOf(
                        board.day.times.flatMap(({ orders }) => orders),
                        board,
                    ),
                };
            },
            summary:
                'Toont de bestellingen die vandaag worden afgehaald: [state=open|finished|all], gewoon open',
        }),
    },
});

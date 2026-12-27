import { shortDayText } from '@minomarkt/emails/chat/texts';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { amountText } from '@minomarkt/shared/amounts';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { Channel } from '@minomarkt/shared/values/people';

import type { Row } from '~/cli/ui';
import type { StaffContext } from '~/cli/work';
import { actorOf, logView } from '~/modules/staff/access/log';
import {
    type Board,
    BoardFilter,
    type BoardShown,
    readBoard,
} from '~/workflows/staff-orders/read/board';

const SCREEN = 'orders';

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
        'nog te betalen':
            toCollectCents > 0 ? amountText(toCollectCents) : null,
    };
}

export function rowsOf(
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

export async function lookAtBoard(
    { person, scope }: StaffContext,
    shown: BoardShown,
): Promise<Board> {
    await logView(scope, {
        channel: Channel.System,
        person: actorOf(person),
        screen: SCREEN,
        subject: SCREEN,
    });
    return readBoard(scope, { day: null, filter: BoardFilter.All, shown });
}

import { ScreenCode } from '@minomarkt/emails/chat/buttons';

import { withNotice } from '~/telegram/answer';
import { wordsOf } from '~/telegram/order-list';
import type { TelegramPart } from '~/telegram/part';
import { shortenName } from '~/telegram/screens/availability-item';
import {
    listOfDays,
    type RequestList,
    showRequests,
} from '~/telegram/screens/request';

function otherDaysText(typed: string, { days }: RequestList): string | null {
    if (typed === '' || Number(typed) === (days ?? 0)) {
        return null;
    }
    const why = /^\d+$/.test(typed)
        ? 'Je kunt kiezen uit 7, 30 of 90 dagen, of 0 voor alle datums.'
        : `Ik begrijp ‘${shortenName(typed)}’ niet.`;
    return `${why} Je ziet ${
        days === null ? 'alle datums' : `de laatste ${days} dagen`
    }.`;
}

const part: TelegramPart = {
    command: {
        name: 'formulieren',
        open: async (context) => {
            const words = wordsOf(context);
            const list = listOfDays(words);
            return withNotice(
                await showRequests(context, list, 1),
                otherDaysText(words, list),
            );
        },
        screen: ScreenCode.Requests,
    },
};

export default part;

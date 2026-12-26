import { ScreenCode } from '@minomarkt/emails/chat/buttons';

import { wordsOf } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import { listOfDays, showRequests } from '../screens/request.ts';

const part: TelegramPart = {
    command: {
        name: 'formulieren',
        open: (context) =>
            showRequests(context, listOfDays(wordsOf(context)), 1),
        screen: ScreenCode.Requests,
    },
};

export default part;

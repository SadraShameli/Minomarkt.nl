import { ScreenCode } from '@minomarkt/emails/chat/buttons';

import { wordsOf } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import { showNewSearch } from '../screens/customer.ts';

const part: TelegramPart = {
    command: {
        name: 'klant',
        open: (context) =>
            showNewSearch(context, wordsOf(context).replaceAll(/\s+/g, ' ')),
        screen: ScreenCode.Customer,
    },
};

export default part;

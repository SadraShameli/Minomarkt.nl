import { ScreenCode } from '@minomarkt/emails/chat/buttons';

import type { TelegramPart } from '../part.ts';
import { showHandOver } from '../screens/hand-over-many.ts';

const part: TelegramPart = {
    command: {
        name: 'opgehaald',
        open: (context) => showHandOver(context, { page: 1, subject: '' }),
        screen: ScreenCode.HandOver,
    },
};

export default part;

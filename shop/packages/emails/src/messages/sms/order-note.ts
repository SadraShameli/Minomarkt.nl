import * as z from 'zod';

import { LONGEST_NOTE } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { shortenToFit, simpleLetters } from '../../lib/sms-text.ts';
import { always } from '../../lib/useful.ts';

export const orderNoteSms = defineMessage({
    kind: MessageKind.OrderNoteSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Notitie, zonder e-mailadres',
    startsOn: true,
    values: z.object({
        note: z.string().min(1).max(LONGEST_NOTE),
        number: z.string(),
    }),
    text: ({ note, number }, shop) =>
        shortenToFit(simpleLetters(note), (text, isShortened) => {
            const about = `Bericht van ${simpleLetters(shop.name)} over bestelling ${number}: ${text}`;
            return isShortened
                ? `${about}... Bel ons voor de rest: ${shop.phone}`
                : about;
        }),
    isStillUseful: always,
});

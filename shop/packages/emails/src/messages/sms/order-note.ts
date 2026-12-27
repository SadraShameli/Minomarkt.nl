import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { noteText } from '@minomarkt/emails/lib/sms-text';
import { always } from '@minomarkt/emails/lib/useful';
import { LONGEST_NOTE } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import * as z from 'zod';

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
    text: ({ note, number }, shop) => noteText(note, number, shop),
    isStillUseful: always,
});

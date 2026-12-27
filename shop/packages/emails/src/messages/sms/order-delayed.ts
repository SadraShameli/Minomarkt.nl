import { ClockTime } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { greeting, simpleLetters } from '@minomarkt/emails/lib/sms-text';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { SmsValues } from '@minomarkt/emails/lib/values';

export const orderDelayedSms = defineMessage({
    kind: MessageKind.OrderDelayedSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Iets later klaar',
    startsOn: true,
    values: SmsValues.extend({ start: ClockTime }),
    text: ({ name, number, start }, shop) =>
        `${greeting(name)} Je bestelling ${number} bij ${simpleLetters(shop.name)} is iets later klaar. Nieuwe afhaaltijd: ${start}. Sorry voor het wachten!`,
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
});

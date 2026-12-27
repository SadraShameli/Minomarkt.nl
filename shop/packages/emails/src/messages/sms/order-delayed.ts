import { ClockTime } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { defineMessage, MessageGroup } from '../../define.ts';
import { greeting, simpleLetters } from '../../lib/sms-text.ts';
import { whileOrderIs } from '../../lib/useful.ts';
import { SmsValues } from '../../lib/values.ts';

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

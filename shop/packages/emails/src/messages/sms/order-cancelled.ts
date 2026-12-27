import * as z from 'zod';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { greeting, simpleLetters } from '@minomarkt/emails/lib/sms-text';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { SmsValues } from '@minomarkt/emails/lib/values';

export const orderCancelledSms = defineMessage({
    kind: MessageKind.OrderCancelledSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Geannuleerd, zonder e-mailadres',
    startsOn: true,
    values: SmsValues.extend({ unpaid: z.boolean() }),
    text: ({ name, number, unpaid }, shop) =>
        unpaid
            ? `Bestelling ${number} is geannuleerd, want de betaling is niet gelukt. Er is niets afgeschreven.`
            : `${greeting(name)} Bestelling ${number} bij ${simpleLetters(shop.name)} is geannuleerd. Vragen? Bel ${shop.phone}.`,
    isStillUseful: whileOrderIs(
        OrderState.PaymentExpired,
        OrderState.Cancelled,
    ),
});

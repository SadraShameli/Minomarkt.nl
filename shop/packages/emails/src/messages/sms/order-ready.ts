import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { greeting, simpleLetters } from '@minomarkt/emails/lib/sms-text';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { SmsValues } from '@minomarkt/emails/lib/values';

export const orderReadySms = defineMessage({
    kind: MessageKind.OrderReadySms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Klaar om op te halen',
    startsOn: true,
    values: SmsValues,
    text: ({ name, number }, shop) =>
        `${greeting(name)} Je bestelling ${number} bij ${simpleLetters(shop.name)} staat klaar om opgehaald te worden.`,
    isStillUseful: whileOrderIs(OrderState.Ready),
});

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup } from '../../define.ts';
import { whileOrderIs } from '../../lib/useful.ts';
import { SmsValues } from '../../lib/values.ts';

export const orderReadySms = defineMessage({
    kind: MessageKind.OrderReadySms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Klaar om op te halen',
    startsOn: true,
    values: SmsValues,
    text: ({ name, number }, shop) =>
        `Hallo ${name}! Je bestelling ${number} bij ${shop.name} staat klaar om opgehaald te worden.`,
    isStillUseful: whileOrderIs(OrderState.Ready),
});

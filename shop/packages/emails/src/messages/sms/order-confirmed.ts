import * as z from 'zod';

import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LatePayment } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { LinkAddress, onSite } from '@minomarkt/emails/lib/addresses';
import { shortPickupText } from '@minomarkt/emails/lib/dutch';
import { greeting, simpleLetters } from '@minomarkt/emails/lib/sms-text';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { SmsValues } from '@minomarkt/emails/lib/values';

export const orderConfirmedSms = defineMessage({
    kind: MessageKind.OrderConfirmedSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Bevestiging zonder e-mailadres',
    startsOn: true,
    values: SmsValues.extend({
        address: LinkAddress,
        late: z.enum(LatePayment).nullable(),
        pickup: ChosenTime.nullable(),
    }),
    text: ({ address, late, name, number, pickup }, shop) =>
        late === LatePayment.Over
            ? `Je betaling voor bestelling ${number} is binnen, maar je afhaalmoment was al voorbij. Bel ons op ${shop.phone}.`
            : `${greeting(name)} Bestelling ${number} bij ${simpleLetters(shop.name)} is ontvangen. Afhalen: ${pickup ? shortPickupText(pickup) : 'nog niet ingepland'}. Bekijk je bestelling: ${onSite(address, shop)}`,
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
});

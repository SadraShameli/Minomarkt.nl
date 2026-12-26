import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LatePayment } from '@minomarkt/shared/values/order';

import { defineMessage, MessageGroup, type ShopDetails } from '../../define.ts';
import { CustomerOrderMail } from '../../layout/order-mail.tsx';
import { pickupText } from '../../lib/dutch.ts';
import { withShopName } from '../../lib/subject.ts';
import { IN_THE_KITCHEN, whileOrderIs } from '../../lib/useful.ts';
import { type CustomerOrder, OrderValues } from '../../lib/values.ts';

function subjectOf({ late, number, pickup }: CustomerOrder): string {
    if (late === LatePayment.Over) {
        return `Bestelling #${number} betaald, bel ons voor een nieuw afhaalmoment`;
    }

    const moment = pickup ? pickupText(pickup) : 'Nog niet ingepland';
    return `Bestelling #${number} ontvangen, klaar op ${moment}`;
}

function textOf({ late }: CustomerOrder, { name, phone }: ShopDetails): string {
    return late === LatePayment.Over
        ? `Je betaling is binnen, maar je afhaalmoment was toen al voorbij. Bel ons op ${phone}, dan spreken we een nieuw moment af.`
        : `Bedankt voor je bestelling bij ${name}. We hebben deze ontvangen en gaan ermee aan de slag.`;
}

export const orderConfirmed = defineMessage({
    kind: MessageKind.OrderConfirmed,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Afhaalbevestiging',
    startsOn: true,
    values: OrderValues,
    subject: ({ order }, shop) => withShopName(subjectOf(order), shop),
    body: ({ order }, shop) => (
        <CustomerOrderMail
            order={order}
            shop={shop}
            showsContact
            text={textOf(order, shop)}
            title="Bedankt voor je bestelling"
        />
    ),
    isStillUseful: whileOrderIs(...IN_THE_KITCHEN),
});

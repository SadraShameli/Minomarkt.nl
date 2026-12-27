import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import {
    Action,
    DishLinks,
    Greeting,
    LastParagraph,
    OrderAgain,
    Paragraph,
    TextLink,
} from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { LinkAddress, onSite } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { whileOrderIs } from '@minomarkt/emails/lib/useful';
import { PersonValues } from '@minomarkt/emails/lib/values';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import * as z from 'zod';

const MOST_DISHES = 5;
const TEXT =
    'Bedankt dat je bij ons hebt besteld. We zijn benieuwd hoe het je heeft gesmaakt.';

export const reviewRequest = defineMessage({
    kind: MessageKind.ReviewRequest,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Beoordeling vragen',
    startsOn: true,
    values: PersonValues.extend({
        againAddress: LinkAddress,
        dishes: z
            .array(
                z.object({
                    address: LinkAddress,
                    name: z.string(),
                    photo: Photo.nullable(),
                }),
            )
            .max(MOST_DISHES),
        googleUrl: z.url().nullable(),
        number: z.string(),
        stopAddress: LinkAddress,
        stopAtOnceAddress: LinkAddress,
    }).refine(
        ({ dishes, googleUrl }) => dishes.length > 0 || googleUrl !== null,
        { path: ['dishes'], error: 'nothing_to_review' },
    ),
    subject: ({ number }, shop) =>
        withShopName(`Hoe smaakte je bestelling #${number}?`, shop),
    body: (values, shop) => (
        <Mail preview={TEXT} shop={shop} title="Bedankt voor je bestelling">
            <Greeting name={values.firstName} />
            <Paragraph>{TEXT}</Paragraph>
            {values.dishes.length > 0 && (
                <>
                    <Paragraph>Wil je laten weten wat je ervan vond?</Paragraph>
                    <DishLinks
                        shop={shop}
                        links={values.dishes.map(
                            ({ address, name, photo }) => ({
                                href: onSite(address, shop),
                                photo,
                                text: `${name} beoordelen`,
                            }),
                        )}
                    />
                </>
            )}
            {values.googleUrl && (
                <>
                    <Paragraph>
                        Wil je je ervaring ook op Google delen? Dat helpt
                        anderen ons te vinden.
                    </Paragraph>
                    <Action href={values.googleUrl}>
                        Schrijf een beoordeling op Google
                    </Action>
                </>
            )}
            <OrderAgain address={values.againAddress} shop={shop} />
            <LastParagraph>
                Je krijgt deze e-mail omdat je bij ons een bestelling hebt
                afgehaald. Wil je geen beoordelingsverzoeken?{' '}
                <TextLink href={onSite(values.stopAddress, shop)}>
                    Afmelden
                </TextLink>
            </LastParagraph>
        </Mail>
    ),
    headers: ({ stopAtOnceAddress }, shop) => ({
        'List-Unsubscribe': `<${onSite(stopAtOnceAddress, shop)}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    }),
    isStillUseful: whileOrderIs(OrderState.PickedUp),
});

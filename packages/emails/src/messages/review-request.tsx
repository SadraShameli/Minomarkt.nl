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
import {
    LinkAddress,
    onSite,
    pageOnSite,
} from '@minomarkt/emails/lib/addresses';
import { orderNumber } from '@minomarkt/emails/lib/order-number';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { textIn } from '@minomarkt/emails/lib/text-in';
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

export const reviewRequest = defineMessage({
    kind: MessageKind.ReviewRequest,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Beoordeling vragen',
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
    subject: ({ number }, shop, locale) =>
        withShopName(
            textIn(locale, 'review')('subject', {
                number: orderNumber(number, locale),
            }),
            shop,
        ),
    body: (values, shop, locale) => {
        const t = textIn(locale, 'review');
        const text = t('text');

        return (
            <Mail
                locale={locale}
                preview={text}
                shop={shop}
                title={textIn(locale, 'orders')('thanks')}
            >
                <Greeting locale={locale} name={values.firstName} />
                <Paragraph>{text}</Paragraph>
                {values.dishes.length > 0 && (
                    <>
                        <Paragraph>{t('question')}</Paragraph>
                        <DishLinks
                            links={values.dishes.map(
                                ({ address, name, photo }) => ({
                                    href: pageOnSite(address, shop, locale),
                                    photo,
                                    text: t('dish', { dish: name }),
                                }),
                            )}
                            locale={locale}
                            shop={shop}
                        />
                    </>
                )}
                {values.googleUrl && (
                    <>
                        <Paragraph>{t('google')}</Paragraph>
                        <Action href={values.googleUrl}>
                            {t('googleButton')}
                        </Action>
                    </>
                )}
                <OrderAgain
                    address={values.againAddress}
                    locale={locale}
                    shop={shop}
                />
                <LastParagraph>
                    {t.rich('stop', {
                        link: (words) => (
                            <TextLink
                                href={pageOnSite(
                                    values.stopAddress,
                                    shop,
                                    locale,
                                )}
                            >
                                {words}
                            </TextLink>
                        ),
                    })}
                </LastParagraph>
            </Mail>
        );
    },
    headers: ({ stopAtOnceAddress }, shop) => ({
        'List-Unsubscribe': `<${onSite(stopAtOnceAddress, shop)}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    }),
    isStillUseful: whileOrderIs(OrderState.PickedUp),
});

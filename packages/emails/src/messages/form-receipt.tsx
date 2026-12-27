import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Greeting, Paragraph } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { textIn } from '@minomarkt/emails/lib/text-in';
import { always } from '@minomarkt/emails/lib/useful';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import * as z from 'zod';

export const formReceipt = defineMessage({
    kind: MessageKind.FormReceipt,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Bevestiging aan de afzender',
    values: z.object({}),
    subject: (_values, _shop, locale) =>
        textIn(locale, 'requests')('received.subject'),
    body: (_, shop, locale) => {
        const t = textIn(locale, 'requests');
        return (
            <Mail
                locale={locale}
                preview={t('received.preview', { shop: shop.name })}
                shop={shop}
                title={t('received.subject')}
            >
                <Greeting locale={locale} name="" />
                <Paragraph>
                    {t('received.text', { shop: shop.name })}
                </Paragraph>
                <Paragraph>
                    {t('received.closing')}
                    <br />
                    {shop.name}
                </Paragraph>
            </Mail>
        );
    },
    isStillUseful: always,
});

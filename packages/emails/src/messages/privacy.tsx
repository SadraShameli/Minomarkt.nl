import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Paragraph } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { defineLinkMail } from '@minomarkt/emails/layout/link-mail';
import { pageOnSite } from '@minomarkt/emails/lib/addresses';
import { periodText } from '@minomarkt/emails/lib/period';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { textIn } from '@minomarkt/emails/lib/text-in';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues } from '@minomarkt/emails/lib/values';
import { PRIVACY_FILE_MINUTES } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import * as z from 'zod';

export const privacyConfirmCopy = defineLinkMail({
    kind: MessageKind.PrivacyConfirmCopy,
    label: 'Gegevens opvragen bevestigen',
    values: LinkValues,
    subject: (_, shop, locale) =>
        withShopName(textIn(locale, 'privacy')('confirm.subject'), shop),
    content: ({ address }, shop, locale) => {
        const t = textIn(locale, 'privacy');
        return {
            button: t('confirm.button'),
            href: pageOnSite(address, shop, locale),
            smallPrint: textIn(locale, 'frame')('notAsked'),
            text: t('confirm.copyText'),
            title: t('confirm.title'),
        };
    },
    isStillUseful: untilExpired,
});

export const privacyConfirmErase = defineLinkMail({
    kind: MessageKind.PrivacyConfirmErase,
    label: 'Gegevens wissen bevestigen',
    values: LinkValues,
    subject: (_, shop, locale) =>
        withShopName(textIn(locale, 'privacy')('confirm.subject'), shop),
    content: ({ address }, shop, locale) => {
        const t = textIn(locale, 'privacy');
        return {
            button: t('confirm.button'),
            children: <Paragraph>{t('confirm.eraseKept')}</Paragraph>,
            href: pageOnSite(address, shop, locale),
            smallPrint: textIn(locale, 'frame')('notAsked'),
            text: t('confirm.eraseText'),
            title: t('confirm.title'),
        };
    },
    isStillUseful: untilExpired,
});

export const privacyCopyReady = defineLinkMail({
    kind: MessageKind.PrivacyCopyReady,
    label: 'Gegevens klaar',
    values: LinkValues,
    subject: (_, shop, locale) =>
        withShopName(textIn(locale, 'privacy')('ready.title'), shop),
    content: ({ address }, shop, locale) => {
        const t = textIn(locale, 'privacy');
        return {
            button: t('ready.button'),
            href: pageOnSite(address, shop, locale),
            smallPrint: t('ready.notAsked'),
            text: t('ready.text', {
                period: periodText(PRIVACY_FILE_MINUTES, locale),
            }),
            title: t('ready.title'),
        };
    },
    isStillUseful: untilExpired,
});

export const privacyErased = defineMessage({
    kind: MessageKind.PrivacyErased,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Gegevens gewist',
    values: z.object({}),
    subject: (_, shop, locale) =>
        withShopName(textIn(locale, 'privacy')('erased.title'), shop),
    body: (_, shop, locale) => {
        const t = textIn(locale, 'privacy');
        return (
            <Mail
                locale={locale}
                preview={t('erased.text')}
                shop={shop}
                title={t('erased.title')}
            >
                <Paragraph>{t('erased.text')}</Paragraph>
                <Paragraph>{t('erased.kept')}</Paragraph>
            </Mail>
        );
    },
    isStillUseful: always,
});

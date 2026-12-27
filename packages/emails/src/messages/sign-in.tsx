import { TextLink } from '@minomarkt/emails/layout/blocks';
import { defineLinkMail } from '@minomarkt/emails/layout/link-mail';
import { pageOnSite, PRIVACY_PAGE } from '@minomarkt/emails/lib/addresses';
import { periodText } from '@minomarkt/emails/lib/period';
import { textIn } from '@minomarkt/emails/lib/text-in';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues } from '@minomarkt/emails/lib/values';
import { LINK_MINUTES } from '@minomarkt/shared/link-validity';
import type { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import * as z from 'zod';

function subjectOf(locale: Locale): string {
    return textIn(locale, 'signIn')('title');
}

function expiryIn(locale: Locale): string {
    return textIn(
        locale,
        'signIn',
    )('expiry', { period: periodText(LINK_MINUTES[LinkKind.SignIn], locale) });
}

export const signInLink = defineLinkMail({
    kind: MessageKind.SignInLink,
    label: 'Inloglink',
    values: LinkValues,
    subject: (_values, _shop, locale) => subjectOf(locale),
    content: ({ address }, shop, locale) => {
        const t = textIn(locale, 'signIn');
        return {
            button: t('button'),
            href: pageOnSite(address, shop, locale),
            smallPrint: expiryIn(locale),
            text: t('text', { shop: shop.name }),
            title: t('title'),
        };
    },
    isStillUseful: untilExpired,
});

export const signInLinkCheckout = defineLinkMail({
    kind: MessageKind.SignInLinkCheckout,
    label: 'Inloglink na afrekenen',
    values: LinkValues,
    subject: (_values, _shop, locale) => subjectOf(locale),
    content: ({ address }, shop, locale) => {
        const t = textIn(locale, 'signIn');
        return {
            button: t('button'),
            href: pageOnSite(address, shop, locale),
            smallPrint: expiryIn(locale),
            text: t('textAfterOrder'),
            title: t('title'),
        };
    },
    isStillUseful: untilExpired,
});

export const signInLinkNew = defineLinkMail({
    kind: MessageKind.SignInLinkNew,
    label: 'Maak je account aan',
    values: LinkValues,
    subject: (_values, _shop, locale) =>
        textIn(locale, 'signIn')('newTitle'),
    content: ({ address }, shop, locale) => {
        const t = textIn(locale, 'signIn');
        return {
            button: t('newButton'),
            href: pageOnSite(address, shop, locale),
            smallPrint: t.rich('newSmallPrint', {
                expiry: expiryIn(locale),
                link: (words) => (
                    <TextLink href={pageOnSite(PRIVACY_PAGE, shop, locale)}>
                        {words}
                    </TextLink>
                ),
                notAsked: textIn(locale, 'frame')('notAsked'),
            }),
            text: t('newText'),
            title: t('newTitle'),
        };
    },
    isStillUseful: untilExpired,
});

export const signInLinkStaff = defineLinkMail({
    kind: MessageKind.SignInLinkStaff,
    label: 'Inloggen op je account',
    values: z.object({}),
    subject: () => 'Inloggen op je account',
    content: (_, shop) => ({
        button: 'Naar inloggen',
        href: shop.dashboardUrl,
        text: 'Je vroeg een inloglink aan. Voor een medewerkersaccount werkt die link niet. Log in met je wachtwoord.',
        title: 'Inloggen op je account',
    }),
    isStillUseful: always,
});

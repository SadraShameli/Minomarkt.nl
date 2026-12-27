import { TextLink } from '@minomarkt/emails/layout/blocks';
import { defineLinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onSite, PRIVACY_PAGE } from '@minomarkt/emails/lib/addresses';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues } from '@minomarkt/emails/lib/values';
import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import * as z from 'zod';

const EXPIRY = `Deze link verloopt over ${validityText(LINK_MINUTES[LinkKind.SignIn])} en werkt eenmalig.`;

export const signInLink = defineLinkMail({
    kind: MessageKind.SignInLink,
    label: 'Inloglink',
    values: LinkValues,
    subject: () => 'Je inloglink',
    content: ({ address }, shop) => ({
        button: 'Inloggen',
        href: onSite(address, shop),
        smallPrint: EXPIRY,
        text: `Klik op de knop hieronder om in te loggen op je account bij ${shop.name}.`,
        title: 'Je inloglink',
    }),
    isStillUseful: untilExpired,
});

export const signInLinkCheckout = defineLinkMail({
    kind: MessageKind.SignInLinkCheckout,
    label: 'Inloglink na afrekenen',
    values: LinkValues,
    subject: () => 'Je inloglink',
    content: ({ address }, shop) => ({
        button: 'Inloggen',
        href: onSite(address, shop),
        smallPrint: EXPIRY,
        text: 'Welkom! We hebben een account voor je aangemaakt. Klik op de knop hieronder om in te loggen.',
        title: 'Je inloglink',
    }),
    isStillUseful: untilExpired,
});

export const signInLinkNew = defineLinkMail({
    kind: MessageKind.SignInLinkNew,
    label: 'Maak je account aan',
    values: LinkValues,
    subject: () => 'Maak je account aan',
    content: ({ address }, shop) => ({
        button: 'Account aanmaken',
        href: onSite(address, shop),
        smallPrint: (
            <>
                {EXPIRY} Door een account aan te maken ga je akkoord met ons{' '}
                <TextLink href={onSite(PRIVACY_PAGE, shop)}>
                    privacybeleid
                </TextLink>
                . {NOT_ASKED}
            </>
        ),
        text: 'Welkom! Klik op de knop hieronder om je account aan te maken. Je bent dan meteen ingelogd.',
        title: 'Maak je account aan',
    }),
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

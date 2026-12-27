import * as z from 'zod';

import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { TextLink } from '@minomarkt/emails/layout/blocks';
import { LinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onSite, PRIVACY_PAGE } from '@minomarkt/emails/lib/addresses';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues } from '@minomarkt/emails/lib/values';

const EXPIRY = `Deze link verloopt over ${validityText(LINK_MINUTES[LinkKind.SignIn])} en werkt eenmalig.`;

export const signInLink = defineMessage({
    kind: MessageKind.SignInLink,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Inloglink',
    startsOn: true,
    values: LinkValues,
    subject: () => 'Je inloglink',
    body: ({ address }, shop) => (
        <LinkMail
            button="Inloggen"
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={EXPIRY}
            text={`Klik op de knop hieronder om in te loggen op je account bij ${shop.name}.`}
            title="Je inloglink"
        />
    ),
    isStillUseful: untilExpired,
});

export const signInLinkCheckout = defineMessage({
    kind: MessageKind.SignInLinkCheckout,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Inloglink na afrekenen',
    startsOn: true,
    values: LinkValues,
    subject: () => 'Je inloglink',
    body: ({ address }, shop) => (
        <LinkMail
            button="Inloggen"
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={EXPIRY}
            text="Welkom! We hebben een account voor je aangemaakt. Klik op de knop hieronder om in te loggen."
            title="Je inloglink"
        />
    ),
    isStillUseful: untilExpired,
});

export const signInLinkNew = defineMessage({
    kind: MessageKind.SignInLinkNew,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Maak je account aan',
    startsOn: true,
    values: LinkValues,
    subject: () => 'Maak je account aan',
    body: ({ address }, shop) => (
        <LinkMail
            button="Account aanmaken"
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={
                <>
                    {EXPIRY} Door een account aan te maken ga je akkoord met
                    ons{' '}
                    <TextLink href={onSite(PRIVACY_PAGE, shop)}>
                        privacybeleid
                    </TextLink>
                    . {NOT_ASKED}
                </>
            }
            text="Welkom! Klik op de knop hieronder om je account aan te maken. Je bent dan meteen ingelogd."
            title="Maak je account aan"
        />
    ),
    isStillUseful: untilExpired,
});

export const signInLinkStaff = defineMessage({
    kind: MessageKind.SignInLinkStaff,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Inloggen op je account',
    startsOn: true,
    values: z.object({}),
    subject: () => 'Inloggen op je account',
    body: (_, shop) => (
        <LinkMail
            button="Naar inloggen"
            href={shop.dashboardUrl}
            shop={shop}
            text="Je vroeg een inloglink aan. Voor een medewerkersaccount werkt die link niet. Log in met je wachtwoord."
            title="Inloggen op je account"
        />
    ),
    isStillUseful: always,
});

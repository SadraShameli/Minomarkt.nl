import * as z from 'zod';

import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { defineMessage, MessageGroup } from '../../define.ts';
import { TextLink } from '../../layout/blocks.tsx';
import { LinkMail, NOT_ASKED } from '../../layout/link-mail.tsx';
import { onSite, PRIVACY_PAGE } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { always, untilExpired } from '../../lib/useful.ts';
import { LinkValues } from '../../lib/values.ts';

const EXPIRY = `Deze link verloopt over ${validityText(LINK_MINUTES[LinkKind.SignIn])} en werkt eenmalig.`;

export const signInLink = defineMessage({
    kind: MessageKind.SignInLink,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Inloglink',
    startsOn: true,
    values: LinkValues,
    subject: (_, shop) => withShopName('Je inloglink', shop),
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
    subject: (_, shop) => withShopName('Je inloglink', shop),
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
    subject: (_, shop) => withShopName('Maak je account aan', shop),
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
    subject: (_, shop) => withShopName('Inloggen op je account', shop),
    body: (_, shop) => (
        <LinkMail
            button="Naar inloggen"
            href={shop.dashboardUrl}
            shop={shop}
            text="Je vroeg een inloglink aan. Voor een medewerkersaccount werkt die link niet."
            title="Inloggen op je account"
        />
    ),
    isStillUseful: always,
});

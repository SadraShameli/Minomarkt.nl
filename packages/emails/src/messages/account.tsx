import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Greeting, Paragraph, TextLink } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { defineLinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { ACCOUNT_PAGE, onSite } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import {
    LinkValues,
    PersonalLinkValues,
    PersonValues,
} from '@minomarkt/emails/lib/values';
import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import * as z from 'zod';

export const accountCreated = defineMessage({
    kind: MessageKind.AccountCreated,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw account, eigen wachtwoord',
    values: PersonValues,
    subject: (_, shop) => `Je account bij ${shop.name} is aangemaakt!`,
    body: ({ firstName }, shop) => (
        <Mail
            preview={`Bedankt voor het aanmaken van een account op ${shop.name}.`}
            shop={shop}
            title={`Welkom bij ${shop.name}`}
        >
            <Greeting name={firstName} />
            <Paragraph>
                {`Bedankt voor het aanmaken van een account op ${shop.name}.`}
            </Paragraph>
            <Paragraph>
                <TextLink href={onSite(ACCOUNT_PAGE, shop)}>
                    Mijn account bekijken
                </TextLink>
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});

export const accountCreatedSetPassword = defineLinkMail({
    kind: MessageKind.AccountCreatedSetPassword,
    label: 'Nieuw account, wachtwoord instellen',
    values: PersonalLinkValues,
    subject: (_, shop) => `Je account bij ${shop.name} is aangemaakt!`,
    content: ({ address, firstName }, shop) => ({
        button: 'Stel je wachtwoord in',
        closing: (
            <Paragraph>
                <TextLink href={onSite(ACCOUNT_PAGE, shop)}>
                    Mijn account bekijken
                </TextLink>
            </Paragraph>
        ),
        firstName,
        href: onSite(address, shop),
        smallPrint: `Deze link werkt ${validityText(LINK_MINUTES[LinkKind.SetPassword])} en eenmalig.`,
        text: `Bedankt voor het aanmaken van een account op ${shop.name}.`,
        title: `Welkom bij ${shop.name}`,
    }),
    isStillUseful: untilExpired,
});

export const emailConfirm = defineLinkMail({
    kind: MessageKind.EmailConfirm,
    label: 'E-mailadres bevestigen',
    values: PersonalLinkValues.extend({
        email: z.email().max(LONGEST_EMAIL),
    }),
    subject: (_, shop) => `Bevestig je e-mailadres voor ${shop.name}`,
    content: ({ address, email, firstName }, shop) => ({
        button: 'E-mailadres bevestigen',
        closing: (
            <Paragraph>{NOT_ASKED} Je kunt deze e-mail negeren.</Paragraph>
        ),
        firstName,
        href: onSite(address, shop),
        text: `Zodra je bevestigt dat ${email} jouw e-mailadres is, koppelen we eerdere bestellingen aan je account.`,
        title: 'Bevestig je e-mailadres',
    }),
    isStillUseful: untilExpired,
});

export const emailChangeConfirm = defineLinkMail({
    kind: MessageKind.EmailChangeConfirm,
    label: 'Nieuw e-mailadres bevestigen',
    values: LinkValues,
    subject: () => 'Bevestig je nieuwe e-mailadres',
    content: ({ address }, shop) => ({
        button: 'E-mailadres bevestigen',
        href: onSite(address, shop),
        smallPrint: `Deze link verloopt over ${validityText(LINK_MINUTES[LinkKind.EmailChange])} en werkt eenmalig. ${NOT_ASKED}`,
        text: `Klik op de knop hieronder om dit e-mailadres te gebruiken voor je account bij ${shop.name}. Tot die tijd blijft je oude adres gelden.`,
        title: 'Bevestig je nieuwe e-mailadres',
    }),
    isStillUseful: untilExpired,
});

export const emailChangeNotice = defineLinkMail({
    kind: MessageKind.EmailChangeNotice,
    label: 'E-mailadres wijzigen: melding aan het oude adres',
    values: LinkValues.extend({
        newEmail: z.email().max(LONGEST_EMAIL),
    }),
    subject: () => 'Je e-mailadres wordt gewijzigd',
    content: ({ address, newEmail }, shop) => ({
        button: 'Dit was ik niet',
        href: onSite(address, shop),
        smallPrint: `Met deze knop zet je je oude e-mailadres terug, ook als het al is gewijzigd. De knop werkt ${validityText(LINK_MINUTES[LinkKind.EmailUndo])} en eenmalig.`,
        text: `Er is gevraagd om het e-mailadres van je account bij ${shop.name} te wijzigen in ${newEmail}. Was jij dit? Dan hoef je niets te doen.`,
        title: 'Je e-mailadres wordt gewijzigd',
    }),
    isStillUseful: untilExpired,
});

export const emailChanged = defineMessage({
    kind: MessageKind.EmailChanged,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'E-mailadres gewijzigd',
    values: PersonValues,
    subject: (_, shop) => withShopName('Je e-mailadres is gewijzigd', shop),
    body: ({ firstName }, shop) => (
        <Mail
            preview="Het e-mailadres van je account is gewijzigd."
            shop={shop}
            title="Je e-mailadres is gewijzigd"
        >
            <Greeting name={firstName} />
            <Paragraph>Het e-mailadres van je account is gewijzigd.</Paragraph>
            <Paragraph>
                Was jij dit niet? Neem dan contact met ons op via {shop.phone}{' '}
                of{' '}
                <TextLink href={`mailto:${shop.email}`}>{shop.email}</TextLink>.
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});

export const passwordReset = defineLinkMail({
    kind: MessageKind.PasswordReset,
    label: 'Nieuw wachtwoord',
    values: PersonalLinkValues,
    subject: (_, shop) => `Reset je wachtwoord voor ${shop.name}`,
    content: ({ address, firstName }, shop) => ({
        button: 'Wachtwoord opnieuw instellen',
        firstName,
        href: onSite(address, shop),
        smallPrint: `Deze link werkt ${validityText(LINK_MINUTES[LinkKind.SetPassword])} en eenmalig. ${NOT_ASKED}`,
        text: `Er is een aanvraag gedaan voor een nieuw wachtwoord voor je account op ${shop.name}.`,
        title: 'Reset je wachtwoord',
    }),
    isStillUseful: untilExpired,
});

export const passwordChanged = defineMessage({
    kind: MessageKind.PasswordChanged,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Wachtwoord gewijzigd',
    values: PersonValues,
    subject: (_, shop) => withShopName('Je wachtwoord is gewijzigd', shop),
    body: ({ firstName }, shop) => (
        <Mail
            preview={`Het wachtwoord van je account bij ${shop.name} is gewijzigd.`}
            shop={shop}
            title="Je wachtwoord is gewijzigd"
        >
            <Greeting name={firstName} />
            <Paragraph>
                {`Het wachtwoord van je account bij ${shop.name} is gewijzigd.`}
            </Paragraph>
            <Paragraph>
                Was jij dit niet? Neem dan meteen contact met ons op.
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});

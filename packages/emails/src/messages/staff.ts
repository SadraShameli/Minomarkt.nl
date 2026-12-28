import { defineLinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onDashboard } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues, PersonalLinkValues } from '@minomarkt/emails/lib/values';
import {
    LINK_MINUTES,
    STAFF_PASSWORD_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

export const staffInvite = defineLinkMail({
    kind: MessageKind.StaffInvite,
    label: 'Uitnodiging voor het dashboard',
    values: PersonalLinkValues,
    subject: (_, shop) => withShopName('Uitnodiging voor het dashboard', shop),
    content: ({ address, firstName }, shop) => ({
        button: 'Account maken',
        firstName,
        href: onDashboard(address, shop),
        smallPrint: `Deze link werkt ${validityText(LINK_MINUTES[LinkKind.StaffInvite])}. Na je wachtwoord stel je nog een tweede stap in, bijvoorbeeld met een app op je telefoon.`,
        text: `Je bent uitgenodigd voor het dashboard van ${shop.name}.`,
        title: 'Welkom bij het team',
    }),
    isStillUseful: untilExpired,
});

export const staffPasswordReset = defineLinkMail({
    kind: MessageKind.StaffPasswordReset,
    label: 'Nieuw wachtwoord voor een medewerker',
    values: PersonalLinkValues,
    subject: (_, shop) => `Reset je wachtwoord voor ${shop.name}`,
    content: ({ address, firstName }, shop) => ({
        button: 'Wachtwoord opnieuw instellen',
        firstName,
        href: onDashboard(address, shop),
        smallPrint: `Deze link werkt ${validityText(STAFF_PASSWORD_MINUTES)} en eenmalig. ${NOT_ASKED}`,
        text: `Er is een aanvraag gedaan voor een nieuw wachtwoord voor je medewerkersaccount bij ${shop.name}.`,
        title: 'Reset je wachtwoord',
    }),
    isStillUseful: untilExpired,
});

export const staffEmailConfirm = defineLinkMail({
    kind: MessageKind.StaffEmailConfirm,
    label: 'E-mailadres van een medewerker bevestigen',
    values: LinkValues,
    subject: (_, shop) => withShopName('Bevestig je e-mailadres', shop),
    content: ({ address }, shop) => ({
        button: 'E-mailadres bevestigen',
        href: onDashboard(address, shop),
        smallPrint: NOT_ASKED,
        text: 'Bevestig dit e-mailadres voor je medewerkersaccount.',
        title: 'Bevestig je e-mailadres',
    }),
    isStillUseful: untilExpired,
});

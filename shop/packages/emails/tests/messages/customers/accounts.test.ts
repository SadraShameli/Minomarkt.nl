import { MESSAGES } from '@minomarkt/emails/registry';
import { sampleValues, writtenMail } from '@minomarkt/emails/tests/written';
import {
    LINK_MINUTES,
    STAFF_INVITE_MINUTES,
    STAFF_PASSWORD_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

const LINK = 'https://example.test/account/link/open?code=voorbeeld';

describe('mails about an account', () => {
    it.each([
        [MessageKind.SignInLink, LINK_MINUTES[LinkKind.SignIn]],
        [MessageKind.SignInLinkNew, LINK_MINUTES[LinkKind.SignIn]],
        [MessageKind.SignInLinkCheckout, LINK_MINUTES[LinkKind.SignIn]],
        [MessageKind.PasswordReset, LINK_MINUTES[LinkKind.SetPassword]],
        [
            MessageKind.AccountCreatedSetPassword,
            LINK_MINUTES[LinkKind.SetPassword],
        ],
        [MessageKind.EmailChangeConfirm, LINK_MINUTES[LinkKind.EmailChange]],
        [MessageKind.EmailChangeNotice, LINK_MINUTES[LinkKind.EmailUndo]],
    ])('%s says how long its link lives', async (kind, minutes) => {
        const { text } = await writtenMail(kind);
        expect(text).toContain(validityText(minutes));
        expect(text).toContain(LINK);
    });

    it.each([
        [MessageKind.StaffInvite, STAFF_INVITE_MINUTES],
        [MessageKind.StaffPasswordReset, STAFF_PASSWORD_MINUTES],
    ])('%s says how long its link lives', async (kind, minutes) => {
        const { text } = await writtenMail(kind);
        expect(text).toContain(validityText(minutes));
        expect(text).toContain('https://dashboard.example.test/');
    });

    it.each([
        [MessageKind.SignInLink, 'Je inloglink'],
        [MessageKind.SignInLinkNew, 'Maak je account aan'],
        [MessageKind.SignInLinkStaff, 'Inloggen op je account'],
        [MessageKind.EmailChangeConfirm, 'Bevestig je nieuwe e-mailadres'],
        [MessageKind.EmailChangeNotice, 'Je e-mailadres wordt gewijzigd'],
        [
            MessageKind.PasswordChanged,
            '[Voorbeeldwinkel] Je wachtwoord is gewijzigd',
        ],
    ])('%s has the subject of today', async (kind, subject) => {
        expect((await writtenMail(kind)).subject).toBe(subject);
    });

    it('asks a new customer to agree with the privacy page', async () => {
        const { text } = await writtenMail(MessageKind.SignInLinkNew);
        expect(text).toContain('https://example.test/privacybeleid/');
    });

    it('sends staff to their own sign-in', async () => {
        const { text } = await writtenMail(MessageKind.SignInLinkStaff);
        expect(text).toContain(
            'Voor een medewerkersaccount werkt die link niet',
        );
        expect(text).toContain('https://dashboard.example.test');
    });

    it('names the new address to the old one', async () => {
        const { text } = await writtenMail(MessageKind.EmailChangeNotice);
        expect(text).toContain('nieuw@example.test');
    });

    it('refuses a link to another site', () => {
        const { values } = MESSAGES.find(MessageKind.SignInLink);
        const link = sampleValues(MessageKind.SignInLink);
        for (const address of [
            'https://other.example.test/',
            '//other.example.test/',
            String.raw`/\other.example.test/`,
        ]) {
            const wrong = { ...(link as object), address };
            expect(values.safeParse(wrong).success).toBe(false);
        }
    });
});

import type { MailOrSmsKind } from '@minomarkt/emails/define';
import { MESSAGES } from '@minomarkt/emails/registry';
import { renderMail } from '@minomarkt/emails/render';
import { shop } from '@minomarkt/emails/tests/shop';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

const expiresAt = '2030-01-09T12:00:00.000Z';
const person = { expiresAt, firstName: 'Verzonnen' };

function writeMail(kind: MailOrSmsKind, values: object) {
    const message = MESSAGES.find(kind);
    if (message.channel !== MessageChannel.Email) {
        throw new Error(`${kind} is no mail`);
    }
    return renderMail(message, values, shop);
}

describe('mails for staff who sign in, and the mailbox of the shop', () => {
    it.each([
        [
            MessageKind.StaffInvite,
            { ...person, address: '/invite?token=voorbeeld' },
            'https://dashboard.example.test/invite?token=voorbeeld',
        ],
        [
            MessageKind.StaffPasswordReset,
            { ...person, address: '/reset-password?token=voorbeeld' },
            'https://dashboard.example.test/reset-password?token=voorbeeld',
        ],
        [
            MessageKind.StaffEmailConfirm,
            { address: '/verify?code=voorbeeld', expiresAt },
            'https://dashboard.example.test/verify?code=voorbeeld',
        ],
        [
            MessageKind.ShopMailboxConfirm,
            { address: '/winkelmail/?code=voorbeeld', expiresAt },
            'https://example.test/winkelmail/?code=voorbeeld',
        ],
    ])('%s has its link in the text too', async (kind, values, link) => {
        const { html, text } = await writeMail(kind, values);
        expect(html).toContain(link);
        expect(text).toContain(link);
    });

    it('tells the old mailbox which address counts now', async () => {
        const { text } = await writeMail(MessageKind.ShopMailboxChanged, {
            newEmail: 'nieuw@example.test',
        });
        expect(text).toContain('nieuw@example.test');
    });

    it('tells the shop who signs in with another address', async () => {
        const { text } = await writeMail(MessageKind.ShopStaffEmailChanged, {
            name: 'Verzonnen Kok',
            newEmail: 'nieuw@example.test',
            oldEmail: 'oud@example.test',
            staffId: 'staff_voorbeeld',
        });
        expect(text).toContain('Verzonnen Kok logt vanaf nu in');
        expect(text).toContain('nieuw@example.test');
        expect(text).toContain('oud@example.test');
    });

    it.each([MessageKind.StaffInvite, MessageKind.ShopMailboxConfirm])(
        '%s is not sent after its link ended',
        (kind) => {
            const values = { ...person, address: '/pagina?code=voorbeeld' };
            const at = (now: string) =>
                MESSAGES.find(kind).isStillUseful(values, {
                    now: new Date(now),
                    order: null,
                });
            expect(at('2030-01-09T11:59:00Z')).toBe(true);
            expect(at('2030-01-09T12:00:00Z')).toBe(false);
        },
    );
});

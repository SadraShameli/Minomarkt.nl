import { readFileSync } from 'node:fs';

import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { describe, expect, it } from 'vitest';

import type { MailOrSmsKind } from '../../src/define.ts';
import { ENDED_MESSAGES } from '../../src/messages/ended.ts';
import { MESSAGES } from '../../src/registry.ts';

const INVENTORY = new URL(
    '../../../../../specs/001-nextjs-shop/inventory.md',
    import.meta.url,
);

const KIND_OF: Readonly<Record<string, MailOrSmsKind>> = {
    'Afhaalbevestiging': MessageKind.OrderConfirmed,
    'Afhaalbevestiging, contant betalen': MessageKind.OrderConfirmed,
    'Afhaalbevestiging met korting': MessageKind.OrderConfirmed,
    'Afhaalherinnering': MessageKind.OrderReminder,
    'Klaar om op te halen': MessageKind.OrderReady,
    'Geannuleerd': MessageKind.OrderCancelled,
    'Geannuleerd, niet betaald': MessageKind.OrderUnpaid,
    'Beoordeling vragen': MessageKind.ReviewRequest,
    'Bestelling ontvangen': MessageKind.OrderReceivedShort,
    'Bestelling afgerond': MessageKind.OrderFinished,
    'Geannuleerd, standaard': MessageKind.OrderCancelledShort,
    'In de wacht': MessageKind.OrderOnHold,
    'Betaling mislukt': MessageKind.PaymentFailed,
    'Betaallink': MessageKind.PaymentLink,
    'Bestelgegevens, betaald': MessageKind.OrderDetails,
    'Terugbetaald': MessageKind.OrderRefunded,
    'Gedeeltelijk terugbetaald': MessageKind.OrderPartRefunded,
    'Notitie bij bestelling': MessageKind.OrderNote,
    'Kassabon': MessageKind.Receipt,
    'Kassabon, terugbetaald': MessageKind.ReceiptRefunded,
    'Kassabon, gedeeltelijk terugbetaald': MessageKind.ReceiptPartRefunded,
    'Wachtwoord gewijzigd': MessageKind.PasswordChanged,
    'E-mailadres gewijzigd': MessageKind.EmailChanged,
    'Nieuw account, wachtwoord instellen':
        MessageKind.AccountCreatedSetPassword,
    'Nieuw account, eigen wachtwoord': MessageKind.AccountCreated,
    'Nieuw wachtwoord': MessageKind.PasswordReset,
    'E-mailadres bevestigen': MessageKind.EmailConfirm,
    'Inloglink': MessageKind.SignInLink,
    'Inloglink na afrekenen': MessageKind.SignInLinkCheckout,
    'Maak je account aan': MessageKind.SignInLinkNew,
    'Inloggen op je account': MessageKind.SignInLinkStaff,
    'Nieuw e-mailadres bevestigen': MessageKind.EmailChangeConfirm,
    'E-mailadres wijzigen: melding aan het oude adres':
        MessageKind.EmailChangeNotice,
    'Nieuwsbrief: aanmelding bevestigen': MessageKind.NewsletterConfirm,
    'WordPress: inloggegevens': MessageKind.StaffInvite,
    'WordPress: nieuw wachtwoord': MessageKind.StaffPasswordReset,
    'WordPress: nieuw e-mailadres bevestigen': MessageKind.StaffEmailConfirm,
    'nieuwe bestelling': MessageKind.ShopOrderNew,
    'bestelling geannuleerd': MessageKind.ShopOrderCancelled,
    'bestelling mislukt': MessageKind.ShopOrderFailed,
    'nieuw beheeradres bevestigen': MessageKind.ShopMailboxConfirm,
    'beheeradres gewijzigd': MessageKind.ShopMailboxChanged,
    'nieuw account': MessageKind.ShopAccountNew,
    'terugbetaling mislukt': MessageKind.ShopRefundFailed,
    'nieuwsbrief-afmelding verwerken': MessageKind.ShopOptOutFailed,
    'lage voorraad': MessageKind.ShopStockLow,
    'uitverkocht': MessageKind.ShopStockOut,
    'nabestelling': MessageKind.ShopStockBelow,
    'betaalmethode ingeschakeld': MessageKind.ShopPaymentWayOn,
    'Mino Punten-boeking mislukt': MessageKind.ShopPointsFailed,
    'Mino Punten-saldo onvoldoende': MessageKind.ShopPointsShort,
    'negatief Mino Punten-saldo': MessageKind.ShopPointsNegative,
    'Mino Punten-boeking overgeslagen': MessageKind.ShopPointsSkipped,
    'E-mailadres handmatig terugzetten': MessageKind.ShopEmailByHand,
    'WordPress: gegevens opvragen bevestigen':
        MessageKind.PrivacyConfirmCopy,
    'WordPress: gegevens wissen bevestigen': MessageKind.PrivacyConfirmErase,
    'WordPress: gegevens klaar': MessageKind.PrivacyCopyReady,
    'WordPress: gegevens gewist': MessageKind.PrivacyErased,
    'Beheer: gegevensverzoek bevestigd': MessageKind.ShopPrivacyRequest,
    'Beheer: WordPress nieuw account': MessageKind.ShopAccountNew,
    'Beheer: wachtwoord gewijzigd': MessageKind.ShopPasswordChanged,
    'Beheer: nieuwe beoordeling': MessageKind.ShopReviewNew,
    'Beheer: beoordeling goedkeuren': MessageKind.ShopReviewNew,
    'Beheer: technisch probleem': MessageKind.ShopTechnical,
    'Annulering aangevraagd': MessageKind.WithdrawalReceived,
    'Beheer: annulering aangevraagd': MessageKind.ShopWithdrawal,
    'Voorraadmelding bevestigen': MessageKind.StockAlertConfirm,
    'Voorraadmelding bevestigd': MessageKind.StockAlertConfirmed,
    'Weer op voorraad': MessageKind.StockAlertBack,
    'Beoordeling vragen, van WooCommerce': MessageKind.ReviewRequest,
};

const FORM_KINDS = [
    MessageKind.FormReceipt,
    MessageKind.ShopFormNew,
    MessageKind.ShopFormDoubtful,
    MessageKind.ShopFormNewsletter,
] as const;

function readNames(): string[] {
    const chapter =
        readFileSync(INVENTORY, 'utf8')
            .split('\n## ')
            .find((part) => part.startsWith('Every email')) ?? '';
    return [...chapter.matchAll(/^- \*\*.+?\((\d+)\):\*\* (.+)$/gm)].flatMap(
        ([, count, list = '']) => {
            const names = list
                .split('; ')
                .map((name) => name.replace(/ \(.+\)$/, '').trim());
            expect(names).toHaveLength(Number(count));
            return names;
        },
    );
}

const ended = ENDED_MESSAGES.map(({ name }) => name);

describe('every mail of the old shop', () => {
    it('is a kind or has ended, and never both', () => {
        const names = readNames();
        expect(names).toHaveLength(82);
        expect(
            [...Object.keys(KIND_OF), ...ended].toSorted(),
        ).toEqual(names.toSorted());
    });

    it.each(Object.entries(KIND_OF))('%s is made', (_name, kind) => {
        expect(MESSAGES.find(kind).kind).toBe(kind);
    });

    it.each(FORM_KINDS)('of a form is made: %s', (kind) => {
        expect(MESSAGES.find(kind).kind).toBe(kind);
    });

    it.each(ENDED_MESSAGES)('$name says what comes instead', (message) => {
        expect(message.instead.length).toBeGreaterThan(20);
    });
});

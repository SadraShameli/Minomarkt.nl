import type { payments as source } from '@minomarkt/emails/texts/nl/payments';
import type { Translated } from '@minomarkt/shared/translated';

export const payments: Translated<typeof source> = {
    amount: 'Kwota',
    failed: {
        subject: 'Płatność za zamówienie w {shop} się nie powiodła',
        text: 'Niestety płatność za Twoje zamówienie się nie powiodła. Spróbuj ponownie przyciskiem poniżej.',
        title: 'Przykro nam, płatność się nie powiodła',
    },
    link: {
        changed:
            'Twoje zamówienie zostało zmienione. Dopłać różnicę przez link poniżej albo przy odbiorze:',
        text: 'Przygotowaliśmy dla Ciebie zamówienie. Zapłać przez link poniżej, kiedy Ci wygodnie:',
    },
    onHold: 'Mamy Twoje zamówienie. Zajmiemy się nim, gdy tylko płatność zostanie potwierdzona.',
    partRefunded: {
        changed:
            'Twoje zamówienie zostało zmienione. Zwracamy Ci różnicę: {amount}.',
        subject: 'Zwrot części kwoty za zamówienie {number} w {shop}',
        text: 'Zwróciliśmy Ci część kwoty za zamówienie. Szczegóły znajdziesz poniżej.',
        title: 'Częściowy zwrot: zamówienie {number}',
    },
    pay: 'Zapłać za zamówienie',
    refunded: {
        subject: 'Zwrot za zamówienie {number} w {shop}',
        text: 'Zwróciliśmy Ci pieniądze za zamówienie. Szczegóły znajdziesz poniżej.',
        title: 'Zwrot za zamówienie {number}',
    },
    returned: {
        subject: 'Zwracamy Ci {amount}',
        text: 'Dostaliśmy od Ciebie o jedną płatność za dużo. Na Twoje konto wraca {amount}.',
        title: 'Zwracamy Ci pieniądze',
    },
    unpaid: {
        stillFree:
            'Twój termin odbioru jest jeszcze wolny? <link>Zapłać za to zamówienie</link>',
        subject: 'Płatność się nie powiodła, zamówienie {number} anulowane',
        text: 'Płatność się nie powiodła, dlatego anulowaliśmy zamówienie {number}. Nic nie zostało pobrane.',
        title: 'Płatność się nie powiodła',
    },
};

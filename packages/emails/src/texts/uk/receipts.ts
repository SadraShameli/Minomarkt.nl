import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'Дата видачі',
    difference: {
        subject:
            'Чек на різницю, яку ми повертаємо за замовлення в {shop}, № {number}',
        text: 'Ваше замовлення в {shop} змінено. Це чек на різницю, яку ми вам повертаємо.',
    },
    number: 'Номер чека',
    open: 'Переглянути чек',
    partRefunded: {
        subject: 'Часткове повернення за замовлення в {shop}, № {number}',
        text: 'Ми повернули вам частину коштів за замовлення в {shop}.',
    },
    receipt: {
        subject: 'Чек за замовлення {number}',
        text: 'Ось що ви в нас придбали:',
        title: 'Ваш чек',
    },
    refunded: {
        subject: 'Повернення коштів за замовлення в {shop}, № {number}',
        text: 'Ми повернули вам кошти за замовлення в {shop}.',
    },
    refundedTotal: 'Повернено з ПДВ',
    total: 'Разом із ПДВ',
    vat: 'ПДВ {rate}',
    vatNumber: 'Номер ПДВ',
    vatOnDeposit: 'ПДВ {rate} на заставу за тару',
};

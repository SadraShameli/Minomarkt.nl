import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { SMS_FAULT_TEXTS } from '../lib/names.ts';
import { defineAlert, toOrder } from './alert.ts';
import { bold } from './markup.ts';
import { Sign } from './texts.ts';

export const smsFailed = defineAlert(AlertKind.SmsFailed, {
    isPersonal: true,
    label: 'Sms niet verstuurd',
    tell: ({ fault, message, number, phone }) => ({
        links: [toOrder(number)],
        paragraphs: [
            `De sms ‘${message}’ kwam niet aan. ${SMS_FAULT_TEXTS[fault]}`,
            phone === ''
                ? 'Er staat geen telefoonnummer bij de bestelling. Zoek de klant op in het dashboard.'
                : [`${Sign.Phone} `, bold(phone)],
        ],
        title: `Bel de klant van bestelling #${number}`,
    }),
});

import '../calm-colours.css';

import { access, signInTexts } from './access.ts';
import { catalogue, dishPageTexts, offerTexts } from './catalogue.ts';
import { content } from './content.ts';
import { couponPageTexts, coupons } from './coupons.ts';
import { customers } from './customers.ts';
import { google } from './google.ts';
import { medusaTexts } from './medusa.ts';
import { messages } from './messages.ts';
import { orders } from './orders.ts';
import { printing } from './printing.ts';
import { reports } from './reports.ts';
import { requests } from './requests.ts';
import { settings } from './settings.ts';
import { telegram } from './telegram.ts';

const LANGUAGE_CHOICE = 'lng';

const parts = {
    access,
    catalogue,
    content,
    coupons,
    customers,
    google,
    messages,
    orders,
    printing,
    reports,
    requests,
    settings,
    telegram,
};

if (!localStorage.getItem(LANGUAGE_CHOICE)) {
    localStorage.setItem(LANGUAGE_CHOICE, 'nl');
}

export default {
    en: parts,
    nl: {
        ...parts,
        translation: {
            ...medusaTexts,
            ...signInTexts,
            ...offerTexts,
            ...couponPageTexts,
            products: { ...medusaTexts.products, ...dishPageTexts.products },
        },
    },
};

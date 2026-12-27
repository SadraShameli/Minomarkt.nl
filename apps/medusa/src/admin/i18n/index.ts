import '~/admin/calm-colours.css';

import { access, signInTexts } from './access';
import { catalogue, dishPageTexts, offerTexts } from './catalogue';
import { couponPageTexts, coupons } from './coupons';
import { customers } from './customers';
import { google } from './google';
import { medusaTexts } from './medusa';
import { messages } from './messages';
import { orders } from './orders';
import { printing } from './printing';
import { reports } from './reports';
import { requests } from './requests';
import { settings } from './settings';

const LANGUAGE_CHOICE = 'lng';

const parts = {
    access,
    catalogue,
    coupons,
    customers,
    google,
    messages,
    orders,
    printing,
    reports,
    requests,
    settings,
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

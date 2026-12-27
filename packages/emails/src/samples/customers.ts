import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import type { MailOrSmsKind } from '../define.ts';
import { PHOTO } from './orders.ts';
import { named, type Samples, usual } from './sample.ts';

const person = { firstName: 'Noor' };
const expiresAt = '2027-01-09T12:00:00.000Z';
const link = { address: '/account/link/open?code=voorbeeld', expiresAt };
const personalLink = { ...person, ...link };

const dish = {
    id: 'prod_pizza',
    name: 'Pizza Voorbeeld',
    photo: PHOTO,
    choices: ['Dikke bodem'],
    priceCents: 1150,
};
const stopAddress = '/voorraadmelding/?stop=voorbeeld';
const review = {
    ...person,
    againAddress: '/account/opnieuw/?order=1042&key=voorbeeld',
    number: '1042',
    stopAddress: '/afmelden/?key=voorbeeld',
    stopAtOnceAddress: '/api/afmelden?key=voorbeeld',
};
const reviewed = [
    {
        address: '/product/pizza/#reviews',
        name: 'Pizza Voorbeeld',
        photo: PHOTO,
    },
    { address: '/product/cola/#reviews', name: 'Cola Voorbeeld', photo: null },
];
const googleUrl = 'https://google.example.test/review';

export const customerSamples: Samples<MailOrSmsKind> = {
    [MessageKind.ReviewRequest]: [
        named('Gerechten en Google', {
            ...review,
            dishes: reviewed,
            googleUrl,
        }),
        named('Alleen gerechten', {
            ...review,
            dishes: reviewed,
            googleUrl: null,
        }),
        named('Alleen Google', { ...review, dishes: [], googleUrl }),
    ],
    [MessageKind.SignInLink]: usual(link),
    [MessageKind.SignInLinkNew]: usual(link),
    [MessageKind.SignInLinkCheckout]: usual(link),
    [MessageKind.SignInLinkStaff]: usual({}),
    [MessageKind.PasswordReset]: usual(personalLink),
    [MessageKind.EmailConfirm]: usual({
        ...personalLink,
        email: 'noor@example.test',
    }),
    [MessageKind.EmailChangeConfirm]: usual(link),
    [MessageKind.EmailChangeNotice]: usual({
        ...link,
        newEmail: 'nieuw@example.test',
    }),
    [MessageKind.AccountCreated]: usual(person),
    [MessageKind.AccountCreatedSetPassword]: usual(personalLink),
    [MessageKind.PasswordChanged]: [
        named('Gewoon', person),
        named('Zonder voornaam', { firstName: '' }),
    ],
    [MessageKind.EmailChanged]: usual(person),
    [MessageKind.PrivacyConfirmCopy]: usual(link),
    [MessageKind.PrivacyConfirmErase]: usual(link),
    [MessageKind.PrivacyCopyReady]: usual({
        address: '/mijn-gegevens/?code=voorbeeld',
        expiresAt,
    }),
    [MessageKind.PrivacyErased]: usual({}),
    [MessageKind.StockAlertConfirm]: usual({
        address: '/voorraadmelding/?code=voorbeeld',
        dish,
        expiresAt,
    }),
    [MessageKind.StockAlertConfirmed]: usual({ dish, stopAddress }),
    [MessageKind.StockAlertBack]: usual({
        dish,
        dishAddress: '/product/pizza/',
        stopAddress,
    }),
    [MessageKind.NewsletterConfirm]: usual({
        link: 'https://nieuwsbrief.example.test/bevestig',
    }),
    [MessageKind.FormReceipt]: usual({}),
    [MessageKind.StaffInvite]: usual({
        ...person,
        address: '/invite?token=voorbeeld',
        expiresAt,
    }),
    [MessageKind.StaffPasswordReset]: usual({
        ...person,
        address: '/reset-password?token=voorbeeld',
        expiresAt,
    }),
    [MessageKind.StaffEmailConfirm]: usual({
        address: '/verify?code=voorbeeld',
        expiresAt,
    }),
};

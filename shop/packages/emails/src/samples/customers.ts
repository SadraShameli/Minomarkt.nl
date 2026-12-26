import { MessageKind } from '@minomarkt/shared/values/message-kinds';

import type { MailOrSmsKind } from '../define.ts';
import type { Samples } from './index.ts';

const person = { firstName: 'Noor' };
const expiresAt = '2027-01-09T12:00:00.000Z';
const link = { address: '/account/link/open?code=voorbeeld', expiresAt };
const personalLink = { ...person, ...link };

const photo = {
    id: 'foto_1',
    address: '/api/media/file/voorbeeld-pizza.jpg',
    alternativeText: 'Pizza',
};
const dish = {
    id: 'prod_pizza',
    name: 'Pizza Voorbeeld',
    photo,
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
    { address: '/product/pizza/#reviews', name: 'Pizza Voorbeeld', photo },
    { address: '/product/cola/#reviews', name: 'Cola Voorbeeld', photo: null },
];
const googleUrl = 'https://google.example.test/review';

export const customerSamples: Samples<MailOrSmsKind> = {
    [MessageKind.ReviewRequest]: [
        {
            name: 'Gerechten en Google',
            values: { ...review, dishes: reviewed, googleUrl },
        },
        {
            name: 'Alleen gerechten',
            values: { ...review, dishes: reviewed, googleUrl: null },
        },
        {
            name: 'Alleen Google',
            values: { ...review, dishes: [], googleUrl },
        },
    ],
    [MessageKind.SignInLink]: [{ name: 'Gewoon', values: link }],
    [MessageKind.SignInLinkNew]: [{ name: 'Gewoon', values: link }],
    [MessageKind.SignInLinkCheckout]: [{ name: 'Gewoon', values: link }],
    [MessageKind.SignInLinkStaff]: [{ name: 'Gewoon', values: {} }],
    [MessageKind.PasswordReset]: [{ name: 'Gewoon', values: personalLink }],
    [MessageKind.EmailConfirm]: [
        {
            name: 'Gewoon',
            values: { ...personalLink, email: 'noor@example.test' },
        },
    ],
    [MessageKind.EmailChangeConfirm]: [{ name: 'Gewoon', values: link }],
    [MessageKind.EmailChangeNotice]: [
        {
            name: 'Gewoon',
            values: { ...link, newEmail: 'nieuw@example.test' },
        },
    ],
    [MessageKind.AccountCreated]: [{ name: 'Gewoon', values: person }],
    [MessageKind.AccountCreatedSetPassword]: [
        { name: 'Gewoon', values: personalLink },
    ],
    [MessageKind.PasswordChanged]: [
        { name: 'Gewoon', values: person },
        { name: 'Zonder voornaam', values: { firstName: '' } },
    ],
    [MessageKind.EmailChanged]: [{ name: 'Gewoon', values: person }],
    [MessageKind.PrivacyConfirmCopy]: [{ name: 'Gewoon', values: link }],
    [MessageKind.PrivacyConfirmErase]: [{ name: 'Gewoon', values: link }],
    [MessageKind.PrivacyCopyReady]: [
        {
            name: 'Gewoon',
            values: { address: '/mijn-gegevens/?code=voorbeeld', expiresAt },
        },
    ],
    [MessageKind.PrivacyErased]: [{ name: 'Gewoon', values: {} }],
    [MessageKind.StockAlertConfirm]: [
        {
            name: 'Gewoon',
            values: {
                address: '/voorraadmelding/?code=voorbeeld',
                dish,
                expiresAt,
            },
        },
    ],
    [MessageKind.StockAlertConfirmed]: [
        {
            name: 'Zonder account',
            values: { accountAddress: null, dish, stopAddress },
        },
        {
            name: 'Met account',
            values: {
                accountAddress: '/account/voorkeuren/',
                dish,
                stopAddress,
            },
        },
    ],
    [MessageKind.StockAlertBack]: [
        {
            name: 'Gewoon',
            values: {
                accountAddress: null,
                dish,
                dishAddress: '/product/pizza/',
                stopAddress,
            },
        },
    ],
    [MessageKind.NewsletterConfirm]: [
        {
            name: 'Gewoon',
            values: { link: 'https://nieuwsbrief.example.test/bevestig' },
        },
    ],
    [MessageKind.FormReceipt]: [{ name: 'Gewoon', values: {} }],
    [MessageKind.StaffInvite]: [
        {
            name: 'Gewoon',
            values: {
                ...person,
                address: '/invite?token=voorbeeld',
                expiresAt,
            },
        },
    ],
    [MessageKind.StaffPasswordReset]: [
        {
            name: 'Gewoon',
            values: {
                ...person,
                address: '/reset-password?token=voorbeeld',
                expiresAt,
            },
        },
    ],
    [MessageKind.StaffEmailConfirm]: [
        {
            name: 'Gewoon',
            values: { address: '/verify?code=voorbeeld', expiresAt },
        },
    ],
};

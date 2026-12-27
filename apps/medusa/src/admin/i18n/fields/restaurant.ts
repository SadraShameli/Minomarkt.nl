import {
    AcceptedPayment,
    PriceRange,
} from '@minomarkt/shared/shapes/site-settings';

export const restaurant = {
    blocks: { delivery: 'Bezorgen', restaurant: 'Restaurant' },
    fields: {
        acceptsReservations: { label: 'Accepteert reserveringen' },
        alternateNames: {
            add: 'Naam toevoegen',
            fault: 'Elke naam mag er maar één keer in staan.',
            item: { label: 'Naam' },
            label: 'Andere namen',
        },
        areaServed: { label: 'Bediend gebied' },
        cuisines: {
            add: 'Keuken toevoegen',
            fault: 'Elke keuken mag er maar één keer in staan.',
            item: { label: 'Keuken' },
            label: 'Keukens',
        },
        deliveryUrl: {
            fault: 'Begin de link met https://.',
            hint: 'Laat leeg als je niet bezorgt. Dan staat er nergens iets over bezorgen.',
            label: 'Thuisbezorgd-link',
        },
        paymentAccepted: {
            choices: {
                [AcceptedPayment.Cash]: 'Contant',
                [AcceptedPayment.Ideal]: 'iDEAL',
                [AcceptedPayment.Bancontact]: 'Bancontact',
                [AcceptedPayment.ApplePay]: 'Apple Pay',
                [AcceptedPayment.PayPal]: 'PayPal',
                [AcceptedPayment.CreditCard]: 'Creditcard',
                [AcceptedPayment.DebitCard]: 'Pinpas',
            } satisfies Readonly<Record<AcceptedPayment, string>>,
            hint: 'Dit is alleen tekst voor Google. Wat klanten bij het afrekenen kiezen, stel je in bij Bestellen.',
            label: 'Geaccepteerde betaalmethoden',
        },
        photo: { label: 'Foto van de zaak' },
        priceRange: {
            choices: {
                [PriceRange.Low]: '€',
                [PriceRange.Middle]: '€€',
                [PriceRange.High]: '€€€',
                [PriceRange.Highest]: '€€€€',
            } satisfies Readonly<Record<PriceRange, string>>,
            label: 'Prijsklasse',
        },
    },
    notices: {},
};

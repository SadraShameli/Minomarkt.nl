import {
    DepositMode,
    PayMethod,
    VatDay,
    WayToPay,
} from '@minomarkt/shared/values/order';

export const ordering = {
    blocks: {
        cart: 'Winkelwagen en voorraad',
        checkout: 'Afrekenen',
        limits: 'Bestellimieten',
        paying: 'Manieren van betalen',
        shopping: 'Bestellen',
    },
    fields: {
        cartDays: {
            fault: 'Vul 1 of meer in.',
            label: 'Winkelwagen bewaren (dagen)',
        },
        cartDaysAccount: {
            fault: 'Vul minstens evenveel dagen in als zonder account.',
            label: 'Winkelwagen bewaren met een account (dagen)',
        },
        depositMode: {
            choices: {
                [DepositMode.Off]: 'Uit',
                [DepositMode.Included]: 'Inbegrepen in de prijs',
                [DepositMode.Separate]: 'Apart op de bon',
            } satisfies Readonly<Record<DepositMode, string>>,
            hint: '"Apart op de bon" kan pas als je boekhouder de btw op statiegeld heeft goedgekeurd.',
            label: 'Statiegeld tonen',
        },
        lowStockAt: {
            fault: 'Vul 0 of meer in.',
            label: 'Melding bij lage voorraad vanaf',
        },
        maxItems: {
            fault: 'Vul 1 of meer in.',
            label: 'Artikelen per bestelling',
        },
        maxPerDish: {
            fault: 'Vul 1 of meer in, en niet meer dan het totaal per bestelling.',
            label: 'Aantal van één gerecht',
        },
        maxWeightKg: {
            fault: 'Vul 1 of meer in.',
            label: 'Gewicht per bestelling (kg)',
        },
        payMethods: {
            choices: {
                [PayMethod.Ideal]: 'iDEAL',
                [PayMethod.CreditCard]: 'Creditcard',
                [PayMethod.Bancontact]: 'Bancontact',
                [PayMethod.ApplePay]: 'Apple Pay',
                [PayMethod.PayPal]: 'PayPal',
            } satisfies Readonly<Record<PayMethod, string>>,
            fault: 'Kies minstens één methode, of zet online betalen uit.',
            label: 'Online betalen met',
        },
        reopensAt: {
            fault: 'Vul een dag en een tijd in.',
            hint: 'Bezoekers lezen dit zolang bestellen uit staat. Bestellen gaat er niet vanzelf mee aan.',
            label: 'Weer open op',
        },
        showPickupNote: { label: 'Toon "Geen servicekosten bij afhalen"' },
        showSavedAddresses: {
            label: 'Opgeslagen adressen tonen bij afrekenen',
        },
        vatDay: {
            choices: {
                [VatDay.OrderDay]: 'Dag van bestellen',
                [VatDay.PickupDay]: 'Dag van afhalen',
            } satisfies Readonly<Record<VatDay, string>>,
            hint: 'Verander dit alleen als je boekhouder het zegt. Het telt alleen voor nieuwe bestellingen.',
            label: 'Btw-dag',
        },
        waysToPay: {
            choices: {
                [WayToPay.Online]: 'Online',
                [WayToPay.Cash]: 'Contant bij afhalen',
            } satisfies Readonly<Record<WayToPay, string>>,
            fault: 'Er moet minstens één manier van betalen aan staan.',
            label: 'Betalen',
        },
        withdrawalEnabled: {
            fault: 'Vul eerst bij "Berichten" het adres voor meldingen in.',
            hint: 'Bij elk verzoek krijgt de klant een bevestiging per e-mail. Jij krijgt een e-mail, en een bericht in Telegram als dat aan staat.',
            label: 'Knop voor herroepen',
        },
    },
    notices: {},
};

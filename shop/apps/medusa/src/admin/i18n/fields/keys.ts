export const keys = {
    blocks: {
        addresses: 'Adressen zoeken',
        mail: 'E-mail (Lettermint)',
        maps: 'Google Maps',
        mollie: 'Betalen (Mollie)',
        sms: 'Sms (Bird)',
    },
    fields: {
        birdKey: {
            fault: 'Deze sleutel klopt niet. Hij begint met bk_eu1_ of bk_us1_.',
            label: 'Bird-sleutel',
        },
        birdSender: {
            fault: 'Gebruik 3 tot 11 tekens met minstens één letter, of een nummer van Bird.',
            hint: 'Letters, cijfers, spaties, -, _ en punten. Of een nummer dat begint met +.',
            label: 'Bird-afzender',
        },
        googleMapsKey: {
            hint: 'Deze sleutel is zichtbaar op de site. Laat hem bij Google alleen werken op het adres van de winkel.',
            label: 'Google Maps-sleutel',
        },
        googleMapsPlaceId: { label: 'Google Maps-plaats-ID' },
        googleMapsPlaceName: { label: 'Naam op Google Maps' },
        lettermintKey: {
            fault: 'Lettermint weigert deze sleutel.',
            label: 'Lettermint-sleutel',
        },
        lettermintSigningSecret: {
            label: 'Geheim voor berichten van Lettermint',
        },
        lettermintTeamKey: {
            fault: 'Lettermint weigert deze sleutel.',
            label: 'Teamsleutel van Lettermint',
        },
        mollieKey: {
            fault: 'Deze sleutel klopt niet. In een testwinkel werkt alleen een sleutel die begint met test_.',
            label: 'Mollie-sleutel',
        },
        mollieProfileId: {
            fault: 'Het profiel begint met pfl_.',
            label: 'Mollie-profiel',
        },
        postcodeKey: {
            fault: 'Postcode.eu weigert deze sleutel en dit geheim.',
            label: 'Postcode.eu-sleutel',
        },
        postcodeSecret: {
            fault: 'Postcode.eu weigert deze sleutel en dit geheim.',
            label: 'Postcode.eu-geheim',
        },
        smsEnabled: { label: 'Sms naar klanten' },
    },
    notices: {
        birdMissing:
            'Sms staat uit zolang de Bird-sleutel leeg is. De site belooft dan geen sms, en een klant zonder e-mailadres krijgt geen berichten. Vul je de sleutel in en zet je sms aan, dan volgen de site en het privacybeleid vanzelf.',
        lettermintMissing:
            'De Lettermint-sleutel ontbreekt. Er gaan geen e-mails uit.',
        mollieLive: 'Dit is een echte sleutel.',
        mollieNotUsed:
            'Dit is een echte sleutel. Ingesteld, wordt hier niet gebruikt.',
        mollieTest: 'Dit is een testsleutel. Klanten betalen niet echt.',
        postcodeBoth:
            'Vul de sleutel en het geheim allebei in, of geen van beide.',
        postcodeOff:
            'Adressen zoeken staat uit zolang de sleutel en het geheim leeg zijn. Klanten vullen straat en plaats dan zelf in. Vul je ze in, dan volgen de site en het privacybeleid vanzelf.',
    },
};

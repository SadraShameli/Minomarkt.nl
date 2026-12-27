type OutsideService = {
    condition?: string;
    name: string;
    data: string;
    purpose: string;
    period: string;
    removal: string;
    country: string;
    link: string | null;
};

export const outsideServices = [
    {
        name: 'Mollie',
        data: 'Nummer en bedrag van je bestelling, je betaalgegevens en je IP-adres. Je kaartgegevens vul je rechtstreeks bij Mollie in.',
        purpose: 'Betalen met iDEAL of kaart, en geld terugbetalen',
        period: 'Zo lang als de wet dat van Mollie als financiële instelling vraagt',
        removal: 'Mollie verwijdert de gegevens zelf na die termijn.',
        country: 'Nederland',
        link: 'https://www.mollie.com/nl/legal/privacy',
    },
    {
        name: 'Lettermint',
        data: 'Je e-mailadres en de inhoud van de e-mail, zoals je naam en je bestelling',
        purpose: 'E-mails van de shop versturen',
        period: '28 dagen, in reservekopieën nog hooguit 14 dagen langer',
        removal: 'Lettermint verwijdert de e-mails zelf.',
        country: 'Nederland, met opslag in de Europese Unie',
        link: 'https://lettermint.co/privacy-policy',
    },
    {
        name: 'Bird',
        condition: 'Alleen als sms aan staat: de sleutel is ingevuld',
        data: 'Je telefoonnummer en de tekst van de sms',
        purpose: 'Sms-berichten over je bestelling versturen',
        period: '6 maanden, in sommige landen tot 2 jaar',
        removal: 'Bird verwijdert de berichten zelf.',
        country:
            'Nederland, met ontvangers binnen en buiten de Europese Economische Ruimte',
        link: 'https://bird.com/en-gb/legal/privacy',
    },
    {
        name: 'Brevo',
        data: 'Je e-mailadres. Met een account ook je voornaam, het aantal opgehaalde bestellingen en de datum van de laatste',
        purpose:
            'De nieuwsbrief en de e-mail waarmee je je aanmelding bevestigt',
        period: 'Tot je je afmeldt',
        removal:
            'Na je afmelding gaat je adres van de lijst. Laat je je gegevens wissen, dan verwijderen we je ook bij Brevo.',
        country: 'Frankrijk, met opslag in Frankrijk en België',
        link: 'https://www.brevo.com/legal/privacypolicy/',
    },
    {
        name: 'Telegram',
        data: 'Je naam, telefoonnummer, bestelling, opmerking en de allergenen die je vermijdt. Ook wat je in een formulier invult, je naam bij een nieuw account, en je gegevens als een medewerker je bestelling of account opzoekt',
        purpose:
            'Medewerkers zien nieuwe bestellingen en aanvragen meteen en kunnen ze opzoeken',
        period: '90 dagen: na het ophalen of annuleren van je bestelling, en bij andere meldingen na het versturen. Een bericht dat een medewerker zelf typt, blijft staan tot wij het verwijderen',
        removal:
            'De shop haalt je gegevens zelf uit zijn berichten. Berichten van medewerkers verwijderen we met de hand.',
        country:
            'Buiten de Europese Economische Ruimte, met opslag in Nederland voor gebruikers uit Europa',
        link: 'https://telegram.org/privacy',
    },
    {
        name: 'Inloggen met Google',
        data: 'Je IP-adres en dat je bij ons inlogt. Wij krijgen je naam, je e-mailadres en het nummer van je Google-account',
        purpose: 'Inloggen zonder wachtwoord, als je daarvoor kiest',
        period: 'Tot je de koppeling in je Google-account verwijdert',
        removal:
            'Je verwijdert de koppeling in je Google-account en in je account bij ons.',
        country: 'Ierland, met servers over de hele wereld',
        link: 'https://policies.google.com/privacy?hl=nl',
    },
    {
        name: 'Google Tag Manager',
        data: 'Je IP-adres en gegevens van je browser',
        purpose:
            'Google Analytics en Clarity starten, volgens je cookiekeuze, en die keuze doorgeven aan Google',
        period: 'Volgens de bewaartermijnen van Google',
        removal: 'Google verwijdert de gegevens zelf.',
        country: 'Ierland, met servers over de hele wereld',
        link: 'https://policies.google.com/privacy?hl=nl',
    },
    {
        name: 'Google Analytics',
        data: 'Een nummer voor je browser, de pagina’s die je bekijkt, wat je aanklikt en je bestelling zonder naam of contactgegevens',
        purpose: 'Bezoekers en bestellingen tellen',
        period: 'Hooguit 14 maanden',
        removal: 'Google verwijdert de gegevens zelf elke maand.',
        country: 'Ierland, met servers over de hele wereld',
        link: 'https://policies.google.com/privacy?hl=nl',
    },
    {
        name: 'Google-advertenties',
        data: 'Na je toestemming voor marketing: gegevens over je bezoek en je bestelling, zonder naam of contactgegevens',
        purpose:
            'Een profiel maken, advertenties op andere sites op jou afstemmen en meten of die werken',
        period: 'Volgens de bewaartermijnen van Google',
        removal: 'Google verwijdert de gegevens zelf.',
        country: 'Ierland, met servers over de hele wereld',
        link: 'https://policies.google.com/privacy?hl=nl',
    },
    {
        name: 'Google Maps',
        data: 'Je IP-adres en gegevens van je browser',
        purpose: 'De kaart met onze winkel tonen',
        period: 'Volgens de bewaartermijnen van Google',
        removal: 'Google verwijdert de gegevens zelf.',
        country: 'Ierland, met servers over de hele wereld',
        link: 'https://policies.google.com/privacy?hl=nl',
    },
    {
        name: 'Google klantbeoordelingen',
        data: 'Je e-mailadres, het nummer van je bestelling, de afhaaldag en het land',
        purpose: 'Vragen of Google je om een beoordeling mag mailen',
        period: 'Volgens de bewaartermijnen van Google',
        removal: 'Google verwijdert de gegevens zelf.',
        country: 'Ierland, met servers over de hele wereld',
        link: 'https://policies.google.com/privacy?hl=nl',
    },
    {
        name: 'Google Merchant Center en Google Bedrijfsprofiel',
        data: 'Alleen onze gerechten, prijzen en foto’s. Geen gegevens van jou',
        purpose: 'Ons menu en onze gerechten in Google tonen',
        period: 'Zolang het gerecht op ons menu staat',
        removal: 'De shop werkt de gerechten bij en haalt ze weg.',
        country: 'Ierland, met servers over de hele wereld',
        link: 'https://policies.google.com/privacy?hl=nl',
    },
    {
        name: 'Gmail',
        data: 'Je e-mailadres en wat je ons mailt',
        purpose: 'E-mail aan ons contactadres ontvangen en beantwoorden',
        period: 'Tot wij de e-mail verwijderen. Je kunt ons daar altijd om vragen',
        removal: 'Wij verwijderen de e-mail in de mailbox.',
        country: 'Ierland, met servers over de hele wereld',
        link: 'https://policies.google.com/privacy?hl=nl',
    },
    {
        name: 'Hostinger',
        data: 'Je e-mailadres en je antwoord op een e-mail van de shop, en meldingen van de shop aan ons',
        purpose: 'De mailbox van de shop',
        period: 'Tot wij de e-mail verwijderen. Je kunt ons daar altijd om vragen',
        removal: 'Wij verwijderen de e-mail in de mailbox.',
        country:
            'Cyprus, met opslag in onder andere het Verenigd Koninkrijk, Nederland, Litouwen en Cyprus',
        link: 'https://www.hostinger.com/legal/privacy-policy',
    },
    {
        name: 'Microsoft Clarity',
        data: 'Een nummer voor je browser, de pagina’s die je bekijkt, en hoe je klikt en scrolt',
        purpose:
            'Zien hoe bezoekers een pagina gebruiken, zodat we die beter maken',
        period: 'Opnamen 30 dagen, een deel daarvan en andere gegevens 9 maanden',
        removal: 'Microsoft verwijdert de gegevens zelf.',
        country: 'Ierland, met opslag in Europa of de Verenigde Staten',
        link: 'https://www.microsoft.com/privacy/privacystatement',
    },
    {
        name: 'Algolia',
        data: 'Je zoekwoorden en je IP-adres. Na je toestemming ook een nummer voor je browser, de resultaten die je kiest en de gerechten die je daarna bestelt',
        purpose:
            'Zoeken in de shop, en na je toestemming meten welke resultaten worden gekozen',
        period: '90 dagen',
        removal: 'Algolia verwijdert de gegevens zelf.',
        country: 'Frankrijk en de Verenigde Staten',
        link: 'https://www.algolia.com/policies/privacy',
    },
    {
        name: 'Sentry',
        data: 'De soort fout en de plek in de site, en hoe snel een pagina laadt, zonder je naam, contactgegevens, IP-adres of cookies. Na je toestemming voor statistieken soms een opname van de pagina, waarin alle tekst en invoer verborgen is',
        purpose: 'Fouten en trage pagina’s vinden en oplossen',
        period: 'Foutmeldingen, metingen en opnamen hooguit 90 dagen',
        removal: 'Sentry verwijdert de meldingen zelf.',
        country: 'Verenigde Staten, met opslag in Duitsland',
        link: 'https://sentry.io/privacy/',
    },
    {
        name: 'Postcode.eu',
        condition:
            'Alleen als adressen zoeken aan staat: de sleutel is ingevuld',
        data: 'De postcode en het huisnummer die je invult, zonder je naam. Je IP-adres gaat niet mee',
        purpose: 'Straat en plaats invullen bij een adres in je account',
        period: 'Hooguit 2 jaar na het einde van ons abonnement, na 6 maanden anoniem',
        removal: 'Postcode.eu maakt de gegevens zelf anoniem en verwijdert ze.',
        country: 'Nederland',
        link: 'https://www.postcode.eu/privacy',
    },
    {
        name: 'Hosting van de shop',
        data: 'Alle gegevens die je aan de shop geeft, en je IP-adres als je de site bezoekt',
        purpose: 'De site en de database laten werken',
        period: 'De termijnen in dit privacybeleid',
        removal: 'De shop verwijdert de gegevens elke nacht na hun termijn.',
        country: 'Duitsland, bij Exception-Host',
        link: null,
    },
    {
        name: 'Backblaze',
        data: 'Een kopie van alles wat de shop bewaart, in een afgesloten opslag van ons',
        purpose: 'De shop herstellen na een storing',
        period: 'Normaal de database hooguit 30 dagen, de foto’s hooguit 14 dagen, de versleutelde kopie van bestellingen uit de vorige site 7 jaar',
        removal:
            'Oude reservekopieën verdwijnen vanzelf. De kopie van de vorige site verwijdert de eigenaar.',
        country: 'Verenigde Staten, met opslag in de Europese Unie',
        link: 'https://www.backblaze.com/company/policy/privacy',
    },
] as const satisfies readonly OutsideService[];

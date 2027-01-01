import {
    AcceptedPayment,
    PriceRange,
    SocialIcon,
} from '@minomarkt/shared/shapes/site-settings';
import { AlertGroup, ChatEvent } from '@minomarkt/shared/values/message-kinds';
import {
    DepositMode,
    PayMethod,
    PointsExpiry,
    PointsMaximum,
    PointsRounding,
    VatDay,
    WayToPay,
    Weekday,
} from '@minomarkt/shared/values/order';
import { FormKind } from '@minomarkt/shared/values/requests';

export const blocks = {
    company: {
        address: 'Adres',
        branding: 'Huisstijl',
        company: 'Bedrijfsgegevens',
        contact: 'Contact',
        socials: 'Sociale media',
    },
    google: {
        client: 'Toegang tot Google',
        customers: 'Inloggen met Google voor klanten',
        figures: 'Rapportcijfers',
        merchant: 'Merchant Center',
        profile: 'Bedrijfsprofiel',
        statistics: 'Statistieken',
    },
    hours: { groups: 'Openingstijden' },
    keys: {
        addresses: 'Adressen zoeken',
        mail: 'E-mail (Lettermint)',
        maps: 'Google Maps',
        mollie: 'Betalen (Mollie)',
        sms: 'Sms (Bird)',
    },
    messages: {
        chat: 'Meldingen in de chat',
        mailbox: 'Adres voor meldingen',
    },
    newsletter: { brevo: 'Brevo', general: 'Nieuwsbrief', webhook: 'Webhook' },
    ordering: {
        cart: 'Winkelwagen en voorraad',
        checkout: 'Afrekenen',
        limits: 'Bestellimieten',
        paying: 'Manieren van betalen',
        shopping: 'Bestellen',
    },
    pickup: { days: 'Uitzonderingsdagen', times: 'Afhaalmomenten' },
    points: {
        earning: 'Punten verdienen',
        expiry: 'Vervaldatum',
        general: 'Algemeen',
        spending: 'Punten inwisselen',
    },
    restaurant: { delivery: 'Bezorgen', restaurant: 'Restaurant' },
    reviews: { requests: 'Verzoeken om een beoordeling' },
    running: { jobs: 'Automatische taken' },
    search: { algolia: 'Algolia' },
    telegram: { bots: 'Bots', chats: 'Chats' },
    welcome: { offer: 'Welkomstaanbieding' },
};

export const fields = {
    company: {
        address: {
            city: { label: 'Plaats' },
            latitude: {
                fault: 'Vul een getal in van -90 tot 90.',
                label: 'Breedtegraad',
            },
            locality: {
                hint: 'Alleen de naam, zonder het woord winkelcentrum.',
                label: 'Winkelcentrum',
            },
            longitude: {
                fault: 'Vul een getal in van -180 tot 180.',
                label: 'Lengtegraad',
            },
            postcode: {
                fault: 'Vul 4 cijfers en 2 letters in.',
                label: 'Postcode',
            },
            street: { label: 'Adres' },
        },
        email: { fault: 'Dit e-mailadres klopt niet.', label: 'E-mailadres' },
        kvk: { fault: 'Vul 8 cijfers in.', label: 'KvK-nummer' },
        legalName: {
            hint: 'Staat op bonnen, facturen, bij het afrekenen en in de juridische teksten.',
            label: 'Naam bij de KvK',
        },
        logo: { label: 'Logo' },
        phone: {
            fault: 'Vul een Nederlands telefoonnummer in.',
            hint: 'We laten dit nummer ook met +31 zien.',
            label: 'Telefoon',
        },
        socials: {
            add: 'Link toevoegen',
            icon: {
                choices: {
                    [SocialIcon.Facebook]: 'Facebook',
                    [SocialIcon.Instagram]: 'Instagram',
                    [SocialIcon.LinkedIn]: 'LinkedIn',
                    [SocialIcon.Map]: 'Kaart',
                    [SocialIcon.Pinterest]: 'Pinterest',
                    [SocialIcon.Reddit]: 'Reddit',
                    [SocialIcon.Snapchat]: 'Snapchat',
                    [SocialIcon.Telegram]: 'Telegram',
                    [SocialIcon.TikTok]: 'TikTok',
                    [SocialIcon.Tripadvisor]: 'Tripadvisor',
                    [SocialIcon.Twitter]: 'Twitter',
                    [SocialIcon.Vimeo]: 'Vimeo',
                    [SocialIcon.WhatsApp]: 'WhatsApp',
                    [SocialIcon.X]: 'X',
                    [SocialIcon.YouTube]: 'YouTube',
                } satisfies Readonly<Record<SocialIcon, string>>,
                label: 'Icoon',
            },
            label: 'Sociale media',
            name: { label: 'Naam' },
            url: { fault: 'Begin de link met https://.', label: 'Link' },
        },
        vat: {
            fault: 'Vul NL, 9 cijfers, B en 2 cijfers in.',
            label: 'Btw-nummer',
        },
    },
    google: {
        accountId: {
            fault: 'Vul alleen cijfers in. De menukaart kan niet zonder.',
            label: 'Google-accountnummer',
        },
        analyticsPropertyId: {
            fault: 'Vul alleen cijfers in.',
            label: 'GA4-propertynummer',
        },
        clientId: { label: 'OAuth-client-ID' },
        clientSecret: {
            hint: 'Een nieuw geheim stopt de verbinding. Laat leeg om het te houden.',
            label: 'OAuth-clientgeheim',
        },
        customerClientId: { label: 'Client-ID voor klanten' },
        customerClientSecret: { label: 'Clientgeheim voor klanten' },
        locationId: {
            fault: 'Vul alleen cijfers in. De menukaart kan niet zonder.',
            label: 'Google-locatienummer',
        },
        measurementId: {
            fault: 'Het nummer begint met G-.',
            label: 'Meetnummer van Analytics',
        },
        measurementSecret: { label: 'Geheim voor metingen' },
        menuEnabled: {
            hint: 'Kan alleen aan met toestemming voor het bedrijfsprofiel en beide nummers.',
            label: 'Menukaart naar Google sturen',
        },
        merchantAccountId: {
            fault: 'Vul alleen cijfers in.',
            label: 'Accountnummer bij Merchant Center',
        },
        merchantDataSource: {
            fault: 'Vul alleen cijfers in.',
            label: 'Gegevensbron bij Merchant Center',
        },
        searchConsoleSite: {
            fault: 'Begin met sc-domain: of https://.',
            label: 'Search Console-property',
        },
        tagManagerId: {
            fault: 'Het nummer begint met GTM-.',
            label: 'Nummer van Tag Manager',
        },
    },
    hours: {
        groups: {
            add: 'Groep toevoegen',
            days: {
                add: 'Dag toevoegen',
                closed: { label: 'Gesloten' },
                closes: {
                    fault: 'De sluitingstijd moet later zijn dan de openingstijd.',
                    label: 'Dicht',
                },
                day: {
                    choices: {
                        [Weekday.Monday]: 'Maandag',
                        [Weekday.Tuesday]: 'Dinsdag',
                        [Weekday.Wednesday]: 'Woensdag',
                        [Weekday.Thursday]: 'Donderdag',
                        [Weekday.Friday]: 'Vrijdag',
                        [Weekday.Saturday]: 'Zaterdag',
                        [Weekday.Sunday]: 'Zondag',
                    } satisfies Readonly<Record<Weekday, string>>,
                    label: 'Dag',
                },
                fault: 'Elke dag mag er maar één keer in staan.',
                label: 'Dagen',
                opens: { label: 'Open' },
            },
            fault: 'Zet bij precies één groep "Afhaaltijden webshop" aan.',
            isPickup: {
                hint: 'Klanten kunnen op deze tijden afhalen.',
                label: 'Afhaaltijden webshop',
            },
            label: 'Groepen',
            name: { label: 'Naam' },
        },
    },
    keys: {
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
        googleMapsPlaceId: {
            label: 'Google Maps-plaats-ID van Mino Grill & Pizza',
        },
        googleMapsPlaceName: {
            label: 'Naam van Mino Grill & Pizza op Google Maps',
        },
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
        shopGoogleMapsPlaceId: {
            hint: 'Voor de route op de pagina’s van de winkel, de slager, het brood en het pakketpunt. Leeg: die van Mino Grill & Pizza.',
            label: 'Google Maps-plaats-ID van Mino Markt',
        },
        smsEnabled: { label: 'Sms naar klanten' },
    },
    messages: {
        shopMailbox: {
            fault: 'Vul een e-mailadres in. Zonder adres kan het niet.',
            hint: 'Een nieuw adres telt pas als je het hebt bevestigd met de link in de mail.',
            label: 'Adres voor meldingen',
        },
    },
    newsletter: {
        brevoKey: {
            fault: 'Brevo weigert deze sleutel.',
            label: 'Brevo-sleutel',
        },
        brevoListId: {
            fault: 'Deze lijst bestaat niet bij Brevo. Vul alleen cijfers in.',
            label: 'Lijst bij Brevo',
        },
        brevoTemplateId: {
            fault: 'Vul alleen cijfers in.',
            hint: 'Wordt vanzelf ingevuld als de mail bij Brevo wordt klaargezet.',
            label: 'Bevestigingsmail bij Brevo',
        },
        enabled: {
            hint: 'Kan alleen aan met een sleutel en een lijst.',
            label: 'Nieuwsbrief inschakelen',
        },
        webhookSecret: {
            hint: 'De winkel maakt dit geheim zelf.',
            label: 'Geheim van de webhook',
        },
    },
    ordering: {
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
                [PayMethod.GooglePay]: 'Google Pay',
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
    },
    pickup: {
        days: {
            closed: { label: 'Gesloten' },
            closes: {
                fault: 'De sluitingstijd moet later zijn dan de openingstijd.',
                label: 'Dicht',
            },
            day: { fault: 'Kies vandaag of een dag daarna.', label: 'Datum' },
            opens: { label: 'Open' },
            reason: { label: 'Reden' },
        },
        daysAhead: {
            fault: 'Vul een getal in van 1 tot en met 30.',
            hint: 'Klanten lezen dit aantal ook op de site.',
            label: 'Dagen vooruit',
        },
        holdMinutes: {
            fault: 'Vul een getal in van 5 tot en met 1440.',
            hint: 'In minuten. Daarna komt het moment weer vrij.',
            label: 'Onbetaalde bestelling houdt het moment vast',
        },
        leadMinutes: {
            fault: 'Vul 0 of meer minuten in.',
            hint: 'In minuten.',
            label: 'Voorbereidingstijd',
        },
        ordersPerSlot: {
            fault: 'Vul een getal in van 1 tot en met 50.',
            label: 'Bestellingen per moment',
        },
        slotMinutes: {
            fault: 'Vul 5 tot en met 240 minuten in, in stappen van 5.',
            hint: 'In minuten. Bestellingen die er al zijn houden hun eigen tijd.',
            label: 'Duur van een afhaalmoment',
        },
    },
    points: {
        earnRate: {
            fault: 'Vul 0 of meer in, in stappen van 0,1.',
            label: 'Punten per euro',
        },
        enabled: { label: 'Programma inschakelen' },
        expiry: {
            choices: {
                [PointsExpiry.Never]: 'Nooit',
                [PointsExpiry.Rolling]: 'Een aantal dagen na het verdienen',
                [PointsExpiry.Inactivity]:
                    'Een aantal dagen na de laatste bestelling',
            } satisfies Readonly<Record<PointsExpiry, string>>,
            label: 'Punten vervallen',
        },
        expiryDays: { fault: 'Vul 1 of meer in.', label: 'Aantal dagen' },
        maximumKind: {
            choices: {
                [PointsMaximum.None]: 'Geen maximum',
                [PointsMaximum.Percent]: 'Percentage van de bestelling',
                [PointsMaximum.Fixed]: 'Vast bedrag',
            } satisfies Readonly<Record<PointsMaximum, string>>,
            label: 'Maximale korting per bestelling',
        },
        maximumValue: {
            fault: 'Vul 0 of meer in. Een percentage is hoogstens 100.',
            hint: 'Een percentage, of een bedrag in euro’s.',
            label: 'Maximum',
        },
        minimumPoints: {
            fault: 'Vul 0 of meer in.',
            label: 'Minimum punten om in te wisselen',
        },
        pointValueHundredths: {
            fault: 'Vul een bedrag in hele centen in.',
            hint: 'In euro’s.',
            label: 'Waarde per punt',
        },
        reverseOnCancel: {
            label: 'Punten terugdraaien bij annulering of terugbetaling',
        },
        rounding: {
            choices: {
                [PointsRounding.Floor]: 'Naar beneden',
                [PointsRounding.Round]: 'Naar het dichtstbijzijnde getal',
            } satisfies Readonly<Record<PointsRounding, string>>,
            label: 'Afronding',
        },
    },
    restaurant: {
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
    reviews: {
        delayHours: {
            fault: 'Vul een getal in van 1 tot en met 167.',
            hint: 'In uren.',
            label: 'Wachttijd na afhalen',
        },
        googleUrl: {
            fault: 'Begin de link met https://.',
            hint: 'Voor eten en catering. Staat ook in de mails.',
            label: 'Google-reviewlink van Mino Grill & Pizza',
        },
        pauseDays: {
            fault: 'Vul 0 of meer in.',
            hint: 'Bij 0 is er geen pauze.',
            label: 'Dagen tussen twee verzoeken',
        },
        shopGoogleUrl: {
            fault: 'Begin de link met https://.',
            hint: 'Voor de supermarkt en de slager.',
            label: 'Google-reviewlink van Mino Markt',
        },
    },
    running: { jobsStopped: { label: 'Alle taken stoppen' } },
    search: {
        appId: { label: 'Application ID' },
        enabled: { label: 'Algolia inschakelen' },
        searchKey: {
            fault: 'Deze sleutel werkt niet of mag ook schrijven. Gebruik een sleutel die alleen mag zoeken.',
            hint: 'Deze sleutel is zichtbaar op de site.',
            label: 'Zoeksleutel',
        },
        writeKey: {
            fault: 'Deze sleutel mist rechten: browse, addObject, deleteObject, deleteIndex en editSettings.',
            label: 'Schrijfsleutel',
        },
    },
    telegram: {
        bots: {
            add: 'Bot toevoegen',
            enabled: { label: 'Bot staat aan' },
            label: 'Bots',
            localWebhookUrl: {
                fault: 'Begin de link met https://.',
                label: 'Webhook-adres voor lokaal testen',
            },
            token: {
                fault: 'Telegram weigert deze sleutel.',
                label: 'Sleutel van de bot',
            },
            webhookSecret: { label: 'Geheim van de webhook' },
        },
        chats: {
            add: 'Chat toevoegen',
            alerts: {
                choices: {
                    [AlertGroup.Orders]: 'Bestellingen en betalingen',
                    [AlertGroup.Stock]: 'Voorraad en gerechten',
                    [AlertGroup.Customers]: 'Klanten, punten en reviews',
                    [AlertGroup.Settings]: 'Accounts en instellingen',
                    [AlertGroup.Technical]: 'Techniek en storingen',
                } satisfies Readonly<Record<AlertGroup, string>>,
                hint: 'Kies Techniek alleen voor wie storingen oplost. Kiest geen chat het, dan gaan die meldingen naar de mailbox van de winkel.',
                label: 'Meldingen in de chat',
            },
            bot: { label: 'Bot' },
            chatId: {
                fault: 'Vul een nummer in dat er nog niet bij staat. Het mag met - beginnen.',
                label: 'Chatnummer',
            },
            events: {
                choices: {
                    [ChatEvent.Received]: 'Nieuwe bestelling',
                    [ChatEvent.Preparing]: 'In voorbereiding',
                    [ChatEvent.Ready]: 'Klaar voor afhalen',
                    [ChatEvent.Cancelled]: 'Geannuleerd',
                    [ChatEvent.PickedUp]: 'Opgehaald',
                } satisfies Readonly<Record<ChatEvent, string>>,
                label: 'Gebeurtenissen',
            },
            fault: 'Een bot die aan staat heeft minstens één chat nodig die aan staat.',
            forms: {
                choices: {
                    [FormKind.Catering]: 'Catering',
                    [FormKind.Contact]: 'Contact',
                    [FormKind.Newsletter]: 'Nieuwsbrief',
                } satisfies Readonly<Record<FormKind, string>>,
                hint: 'Zonder keuze komt er geen bericht en kun je ze ook niet in Telegram openen. De mail blijft.',
                label: 'Formulieren in de chat',
            },
            label: { fault: 'Vul een naam in.', label: 'Naam van de chat' },
            on: { label: 'Chat staat aan' },
            silent: { label: 'Zonder geluid' },
        },
    },
    welcome: {
        enabled: { label: 'Welkomstaanbieding actief' },
        promotionId: {
            fault: 'Kies een code die bestaat, aan staat en als welkomstaanbieding is gemarkeerd.',
            hint: 'Je ziet alleen codes die bij Kortingscodes als welkomstaanbieding zijn gemarkeerd.',
            label: 'Kortingscode',
        },
    },
};

export const notices = {
    company: {
        legalNameMissing:
            'De naam bij de KvK ontbreekt. Bonnen, facturen en juridische teksten kloppen pas als die is ingevuld.',
        vatMissing: 'Het btw-nummer ontbreekt. Dat hoort op elke bon te staan.',
    },
    google: {
        permission:
            'De menukaart kan niet aan: er is geen toestemming voor het bedrijfsprofiel. Verbind Google eerst.',
        restart:
            'Een andere client-ID of een ander geheim telt pas als de winkel in Dokploy opnieuw is gestart.',
    },
    hours: {
        orders: 'Vallen er bestellingen buiten de nieuwe tijden? Dan zie je ze voordat je opslaat.',
    },
    keys: {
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
    messages: {
        waiting:
            '{{address}} wacht op bevestiging. Tot dan gaan meldingen naar het oude adres.',
    },
    newsletter: {
        address:
            'Webhook-adres voor Brevo. Plak dit bij Brevo en deel het met niemand.',
        noAddress:
            'Het adres verschijnt hier nadat je de eerste keer hebt opgeslagen.',
    },
    ordering: {},
    pickup: {
        closed: 'Gesloten',
        days: 'Feestdagen, vakanties en dagen met andere tijden. Je ziet eerst welke bestellingen er al zijn.',
        hours: 'Open van {{opens}} tot {{closes}}',
        keptHours: 'Na het openen: {{opens}} tot {{closes}}',
        noDays: 'Er zijn geen uitzonderingen.',
        ordinary: 'Gewone tijden terugzetten',
        reopen: 'Weer openen',
        save: 'Dag opslaan',
        who: 'Door {{person}}',
    },
    points: {
        onlyNew:
            'Een wijziging telt voor nieuwe bestellingen. Bestellingen die er al zijn veranderen niet.',
    },
    restaurant: {},
    reviews: {},
    running: {
        since: 'Gestopt op {{time}}, door {{person}}.',
        stopped:
            'Zolang dit aan staat gaan er vanzelf geen berichten, rapporten of herstelwerk uit.',
    },
    search: {
        ownSearch:
            'Zonder Algolia zoekt de winkel zelf, dus zoeken blijft altijd werken.',
        rebuild:
            'Met een andere application of sleutel wordt de zoeklijst één keer helemaal opnieuw gemaakt.',
    },
    telegram: {
        connected: 'Verbonden',
        disconnected: 'Niet verbonden',
        lastError: 'Laatste fout: {{error}}',
        no_key: 'Geen sleutel',
        off: 'Uit',
        refreshCommands: 'Opdrachten vernieuwen',
        refreshConnection: 'Verbinding vernieuwen',
        refreshed: 'Vernieuwd.',
        refreshFailed: 'Niet alles is gelukt. Bekijk de verbinding hierboven.',
        saveChats: 'Chats opslaan',
        topics: 'Onderwerpen in deze groep: {{number}}',
        unknown: 'Telegram geeft geen antwoord',
        waiting: 'Wachtende berichten: {{number}}',
    },
    welcome: { gone: 'De gekozen code bestaat niet meer of staat uit.' },
};

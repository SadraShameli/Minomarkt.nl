export const catalogue = {
    dish: {
        offer: {
            always: 'Zonder begin en einde.',
            change: 'Aanpassen',
            close: 'Sluiten',
            explanation:
                'Zonder begin geldt de aanbieding meteen, zonder einde tot je haar stopt.',
            from: 'Vanaf {{start}}.',
            fromUntil: 'Van {{start}} tot {{end}}.',
            insteadOf: 'in plaats van {{price}}',
            new: 'Nieuwe aanbieding',
            noWas: {
                not_cheaper:
                    'Klanten zien geen oude prijs: dit gerecht was in de 30 dagen ervoor al zo goedkoop.',
                too_new:
                    'Klanten zien nog geen oude prijs: de prijs van de 30 dagen ervoor is nog niet bekend.',
            },
            none: 'Dit gerecht heeft geen aanbieding.',
            openList: 'Open de hele aanbieding',
            priceFirst: 'Vul eerst een prijs in bij "Prijs en btw".',
            refusals: {
                details_missing: 'Controleer de prijs en de datums.',
                double: 'In deze dagen loopt al de aanbieding "{{offer}}".',
                end: 'Het einde moet na het begin liggen.',
                noPrice: 'Dit gerecht heeft nog geen gewone prijs. Vul die eerst in.',
                tooHigh:
                    'De aanbieding moet lager zijn dan de gewone prijs.',
            },
            shared: 'Deze aanbieding geldt ook voor {{names}}. Begin en einde pas je daar aan.',
            states: {
                draft: 'Concept',
                ended: 'Afgelopen',
                planned: 'Gepland',
                running: 'Loopt nu',
            },
            stop: 'Stoppen',
            stopQuestion:
                'Klanten betalen dan meteen weer de gewone prijs voor dit gerecht.',
            stopped: 'De aanbieding is gestopt.',
            title: 'Aanbieding',
            until: 'Tot {{end}}.',
            was: 'Klanten zien als oude prijs {{price}}.',
        },
        preorder: {
            explanation:
                'Vul een dag in om dit gerecht alleen op die dag te laten afhalen. De voorraad is hoeveel je die dag aankunt. Leeg is een gewoon gerecht.',
            noNumber:
                'Deze voorbestelling heeft geen vast aantal. Vul bij "Voorraad en beschikbaarheid" in hoeveel er voor de afhaaldag besteld kan worden.',
            noNumberTitle: 'Let op',
            title: 'Voorbestelling',
        },
        price: {
            noDeposit: 'Geen',
            title: 'Prijs en btw',
            units: { kilo: 'Kilo', piece: 'Stuk' },
            vat: { high: '21%', low: '9%' },
        },
        retry: 'Opnieuw proberen',
        showing: {
            states: { draft: 'Concept', published: 'Op de site' },
            title: 'Tonen',
        },
        stock: {
            actions: {
                off: 'Uitzetten',
                off_until_tomorrow: 'Uit tot morgen',
                on: 'Aanzetten',
            },
            delivery: 'Zet dit gerecht ook uit bij Thuisbezorgd.',
            failed: 'We weten nu niet of dit gerecht aan staat. Ververs de pagina.',
            held: 'Open bestellingen houden er {{count}} vast. Er zijn er nog {{free}} vrij.',
            offSince: 'Uit sinds {{moment}}.',
            offSinceBy: 'Uit sinds {{moment}}, door {{name}}.',
            openDelivery: 'Open Thuisbezorgd',
            short: 'Er zijn er {{count}} te weinig voor de open bestellingen.',
            states: {
                off: 'Uit',
                off_until_tomorrow: 'Uit tot morgen',
                on: 'Aan',
            },
            title: 'Voorraad en beschikbaarheid',
        },
    },
    dishes: {
        add: 'Gerecht toevoegen',
        failed: 'De gerechten zijn nu niet bereikbaar. Ververs de pagina.',
        gone: 'Gerecht dat niet meer bestaat',
    },
    fields: {
        address: {
            hint: 'Alleen kleine letters, cijfers en streepjes.',
            label: 'Webadres',
        },
        allow_backorder: {
            fault: 'Dit kan niet bij een voorbestelling.',
            hint: 'Klanten kunnen dan blijven bestellen als het aantal op nul staat.',
            label: 'Ook bestellen als de voorraad op is',
        },
        allergens_checked: {
            hint: 'Zonder deze controle lezen klanten dat de allergenen nog niet zijn gecontroleerd.',
            label: 'Allergenen gecontroleerd',
        },
        category_ids: { label: 'Categorieën' },
        choice_groups: { label: 'Keuzegroepen' },
        choices: {
            allergen_ids: { label: 'Allergenen van een keuze' },
            ingredient_id: { label: 'Ingrediënt van een keuze' },
            label: 'Keuzes',
            preselected: { label: 'Keuzes die vooraf gekozen zijn' },
        },
        description: { label: 'Omschrijving' },
        details: {
            allergens_checked_at: { label: 'Datum van de allergenencontrole' },
            allergens_checked_by: { label: 'Wie de allergenen controleerde' },
            deposit_cents: { label: 'Statiegeld' },
            extras: {
                hint: 'Deze gerechten stellen we voor bij dit gerecht.',
                label: "Extra's bij dit gerecht",
            },
            hidden: {
                hint: 'Het gerecht staat dan niet in de lijst, maar blijft te vinden via een link of een pakket.',
                label: 'Verbergen in de lijst',
            },
            low_stock_at: {
                hint: 'Laat dit leeg om de instelling van de winkel te gebruiken.',
                label: 'Melding bij',
            },
            mail_note: {
                hint: 'Dit staat onder het gerecht in de mails van een betaalde bestelling.',
                label: 'Tekst in de bevestiging',
            },
            one_per_order: { label: 'Hoogstens één per bestelling' },
            order_until: {
                fault: 'Vul in tot wanneer klanten kunnen bestellen.',
                label: 'Bestellen kan tot',
            },
            packaged: {
                hint: 'Voor verzegelde of verpakte gerechten geldt de bedenktijd. Klanten lezen dat in de winkelwagen en bij het afrekenen.',
                label: 'Verzegeld of verpakt',
            },
            position: { label: 'Plek in de lijst' },
            preorder_day: {
                fault: 'Vul de dag in waarop klanten afhalen.',
                label: 'Afhaaldatum voorbestelling',
            },
            price_rule: { label: 'Prijsregel' },
            publish_at: {
                hint: 'Het gerecht gaat dan vanzelf online, binnen 15 minuten.',
                label: 'Online zetten op',
            },
            related_button: { label: 'Tekst op de knop' },
            related_text: { label: 'Tekst boven de aanraders' },
            related_title: { label: 'Titel boven de aanraders' },
            search_description: { label: 'Omschrijving in Google' },
            search_title: { label: 'Titel in Google' },
            square_photo: { label: 'Vierkante foto' },
            subtitle: { label: 'Ondertitel' },
            unit: { label: 'Prijs per' },
            usage_text: { label: 'Gebruiksaanwijzing' },
            value: { label: 'Waarde van de prijsregel' },
        },
        drawing: { label: 'Tekening' },
        handle: {
            fault: 'Dit webadres is al in gebruik of klopt niet. Gebruik alleen kleine letters, cijfers en streepjes.',
            label: 'Webadres',
        },
        help_text: { label: 'Hulptekst' },
        items: { label: 'Gerechten in dit pakket' },
        kind: { label: 'Soort' },
        low_stock_at: {
            hint: '$t(catalogue:fields.details.low_stock_at.hint)',
            label: '$t(catalogue:fields.details.low_stock_at.label)',
        },
        maximum: {
            hint: '0 betekent geen maximum.',
            label: 'Hoogstens',
        },
        minimum: {
            fault: 'Dit is meer dan klanten kunnen kiezen.',
            label: 'Minstens',
        },
        name: { label: 'Naam' },
        number: {
            hint: 'Laat dit leeg als er altijd genoeg is.',
            label: 'Voorraad',
        },
        offer: {
            ends_at: {
                fault: 'Het einde moet na het begin liggen.',
                label: 'Einde',
            },
            price_cents: {
                fault: 'Vul een bedrag in dat lager is dan de gewone prijs.',
                label: 'Aanbiedingsprijs',
            },
            starts_at: { label: 'Begin' },
        },
        one_per_order: {
            label: '$t(catalogue:fields.details.one_per_order.label)',
        },
        photos: { label: "Foto's" },
        position: { label: 'Plek in de lijst' },
        price: { label: 'Prijsregel' },
        price_cents: { label: 'Prijs' },
        product_number: {
            fault: 'Een ander gerecht heeft dit artikelnummer al.',
            label: 'Artikelnummer',
        },
        required: { label: 'Verplicht' },
        search_description: { label: 'Omschrijving in Google' },
        search_title: { label: 'Titel in Google' },
        shown_when: { label: 'Alleen tonen als' },
        staff_name: {
            hint: 'Alleen jij ziet deze naam.',
            label: 'Naam voor jezelf',
        },
        status: { label: 'Status' },
        subtitle: { label: 'Korte tekst' },
        tag_ids: { label: 'Labels' },
        term_ids: { label: 'Kenmerken' },
        title: { label: 'Naam' },
        vat_class: { label: 'Btw-tarief' },
        weight: { label: 'Gewicht' },
    },
    form: {
        failed: 'Dit is nu niet bereikbaar. Ververs de pagina.',
        length: '{{length}} van {{longest}} tekens.',
        notSaved: 'Je hebt nog niet opgeslagen.',
        reset: 'Terugzetten',
        save: 'Opslaan',
        saved: 'Opgeslagen.',
        sure: 'Weet je het zeker?',
        tooLong:
            '{{length}} tekens. Google toont er meestal {{longest}}, de rest valt weg.',
        wait: 'Even geduld.',
    },
    order: {
        down: '{{name}} omlaag',
        moved: '{{name}} staat nu op plek {{place}}.',
        place: 'Plek van {{name}}',
        remove: '{{name}} weghalen',
        up: '{{name}} omhoog',
    },
    photos: {
        first: 'Hoofdfoto',
        noText: 'Foto zonder omschrijving',
        order: "Volgorde van de foto's",
    },
    problems: {
        aField: 'een veld',
        changed_meanwhile:
            'Iemand anders heeft dit net gewijzigd. Wat je typte staat er nog. Ververs de pagina om de nieuwe versie te zien.',
        condition_circle: 'Deze keuzegroepen wachten op elkaar: {{names}}.',
        details_missing: 'Controleer nog: {{names}}.',
        dish_gone: '{{names}} bestaat niet meer.',
        dish_off: '{{names}} staat nog niet op de site.',
        still_used: 'Dit wordt nog gebruikt door {{names}}.',
    },
    terms: {
        failed: 'De kenmerken zijn nu niet bereikbaar. Ververs de pagina.',
    },
    versions: {
        all: 'Alle versies tonen',
        changed: 'Gewijzigd: {{fields}}.',
        explanation:
            'Zet een eerdere versie terug. Voorraad en wat uit staat blijven zoals ze nu zijn.',
        gone: 'Dit bestaat niet meer en is weggelaten:',
        kinds: {
            category: 'Categorie',
            choice: 'Keuze',
            choice_group: 'Keuzegroep',
            dish: 'Gerecht',
            photo: 'Foto',
            tag: 'Label',
            term: 'Kenmerk',
        },
        noPerson: 'Winkel',
        now: 'Deze staat nu online of klaar',
        restore: 'Terugzetten',
        restored: 'De eerdere versie is teruggezet.',
        title: 'Eerdere versies',
    },
};

export const offerTexts = {
    priceLists: {
        create: {
            header: 'Aanbieding maken',
            products: {
                list: { noRecordsMessage: 'Maak eerst een gerecht.' },
            },
            subheader:
                'Kies de gerechten en geef elk gerecht een aanbiedingsprijs.',
            successToast: 'Aanbieding {{title}} is gemaakt.',
            tabs: {
                details: 'Gegevens',
                prices: 'Prijzen',
                products: 'Gerechten',
            },
        },
        configuration: {
            edit: {
                description: 'Kies wanneer de aanbieding geldt.',
                header: 'Looptijd aanpassen',
                successToast: 'De looptijd is opgeslagen.',
            },
            header: 'Looptijd',
        },
        delete: {
            confirmation:
                'Je verwijdert de aanbieding "{{title}}". Dit kun je niet ongedaan maken.',
            successToast: 'Aanbieding "{{title}}" is verwijderd.',
        },
        domain: 'Aanbiedingen',
        edit: {
            header: 'Aanbieding aanpassen',
            successToast: 'Aanbieding {{title}} is opgeslagen.',
        },
        fields: {
            customerAvailability: {
                attribute: 'Klantengroepen',
                header: 'Kies klantengroepen',
                hint: 'Laat dit leeg. Een aanbieding geldt altijd voor iedereen.',
                label: 'Voor wie',
                placeholder: 'Zoek een klantengroep',
            },
            endsAt: {
                hint: 'Na deze datum geldt vanzelf weer de normale prijs.',
                label: 'Heeft de aanbieding een einddatum?',
            },
            priceOverrides: {
                header: 'Aanbiedingsprijzen',
                label: 'Aanbiedingsprijzen',
            },
            startsAt: {
                hint: 'De aanbieding begint vanzelf op deze datum.',
                label: 'Heeft de aanbieding een startdatum?',
            },
            status: {
                label: 'Status',
                options: {
                    active: 'Actief',
                    draft: 'Concept',
                    expired: 'Afgelopen',
                    scheduled: 'Gepland',
                },
            },
            type: {
                hint: 'Kies altijd "Aanbieding".',
                label: 'Soort',
                options: {
                    override: {
                        description: 'Dit gebruikt de winkel niet.',
                        label: 'Overschrijving',
                    },
                    sale: {
                        description: 'Een tijdelijke lagere prijs.',
                        label: 'Aanbieding',
                    },
                },
            },
        },
        list: {
            empty: {
                description: 'Er zijn nog geen aanbiedingen.',
                heading: 'Geen aanbiedingen',
            },
            filtered: {
                description: 'Geen aanbieding past bij deze filters.',
                heading: 'Niets gevonden',
            },
        },
        products: {
            actions: {
                addProducts: 'Gerechten toevoegen',
                editPrices: 'Prijzen aanpassen',
            },
            add: {
                successToast: 'De prijzen staan in de aanbieding.',
            },
            delete: {
                confirmation_one:
                    'Je haalt {{count}} gerecht uit de aanbieding. Dit kun je niet ongedaan maken.',
                confirmation_other:
                    'Je haalt {{count}} gerechten uit de aanbieding. Dit kun je niet ongedaan maken.',
                successToast_one:
                    '{{count}} gerecht is uit de aanbieding gehaald.',
                successToast_other:
                    '{{count}} gerechten zijn uit de aanbieding gehaald.',
            },
            edit: { successToast: 'De prijzen zijn opgeslagen.' },
            header: 'Gerechten',
        },
        subtitle: 'Geef gerechten een tijdelijke lagere prijs.',
    },
};

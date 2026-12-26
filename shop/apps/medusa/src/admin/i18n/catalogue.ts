export const catalogue = {
    dishChoices: {
        add: 'Keuzegroep toevoegen',
        answers: 'Antwoorden',
        answersOf: 'Antwoorden van {{name}}',
        asInGroupOff: 'Zoals in de groep (uit)',
        asInGroupOn: 'Zoals in de groep (aan)',
        emptyIsGroup:
            'Wat je hier invult, geldt alleen voor dit gerecht. Een leeg veld volgt de groep.',
        explanation:
            'Kies welke keuzegroepen klanten bij dit gerecht zien. Haal je een groep weg, dan vervallen ook de eigen namen, prijzen en voorraad van dit gerecht in die groep.',
        failed: 'De keuzegroepen zijn nu niet bereikbaar. Probeer het later opnieuw.',
        held_one: 'Hiervan is {{count}} vastgehouden voor een bestelling.',
        held_other: 'Hiervan zijn er {{count}} vastgehouden voor bestellingen.',
        isOff: 'Uit',
        none: 'Dit gerecht heeft nog geen keuzes.',
        off: 'Uit bij dit gerecht',
        offUntil: 'Gaat vanzelf weer aan op {{moment}}.',
        on: 'Aan bij dit gerecht',
        order: 'Volgorde van de keuzegroepen',
        priceInGroup: 'In de groep: {{price}}.',
        soldOut: 'Uitverkocht',
        startAfterSaving:
            'Een leeg veld volgt de groep. Na het opslaan zie je welk antwoord vooraf gekozen is.',
        startsChosen: 'Vooraf gekozen',
        title: 'Keuzes',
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
        dish_choice: {
            available: { label: 'Beschikbaar' },
            label: {
                fault: 'Deze naam is te lang.',
                hint: 'Leeg is de naam uit de groep.',
                label: 'Eigen naam',
            },
            price_cents: { label: 'Eigen toeslag' },
            stock: {
                fault: 'Vul een heel aantal in, van 0 tot 100.000.',
                hint: 'Leeg is de voorraad van de groep. Bij 0 kunnen klanten dit niet kiezen.',
                label: 'Eigen voorraad',
            },
        },
        drawing: { label: 'Tekening' },
        group_ids: { label: 'Keuzegroepen' },
        handle: {
            fault: 'Dit webadres is al in gebruik of klopt niet. Gebruik alleen kleine letters, cijfers en streepjes.',
            label: 'Webadres',
        },
        help_text: { label: 'Hulptekst' },
        items: { label: 'Gerechten in dit pakket' },
        kind: { label: 'Soort' },
        maximum: {
            hint: '0 betekent geen maximum.',
            label: 'Hoogstens',
        },
        minimum: {
            fault: 'Dit is meer dan klanten kunnen kiezen.',
            label: 'Minstens',
        },
        name: { label: 'Naam' },
        other: { label: 'Kenmerk dat verdwijnt' },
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
        add: 'Toevoegen',
        choices: 'Keuzes',
        create: {
            allergen: 'Allergeen toevoegen',
            diet: 'Dieet toevoegen',
            ingredient: 'Ingrediënt toevoegen',
        },
        data: 'Gegevens',
        dishes: 'Gerechten',
        explanation:
            'Allergenen, ingrediënten en diëten die je bij gerechten en keuzes kunt kiezen.',
        failed: 'De kenmerken zijn nu niet bereikbaar. Ververs de pagina.',
        join: {
            action: 'Samenvoegen',
            choose: 'Kies een kenmerk',
            done: 'De kenmerken zijn samengevoegd.',
            explanation:
                'Betekenen twee kenmerken hetzelfde? Alles met het gekozen kenmerk krijgt dan {{name}}.',
            sure: '{{gone}} verdwijnt en wordt overal {{name}}. Dit kun je niet ongedaan maken.',
            title: 'Samenvoegen',
        },
        kinds: {
            allergen: 'Allergenen',
            diet: 'Diëten',
            ingredient: 'Ingrediënten',
        },
        none: 'Er staat hier nog niets.',
        nothingFound: 'Niets gevonden.',
        order: 'Volgorde van {{kind}}',
        orderFailed:
            'De volgorde is niet helemaal opgeslagen. Controleer de lijst en probeer het opnieuw.',
        ownerOnly: 'Alleen de eigenaar kan kenmerken aanpassen.',
        remove: {
            action: 'Verwijderen',
            done: '{{name}} is verwijderd.',
            sure: 'Je verwijdert {{name}}. Dit kun je niet ongedaan maken.',
        },
        search: 'Zoek op naam',
        title: 'Kenmerken',
        use: 'Waar dit wordt gebruikt',
        usedBy: 'Gerechten: {{dishes}}, keuzes: {{choices}}',
        usedNowhere: 'Nog nergens gebruikt.',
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

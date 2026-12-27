export const catalogue = {
    availability: {
        allOn: 'Alles staat aan.',
        example: 'Naam van een gerecht of keuze',
        explanation:
            'Zet een gerecht of keuze uit als het op is. Klanten kunnen het dan meteen niet meer bestellen.',
        found: 'Gevonden',
        kinds: {
            choice: 'Keuze in {{place}}',
            choice_of_dish: 'Keuze bij {{place}}',
            dish: 'Gerecht',
        },
        notFound: 'Niets gevonden met deze naam.',
        off: 'Nu uit of op',
        search: 'Zoek een gerecht of keuze',
        title: 'Beschikbaarheid',
    },
    category: {
        kinds: {
            burgers: 'Burgers en snacks',
            calzone: 'Calzone',
            desserts: 'Nagerechten',
            drinks: 'Dranken',
            kapsalon: 'Kapsalon',
            kumpir: 'Kumpir',
            pizza: 'Pizza',
            platters: 'Schotels',
            salads: 'Salades',
            turkish_pizza: 'Turkse pizza',
            wraps: 'Wraps en broodjes',
        },
        noKind: 'Geen soort',
        title: 'Categorie op de site',
    },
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
            none: 'Dit gerecht heeft geen aanbieding.',
            openList: 'Open de hele aanbieding',
            priceFirst: 'Vul eerst een prijs in bij "Prijs en btw".',
            refusals: {
                details_missing: 'Controleer de prijs en de datums.',
                double: 'In deze dagen loopt al de aanbieding "{{offer}}".',
                end: 'Het einde moet na het begin liggen.',
                noPrice:
                    'Dit gerecht heeft nog geen gewone prijs. Vul die eerst in.',
                shared: 'Deze aanbieding geldt ook voor {{names}}. Pas het begin en einde aan bij de hele aanbieding.',
                tooHigh: 'De aanbieding moet lager zijn dan de gewone prijs.',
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
            was: 'Van-prijs voor klanten:',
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
            delivery: 'Zet dit ook uit bij Thuisbezorgd.',
            done: {
                off: '{{name}} staat uit.',
                off_until_tomorrow: '{{name}} staat uit tot morgen.',
                on: '{{name}} staat aan.',
            },
            held: 'Open bestellingen houden er {{count}} vast. Er zijn er nog {{free}} vrij.',
            noneLeft:
                'De voorraad is op. De eigenaar kan het aantal aanpassen.',
            offSince: 'Uit sinds {{moment}}.',
            offSinceBy: 'Uit sinds {{moment}}, door {{name}}.',
            onAgain: 'Gaat vanzelf weer aan op {{moment}}.',
            openDelivery: 'Open Thuisbezorgd',
            problems: {
                already_done: 'Iemand anders was je voor: dit was al gedaan.',
                changed_meanwhile:
                    'Iemand anders heeft {{name}} net gewijzigd. Je ziet nu hoe het staat.',
                not_found: '{{name}} bestaat niet meer.',
            },
            short: 'Er zijn er {{count}} te weinig voor de open bestellingen.',
            soldOut: 'Op',
            states: {
                off: 'Uit',
                off_until_tomorrow: 'Uit tot morgen',
                on: 'Aan',
            },
            title: 'Voorraad en beschikbaarheid',
        },
    },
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
    dishParts: {
        google: {
            explanation:
                'Laat een veld leeg, dan maakt de winkel zelf een titel of omschrijving voor dit gerecht.',
            number: 'Nummer bij Google: {{number}}. Dit nummer verandert nooit.',
            title: 'Google',
        },
        packaged: {
            category: 'Volgens de categorie',
            no: 'Nee',
            yes: 'Ja',
        },
        photos: "De eerste foto is de hoofdfoto. De omschrijving van een foto pas je aan bij Foto's op de site.",
        terms: {
            allergen: 'Allergenen',
            diet: 'Diëten',
            ingredient: 'Ingrediënten',
        },
        texts: {
            explanation:
                'De naam, de korte tekst en de omschrijving pas je bovenaan deze pagina aan.',
            title: 'Teksten',
        },
    },
    fields: {
        address: {
            hint: 'Alleen kleine letters, cijfers en streepjes. Na een wijziging werken links naar het oude adres niet meer.',
            label: 'Webadres',
        },
        addresses: {
            ar: {
                fault: '$t(catalogue:fields.handle.fault)',
                label: 'Arabisch',
            },
            de: {
                fault: '$t(catalogue:fields.handle.fault)',
                label: 'Duits',
            },
            en: {
                fault: '$t(catalogue:fields.handle.fault)',
                label: 'Engels',
            },
            fa: {
                fault: '$t(catalogue:fields.handle.fault)',
                label: 'Perzisch',
            },
            pl: {
                fault: '$t(catalogue:fields.handle.fault)',
                label: 'Pools',
            },
            tr: {
                fault: '$t(catalogue:fields.handle.fault)',
                label: 'Turks',
            },
            uk: {
                fault: '$t(catalogue:fields.handle.fault)',
                label: 'Oekraïens',
            },
        },
        allow_backorder: {
            fault: 'Dit kan niet bij een voorbestelling.',
            hint: 'Klanten kunnen dan blijven bestellen als het aantal op nul staat.',
            label: 'Ook bestellen als de voorraad op is',
        },
        category: {
            hidden_places: {
                choices: {
                    header: 'Menubalk, onder Eten bestellen (links die je zelf in het menu zette, blijven staan)',
                    home: 'Homepage, bij de gerechten',
                    menu: 'Menukaart',
                },
                hint: 'Een categorie met gerechten komt vanzelf overal te staan. Vink aan waar je deze categorie niet wilt zien.',
                label: 'Hier niet tonen',
            },
            home_name: {
                hint: 'De tekst op de knop bij de gerechten op de homepage. Leeg: de naam van de categorie. Verander je de naam van de categorie, dan wordt dit veld leeg, zodat de homepage de nieuwe naam toont. Bij de soort Pizza staat er altijd Pizza.',
                label: 'Korte naam op de homepage',
            },
            home_position: {
                fault: 'Vul 1 of hoger in, of laat dit leeg.',
                hint: 'Nummer 1 staat vooraan, direct na Favorieten. Leeg: achteraan, in de volgorde van de lijst met categorieën.',
                label: 'Plek op de homepage',
            },
            kind: {
                hint: 'Bepaalt de getekende plaatjes bij Eten bestellen, Zoeken en Pakketten. Alle categorieën met de soort Pizza staan samen in één groep op de homepage en bij Eten bestellen. Leeg: een getekend bord.',
                label: 'Soort gerecht',
            },
            photo: { label: 'Foto' },
            search_description: { label: 'Omschrijving in Google' },
            search_title: { label: 'Titel in Google' },
        },
        category_ids: { label: 'Categorieën' },
        choice_groups: { label: 'Keuzegroepen' },
        choices: {
            allergen_ids: { label: 'Allergenen van een keuze' },
            each: {
                allergen_ids: { label: 'Allergenen' },
                available: { label: 'Beschikbaar' },
                ingredient_id: {
                    hint: 'Zit dit ingrediënt in een gerecht, dan staat deze keuze daar vooraf aan. Dat geldt alleen als klanten één keuze maken.',
                    label: 'Gekoppeld ingrediënt',
                },
                label: { label: 'Naam van de keuze' },
                preselected: { label: 'Vooraf gekozen' },
                price_cents: {
                    fault: 'Vul 0 of een hoger bedrag in.',
                    label: 'Toeslag',
                },
                short_text: { label: 'Korte omschrijving' },
                stock: {
                    fault: 'Vul een heel aantal in, van 0 tot 100.000.',
                    hint: 'Tel ook mee wat al besteld maar nog niet klaar is. Laat dit leeg als er altijd genoeg is.',
                    label: 'Voorraad',
                },
            },
            fault: 'Voeg minstens één keuze toe.',
            ingredient_id: { label: 'Ingrediënt van een keuze' },
            label: 'Keuzes',
            preselected: {
                fault: 'Er staan meer keuzes vooraf aan dan klanten mogen kiezen.',
                label: 'Keuzes die vooraf gekozen zijn',
            },
        },
        description: { label: 'Omschrijving' },
        details: {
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
                hint: 'Google leest dan dat terugbrengen binnen 14 dagen kan.',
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
            related_address: {
                fault: 'Begin het adres met /, #, https://, mailto: of tel:, zonder spaties.',
                hint: 'Bijvoorbeeld /categorie/dranken/. Leeg: de knop gaat naar alle gerechten.',
                label: 'Link van de knop',
            },
            related_button: { label: 'Tekst op de knop' },
            related_new_tab: { label: 'Openen in een nieuw tabblad' },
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
                hint: 'Tel ook mee wat al besteld maar nog niet klaar is. Leeg is de voorraad van de groep. Bij 0 kunnen klanten dit niet kiezen.',
                label: 'Eigen voorraad',
            },
        },
        group_ids: { label: 'Keuzegroepen' },
        handle: {
            fault: 'Dit webadres is al in gebruik of klopt niet. Gebruik alleen kleine letters, cijfers en streepjes.',
            hint: 'Na een wijziging werken links naar het oude adres niet meer.',
            label: 'Webadres',
        },
        help_text: { label: 'Hulptekst' },
        items: {
            fault: 'Kies minstens één gerecht en haal weg wat niet meer bestaat.',
            label: 'Gerechten in dit pakket',
        },
        kind: { label: 'Soort' },
        low_stock_at: {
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
        package_description: {
            hint: 'Noem in de eerste zin wat er in het pakket zit. De rest staat op de pagina van het pakket.',
            label: 'Omschrijving',
        },
        other: { label: 'Kenmerk dat verdwijnt' },
        number: {
            hint: 'Tel alles wat er nu is, ook wat al besteld maar nog niet klaar is. Laat dit leeg als er altijd genoeg is.',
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
        price: {
            discountCents: {
                hint: 'Dit bedrag in euro gaat van de gerechten samen af.',
                label: 'Korting in euro',
            },
            label: 'Prijsregel',
            percentHundredths: {
                fault: 'Vul een percentage van 0 tot en met 100 in.',
                label: 'Korting in procenten',
            },
            priceCents: { label: 'Prijs van het pakket' },
            rule: { label: 'Prijsregel' },
        },
        price_cents: { label: 'Prijs' },
        product_number: {
            fault: 'Een ander gerecht heeft dit artikelnummer al.',
            label: 'Artikelnummer',
        },
        publish_at: {
            hint: 'Het pakket gaat dan vanzelf online, binnen 15 minuten.',
            label: 'Online zetten op',
        },
        required: { label: 'Verplicht' },
        search_description: { label: 'Omschrijving in Google' },
        search_title: { label: 'Titel in Google' },
        shown_when: {
            fault: 'Kies een groep en minstens één keuze daaruit.',
            label: 'Alleen tonen als',
        },
        square_photo: {
            hint: 'Zonder vierkante foto snijden we de hoofdfoto vierkant.',
            label: 'Vierkante foto',
        },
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
    localAddresses: {
        explanation:
            'Het laatste deel van het adres in elke taal, in gewone letters zonder accenten. Leeg: het Nederlandse adres. Verander je een adres, ook het Nederlandse, dan werken links naar het oude adres niet meer.',
        title: 'Webadres in andere talen',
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
    groups: {
        add: 'Keuzegroep toevoegen',
        addChoice: 'Keuze toevoegen',
        back: 'Alle keuzegroepen',
        close: '{{name}} dichtklappen',
        closeShort: 'Dichtklappen',
        columns: {
            choices: 'Keuzes',
            dishes: 'Gerechten',
            staffName: 'Naam voor jezelf',
            title: 'Naam voor klanten',
        },
        condition: {
            always: 'Altijd tonen',
            choices: 'Een van deze keuzes is gemaakt',
        },
        dishes: 'Gerechten met deze groep',
        explanation:
            'Een wijziging geldt voor alle gerechten met deze groep. Per gerecht kun je een eigen naam, toeslag of voorraad instellen.',
        form: 'Gegevens en keuzes',
        kinds: {
            multiple: 'Klanten kiezen er meer',
            single: 'Klanten kiezen er één',
        },
        new: 'Nieuwe keuzegroep',
        newChoice: 'Nieuwe keuze',
        noDishes: 'Nog geen gerecht gebruikt deze groep.',
        none: 'Er zijn nog geen keuzegroepen.',
        open: '{{name}} aanpassen',
        openShort: 'Aanpassen',
        order: 'Klanten zien de keuzes in deze volgorde.',
        remove: 'Keuzegroep verwijderen',
        removeText:
            'Je verwijdert de keuzegroep "{{name}}" met alle keuzes. Dit kun je niet ongedaan maken.',
        title: 'Keuzes',
        titleHint: 'Klanten lezen deze naam boven de keuzes.',
    },
    export: 'Exporteren',
    hiddenProduct: {
        keuzes: 'Hier bewaart de winkel de prijzen en de voorraad van de keuzes bij gerechten. Je hoeft hier niets te doen. Keuzes pas je aan op de pagina Keuzes.',
        statiegeld:
            'Hiermee rekent de winkel het statiegeld apart af. Je hoeft hier niets te doen. Hoeveel statiegeld een gerecht heeft, stel je in bij het gerecht.',
        title: 'Dit is geen gerecht',
    },
    import: {
        agree_one: '{{count}} gerecht opslaan',
        agree_other: '{{count}} gerechten opslaan',
        amounts: {
            changed: '{{amount}} gewijzigd.',
            new: '{{amount}} nieuw.',
            unchanged: '{{amount}} hetzelfde.',
            wrong: '{{amount}} fout.',
        },
        change: '{{column}}: {{from}} wordt {{to}}',
        done: 'Opgeslagen: {{made}} nieuw en {{changed}} gewijzigd.',
        empty: 'leeg',
        faults: {
            invalid: 'dit klopt niet',
            missing_cells: 'deze rij mist cellen',
            required: 'dit is nog leeg',
            too_long: 'dit is te lang',
            twice_in_file: '"{{value}}" staat twee keer in het bestand',
            unknown_name: '"{{value}}" bestaat niet',
        },
        file: 'Kies een bestand',
        hint: 'Een CSV-bestand van hoogstens 2 MB en 1000 rijen. Begin met een export, dan kloppen de kolommen. Je ziet eerst wat er verandert.',
        more: 'Meer rijen tonen',
        nothing: 'Er verandert niets.',
        repairFirst:
            'Verbeter eerst de foute rijen in je bestand en kies het opnieuw. Er is niets veranderd.',
        results: {
            changed: 'Gewijzigd',
            new: 'Nieuw',
            unchanged: 'Hetzelfde',
            wrong: 'Fout',
        },
        row: 'Rij {{number}}: {{name}}',
        title: 'Importeren',
        wait: 'We lezen het bestand. Dit kan even duren.',
        wrong: {
            columns: 'Deze kolommen kennen we niet: {{names}}.',
            file: 'Dit bestand is leeg, groter dan 2 MB of niet goed te lezen.',
            rows: 'Dit bestand heeft meer dan 1000 rijen.',
        },
    },
    listOrder: {
        dish: 'Gerechten',
        empty: 'Hier staat nog niets.',
        package: 'Pakketten',
        title: 'Volgorde',
    },
    newDish: {
        chooseFirst: 'Kies eerst een gerecht.',
        copyHint:
            'De kopie krijgt geen artikelnummer, voorraad en beoordelingen.',
        draft: 'Het gerecht is eerst een concept. Klanten zien het pas als je het online zet.',
        make: 'Maken',
        nameFirst: 'Vul eerst een naam in.',
        start: 'Hoe wil je beginnen?',
        starts: {
            copy: 'Met een kopie van een ander gerecht',
            empty: 'Met een leeg gerecht',
        },
        title: 'Nieuw gerecht',
        which: 'Welk gerecht?',
    },
    offerList: {
        columns: {
            dish: 'Gerecht',
            offer: 'Aanbieding',
            price: 'Gewone prijs',
            saving: 'Voordeel',
            was: 'Van-prijs voor klanten',
        },
        empty: 'Er staan nog geen gerechten in deze aanbieding.',
        explanation:
            'De van-prijs is de laagste prijs in de 30 dagen voor het begin van de aanbieding.',
        noPrice: 'Nog geen prijs',
        noSaving: 'Geen',
        noWas: {
            not_cheaper:
                'Geen. In de 30 dagen ervoor was het gerecht al even duur of goedkoper.',
            too_new:
                'Nog geen. Bij het begin is de prijs nog geen 30 dagen bekend.',
        },
        over: 'Deze aanbieding is voorbij.',
        refused:
            'Een aanbieding heeft één prijs voor iedereen. Klantgroepen, aantallen, prijzen per regio en het type "Overschrijving" worden daarom geweigerd. Wat je typte blijft dan staan.',
        title: 'Van-prijs en controle',
    },
    order: {
        down: '{{name}} omlaag',
        moved: '{{name}} staat nu op plek {{place}}.',
        place: 'Plek van {{name}}',
        remove: '{{name}} weghalen',
        up: '{{name}} omhoog',
    },
    packages: {
        amount: 'Aantal van {{name}}',
        back: 'Terug naar alle pakketten',
        copy: 'Kopie maken',
        dishOff: 'Niet online',
        dishes: 'Volgorde van de gerechten',
        edit: 'Pakket aanpassen',
        editorHint:
            'De gerechten, de prijs en de foto’s van dit pakket pas je op een eigen pagina aan.',
        empty: 'Er zijn nog geen pakketten.',
        form: 'Pakket',
        list: { name: 'Naam', photo: 'Foto', status: 'Status' },
        make: 'Pakket maken',
        newHint:
            'Een nieuw pakket is eerst een concept. Na het opslaan kun je het bekijken en online zetten.',
        newTitle: 'Nieuw pakket',
        ownerOnly: 'Alleen de eigenaar kan pakketten aanpassen.',
        price: {
            dishes: 'Gerechten samen',
            failed: 'De prijs is nu niet te berekenen. Probeer het opnieuw, of controleer of alle gerechten nog bestaan.',
            noAmount:
                'Vul de korting of de prijs in, dan zie je wat klanten betalen.',
            noDishes: 'Kies eerst een gerecht, dan zie je wat klanten betalen.',
            noPrice: 'Een van deze gerechten heeft nog geen prijs.',
            saving: 'Korting',
            total: 'Klanten betalen',
            wait: 'De prijs wordt berekend.',
        },
        productPage: 'Verwijderen of meer gegevens',
        rules: {
            fixed_discount: 'Vast bedrag korting',
            fixed_price: 'Vaste prijs',
            percent: 'Percentage korting',
            sum: 'Prijs van de gerechten samen',
        },
        states: {
            draft: 'Concept',
            proposed: 'Concept',
            published: 'Online',
            rejected: 'Concept',
        },
        title: 'Pakketten',
    },
    photos: {
        first: 'Hoofdfoto',
        noText: 'Foto zonder omschrijving',
        order: "Volgorde van de foto's",
    },
    preview: {
        blocked:
            'Je browser hield het nieuwe tabblad tegen. Sta pop-ups toe en probeer het opnieuw.',
        hint: 'Je ziet wat is opgeslagen. De link werkt een uur.',
        open: 'Bekijk voorbeeld',
    },
    priceHistory: {
        all: 'Alle {{count}} prijzen tonen',
        explanation: 'Elke prijs van deze gerechten, de nieuwste eerst.',
        from: 'Vanaf {{from}}',
        fromTo: 'Van {{from}} tot {{to}}',
        offer: 'Aanbieding {{offer}}, gewone prijs {{price}}',
        price: 'Gewone prijs {{price}}',
        title: 'Prijsgeschiedenis',
    },
    problems: {
        aField: 'een veld',
        changed_meanwhile:
            'Iemand anders heeft dit net gewijzigd. Wat je typte staat er nog. Ververs de pagina om de nieuwe versie te zien.',
        condition_circle: 'Deze keuzegroepen wachten op elkaar: {{names}}.',
        details_missing: 'Controleer nog: {{names}}.',
        dish_gone: '{{names}} bestaat niet meer.',
        dish_off: '{{names}} staat nog niet op de site.',
        notCounted: 'onbeperkt',
        still_used: 'Dit wordt nog gebruikt door {{names}}.',
        stock_changed:
            'De voorraad van {{names}} is intussen veranderd en is nu {{now}}. Er is niets opgeslagen. Kijk of je aantal nog klopt en sla opnieuw op.',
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
        join: {
            action: 'Samenvoegen',
            choose: 'Kies een kenmerk',
            done: 'De kenmerken zijn samengevoegd.',
            explanation:
                'Betekenen twee kenmerken hetzelfde? Alles met het gekozen kenmerk krijgt dan {{name}}.',
            sure: '{{gone}} verdwijnt en wordt overal {{name}}. Links naar de pagina van {{gone}} werken dan niet meer. Dit kun je niet ongedaan maken.',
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

export const dishPageTexts = {
    products: {
        attributes: 'Maten en gewicht',
        editAttributes: 'Maten en gewicht aanpassen',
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

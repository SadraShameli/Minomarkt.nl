export const coupons = {
    actions: {
        change: 'Wijzigen',
        delete: 'Verwijderen',
        make: 'Nieuwe kortingscode',
        stop: 'Uitschakelen',
        switchOn: 'Weer aanzetten',
    },
    columns: {
        code: 'Code',
        conditions: 'Voorwaarden',
        discount: 'Korting',
        lastDay: 'Laatste dag',
        madeAt: 'Gemaakt op',
        minimum: 'Minimum',
        state: 'Status',
        used: 'Gebruikt',
    },
    details: {
        note: 'Notitie',
        startsOn: 'Geldig vanaf',
        title: 'Kortingscode {{code}}',
        welcomeStays:
            'Dit is de welkomstaanbieding. Zet eerst de aanbieding uit bij de instellingen. Daarna kun je de code hier uitschakelen.',
        welcomeSettings: 'Naar de instellingen van de welkomstaanbieding',
    },
    done: {
        changed: 'De kortingscode is opgeslagen.',
        deleted: 'De kortingscode is verwijderd.',
        made: 'De kortingscode is gemaakt.',
        stopped: 'De kortingscode is uitgeschakeld.',
        switchedOn: 'De kortingscode staat weer aan.',
    },
    empty: 'Geen kortingscodes gevonden.',
    failed: 'De kortingscodes konden niet worden gelezen.',
    fields: {
        allowedEmails: {
            fault: 'Zet elk e-mailadres op een eigen regel.',
            hint: 'Zet elk adres op een eigen regel. *@bedrijf.nl geldt voor iedereen met dat einde. Laat het leeg als de code voor iedereen is.',
            label: 'Alleen voor deze e-mailadressen',
        },
        amount: {
            fault: 'Vul een bedrag boven €0 in, of een percentage tot en met 100.',
            label: 'Korting',
        },
        code: {
            fault: 'Deze code kan niet. Gebruik 3 tot 32 letters, cijfers, - of _, en een code die nog niet bestaat.',
            hint: '3 tot 32 letters, cijfers, - of _. Hoofdletters maken niet uit.',
            label: 'Code',
        },
        endsOn: {
            fault: 'Kies een dag vanaf vandaag, en niet voor de eerste dag.',
            hint: 'Op deze dag geldt de code nog tot middernacht.',
            label: 'Geldig tot en met',
        },
        isWelcome: {
            fault: 'De welkomstaanbieding staat aan met deze code. Zet hem eerst uit bij de instellingen.',
            hint: 'Alleen voor een eerste online bestelling. Kies de code daarna bij de instellingen.',
            label: 'Dit is de welkomstaanbieding',
        },
        kind: { label: 'Soort korting' },
        maximum: {
            fault: 'Vul een bedrag in dat hoger is dan het minimum.',
            label: 'Maximaal bestelbedrag (€)',
        },
        maximumPieces: {
            fault: 'Vul een heel getal vanaf 1 in.',
            hint: 'De korting telt voor zoveel stuks, de duurste eerst.',
            label: 'Voor hoogstens zoveel stuks',
        },
        minimum: {
            fault: 'Vul een bedrag boven €0 in.',
            hint: 'Telt de gerechten met btw, voor elke korting en zonder statiegeld.',
            label: 'Minimaal bestelbedrag (€)',
        },
        notCategoryIds: {
            fault: 'Een van deze categorieën bestaat niet meer.',
            label: 'Niet voor deze categorieën',
        },
        notDishIds: {
            fault: 'Een van deze gerechten bestaat niet meer.',
            label: 'Niet voor deze gerechten',
        },
        notWithOffers: {
            hint: 'Gerechten met een aanbiedingsprijs tellen niet mee. Een bedrag voor de hele bestelling wordt dan geweigerd als er een in het winkelmandje zit.',
            label: 'Niet met aanbiedingen',
        },
        note: {
            fault: 'Gebruik maximaal 1000 tekens.',
            hint: 'Alleen voor jezelf. Klanten zien dit niet.',
            label: 'Notitie',
        },
        onlyCategoryIds: {
            fault: 'Een van deze categorieën bestaat niet meer.',
            hint: 'Kies je ook gerechten hierboven? Dan moet er van allebei iets in het winkelmandje zitten.',
            label: 'Alleen voor deze categorieën',
        },
        onlyDishIds: {
            fault: 'Een van deze gerechten bestaat niet meer.',
            label: 'Alleen voor deze gerechten',
        },
        standsAlone: { label: 'Niet samen met andere codes' },
        startsOn: {
            fault: 'Kies een geldige dag.',
            label: 'Geldig vanaf',
        },
        timesInTotal: {
            fault: 'Vul een heel getal vanaf 1 in.',
            label: 'Keer in totaal',
        },
        timesPerPerson: {
            fault: 'Vul een heel getal vanaf 1 in.',
            hint: 'Telt account, e-mailadres en telefoonnummer samen.',
            label: 'Keer per persoon',
        },
    },
    filters: {
        all: 'Alle codes',
        search: 'Zoek een code',
        state: 'Status',
        states: {
            active: 'Actieve codes',
            expired: 'Verlopen codes',
            limit_reached: 'Codes met bereikte limiet',
            off: 'Uitgeschakelde codes',
            planned: 'Geplande codes',
        },
    },
    form: {
        cancel: 'Annuleren',
        changeTitle: 'Kortingscode wijzigen',
        choicesFailed:
            'De gerechten en categorieën konden niet worden gelezen.',
        empty: 'Leeg laten betekent: geen voorwaarde.',
        erased: 'Er staat ook {{addresses}} in deze lijst. Die blijft meetellen.',
        leave: 'Sluiten',
        leaveText: 'Wat je hebt ingevuld, wordt niet bewaard.',
        leaveTitle: 'Zonder opslaan sluiten?',
        locked: 'Deze code is al gebruikt. De code en de korting kunnen daarom niet meer veranderen.',
        makeTitle: 'Nieuwe kortingscode',
        save: 'Verder',
        stay: 'Verder invullen',
    },
    kinds: {
        fixed: 'Bedrag voor de hele bestelling (€)',
        per_product: 'Bedrag per stuk (€)',
        percent: 'Percentage (%)',
    },
    ownerOnly: 'Alleen de eigenaar kan kortingscodes zien en aanpassen.',
    pages: {
        next: 'Volgende',
        of: 'van',
        pages: 'pagina’s',
        prev: 'Vorige',
        results: 'resultaten',
    },
    questions: {
        change: 'Kortingscode wijzigen?',
        delete: 'Kortingscode verwijderen?',
        make: 'Kortingscode maken?',
        stop: 'Kortingscode uitschakelen?',
        switchOn: 'Kortingscode weer aanzetten?',
    },
    retry: 'Opnieuw proberen',
    states: {
        active: 'Actief',
        expired: 'Verlopen',
        limit_reached: 'Limiet bereikt',
        off: 'Uitgeschakeld',
        planned: 'Gepland',
    },
    title: 'Kortingscodes',
    use: {
        empty: 'Deze code is nog niet gebruikt.',
        notOrdered: 'Nog geen bestelling',
        order: 'Bestelling {{number}}',
        states: {
            given_back: 'Teruggegeven',
            held: 'In wacht',
            used: 'Gebruikt',
        },
        title: 'Gebruik',
    },
    usedOf: '{{used}} van {{limit}}',
    welcome: 'Welkomstaanbieding',
};

export const couponPageTexts = {
    promotions: {
        domain: 'Kortingscodes',
    },
};

export const catalogue = {
    problems: {
        condition_circle: 'Deze keuzegroepen wachten op elkaar: {{names}}.',
        still_used: 'Dit wordt nog gebruikt door {{names}}.',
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

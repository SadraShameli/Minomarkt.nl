import { Weekday } from '@minomarkt/shared/values/order';

export const hours = {
    blocks: { groups: 'Openingstijden' },
    fields: {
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
    notices: {
        orders: 'Vallen er bestellingen buiten de nieuwe tijden? Dan zie je ze voordat je opslaat.',
    },
};

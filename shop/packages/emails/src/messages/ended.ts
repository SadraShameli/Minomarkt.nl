export interface EndedMessage {
    readonly instead: string;
    readonly name: string;
}

const ONLY_BY_RELEASE =
    'Er zijn geen plugins en geen WordPress meer. Een nieuwe versie komt alleen met een release van de winkel.';

const PICKUP_ONLY =
    'De winkel verstuurt niets, klanten halen af. "Klaar om op te halen" is het bericht voor dit moment.';

export const ENDED_MESSAGES: readonly EndedMessage[] = [
    {
        name: 'Beheer: WordPress-update mislukt',
        instead:
            'Een release die mislukt, zie je bij de release zelf en in de bewaking van de winkel.',
    },
    {
        name: 'Beheer: genoemd in een notitie',
        instead:
            'Dit waren notities van WordPress op een pagina. Die bestaan niet meer.',
    },
    {
        name: 'Beheer: WooCommerce-rapport klaar',
        instead:
            'Het dashboard meldt zelf wanneer een export klaar is. Rapporten download je meteen.',
    },
    {
        name: 'Beheer: WooCommerce-app aangemeld',
        instead:
            'De app stopt. Inloggen van medewerkers staat in het logboek, bestellingen staan in Telegram en het dashboard.',
    },
    {
        name: 'Beheer: afbeeldingen verkleind',
        instead:
            'Kleinere foto’s worden vanzelf gemaakt als iemand ze opent. Er is niets te melden.',
    },
    {
        name: 'Beheer: weekoverzicht van de e-mail',
        instead:
            'De pagina Status toont de verstuurde en mislukte berichten van de laatste 7 dagen. Blijft een bericht mislukken, dan krijg je een melding.',
    },
    { name: 'Beheer: plugins bijgewerkt', instead: ONLY_BY_RELEASE },
    { name: 'Beheer: plugin-update mislukt', instead: ONLY_BY_RELEASE },
    { name: 'Beheer: WordPress bijgewerkt', instead: ONLY_BY_RELEASE },
    { name: 'Verzending aangemaakt', instead: PICKUP_ONLY },
    {
        name: 'Verzending gewijzigd',
        instead:
            'De winkel verstuurt niets. Wordt een bestelling later klaar, dan krijgt de klant een sms als sms aan staat. Anders bel je de klant.',
    },
    { name: 'Verzending verwijderd', instead: PICKUP_ONLY },
];

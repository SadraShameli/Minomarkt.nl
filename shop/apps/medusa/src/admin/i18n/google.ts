import { GooglePermission } from '@minomarkt/shared/settings/google';

import {
    ConnectionOutcome,
    PermissionState,
} from '../../lib/google/permissions.ts';
import { GoogleDiet } from '../../workflows/google/menu-labels.ts';

const diets = {
    [GoogleDiet.GlutenFree]: 'Glutenvrij',
    [GoogleDiet.Halal]: 'Halal',
    [GoogleDiet.Vegan]: 'Veganistisch',
    [GoogleDiet.Vegetarian]: 'Vegetarisch',
} as const satisfies Readonly<Record<GoogleDiet, string>>;

const outcomes = {
    [ConnectionOutcome.Cancelled]:
        'Je hebt Google geen toestemming gegeven. Er is niets veranderd.',
    [ConnectionOutcome.Connected]: 'Google is verbonden.',
    [ConnectionOutcome.Failed]:
        'Verbinden met Google is niet gelukt. Controleer de OAuth-client-ID en het OAuth-clientgeheim en probeer het opnieuw.',
    [ConnectionOutcome.LinkUnknown]:
        'Deze aanmelding bij Google werkt niet meer. Druk opnieuw op de knop.',
} as const satisfies Readonly<Record<ConnectionOutcome, string>>;

const permissions = {
    [GooglePermission.BusinessProfile]: {
        name: 'Bedrijfsprofiel',
        use: 'Voor de menukaart en de cijfers van je profiel.',
    },
    [GooglePermission.Analytics]: {
        name: 'Analytics',
        use: 'Voor de bezoekcijfers.',
    },
    [GooglePermission.SearchConsole]: {
        name: 'Search Console',
        use: 'Voor de zoekcijfers.',
    },
    [GooglePermission.MerchantCenter]: {
        name: 'Merchant Center',
        use: 'Voor de gerechten bij Google Shopping.',
    },
} as const satisfies Readonly<
    Record<GooglePermission, { readonly name: string; readonly use: string }>
>;

const states = {
    [PermissionState.Ended]: 'Gestopt',
    [PermissionState.Missing]: 'Geen toestemming',
    [PermissionState.Never]: 'Nog niet verbonden',
    [PermissionState.Works]: 'Werkt',
} as const satisfies Readonly<Record<PermissionState, string>>;

export const google = {
    connection: {
        again: 'Verbind Google opnieuw',
        connect: 'Verbind Google',
        copy: 'Kopieer het terugkeeradres',
        failed: 'De verbinding met Google kan nu niet worden gelezen. Ververs de pagina.',
        notStarted:
            'Google kan nu niet worden geopend. Probeer het zo nog eens.',
        returnAddress: 'Terugkeeradres',
        returnAddressUse:
            'Vul dit adres bij Google in als omleidings-URI van de OAuth-client-ID.',
        title: 'Verbinding',
    },
    diets,
    help: {
        ended: 'De verbinding met Google is gestopt. Verbind Google opnieuw. De rest van de winkel werkt gewoon door.',
        missing:
            'Nog geen toestemming voor: {{names}}. Verbind Google opnieuw en vink alles aan. Wat wel werkt, blijft werken.',
        never: 'Druk op de knop en geef in het venster van Google overal toestemming voor.',
        noClient:
            'Vul eerst de OAuth-client-ID en het OAuth-clientgeheim in en sla ze op.',
    },
    menu: {
        again: 'Maak het voorbeeld opnieuw',
        choices_one: '{{count}} keuze met een eigen prijs',
        choices_other: '{{count}} keuzes met een eigen prijs',
        dishes_one: '{{count}} gerecht',
        dishes_other: '{{count}} gerechten',
        failed: 'Het voorbeeld kan nu niet worden gemaakt. Probeer het zo nog eens.',
        show: 'Bekijk het voorbeeld',
        spicy: 'Pittig',
        title: 'Menukaart op Google',
        use: 'Bekijk wat er naar Google zou gaan. Er wordt niets verstuurd.',
    },
    outcomes,
    permissions,
    states,
};

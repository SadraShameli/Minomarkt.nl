import {
    PointsExpiry,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';

export const points = {
    blocks: {
        earning: 'Punten verdienen',
        expiry: 'Vervaldatum',
        general: 'Algemeen',
        spending: 'Punten inwisselen',
    },
    fields: {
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
    notices: {
        onlyNew:
            'Een wijziging telt voor nieuwe bestellingen. Bestellingen die er al zijn veranderen niet.',
    },
};

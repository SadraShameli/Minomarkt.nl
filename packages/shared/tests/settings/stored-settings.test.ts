import { Settings } from '@minomarkt/shared/settings/groups';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { expect, it } from 'vitest';

const FIRST_SAVED = {
    [SettingGroup.Company]: {
        address: {
            city: 'Voorbeeldstad',
            postcode: '1234 AB',
            street: 'Voorbeeldstraat 1',
        },
        socials: [
            {
                icon: null,
                name: 'Voorbeeld',
                url: 'https://social.example.test/voorbeeld',
            },
        ],
    },
    [SettingGroup.Hours]: {
        groups: [
            {
                days: [
                    {
                        closed: false,
                        closes: '21:00',
                        day: 'monday',
                        opens: '12:00',
                    },
                ],
                isPickup: true,
                name: 'Afhalen',
            },
        ],
    },
    [SettingGroup.Keys]: {
        googleMapsPlaceId: 'invented-place',
        googleMapsPlaceName: 'Verzonnen grill',
    },
    [SettingGroup.Messages]: { chatAlerts: { order_due: false }, kinds: {} },
    [SettingGroup.Ordering]: { payMethods: ['ideal'], waysToPay: ['online'] },
    [SettingGroup.Points]: { earnRate: 2 },
    [SettingGroup.Printing]: { paper: 'a4' },
    [SettingGroup.Telegram]: { bots: [{ id: 'winkel' }] },
} as const;

it.each(Object.entries(FIRST_SAVED))(
    'opens the first saved settings of %s, with a start value for the rest',
    (group, content) => {
        const { data, error } =
            Settings[group as SettingGroup].safeParse(content);
        expect(error).toBeUndefined();
        expect(data).toMatchObject(content);
    },
);

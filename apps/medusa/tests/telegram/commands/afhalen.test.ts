import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import { PointsSettings } from '@minomarkt/shared/settings/points';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import afhalen from '~/telegram/commands/afhalen';
import type { ShopContext } from '~/telegram/context';
import { toText } from '~/telegram/screen-text';
import { readPickupDay } from '~/workflows/staff-orders/read/pickup-days';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async (group: string) =>
        group === SettingGroup.Pickup
            ? PickupSettings.parse({ daysAhead: 7 })
            : PointsSettings.parse({}),
}));
vi.mock('~/workflows/staff-orders/read/pickup-days', () => ({
    readClosings: async () => [],
    readPickupDay: vi.fn(),
}));

const TODAY = '2027-01-09';
const scope = {} as MedusaContainer;

function contextWith(words: string): ShopContext {
    return {
        shop: {
            asked: { kind: 'command', name: 'afhalen', words },
            person: { id: 'staff_1', name: 'Eva', role: Role.Staff },
            scope,
        },
    } as ShopContext;
}

async function send(words: string): Promise<string> {
    const screen = await afhalen.command?.open(contextWith(words));
    return screen ? toText(screen) : '';
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({
        now: new Date(`${TODAY}T10:00:00Z`),
        toFake: ['Date'],
    });
    vi.mocked(readPickupDay).mockImplementation(async (_scope, day) => ({
        closed: false,
        closes: '21:00',
        closing: null,
        day,
        opens: '12:00',
        times: [],
    }));
});

afterEach(() => {
    vi.useRealTimers();
});

describe('/afhalen', () => {
    it.each([
        ['', TODAY],
        ['vandaag', TODAY],
        ['morgen', '2027-01-10'],
        ['15-1', '2027-01-15'],
    ])('after "%s" shows that day without a notice', async (words, day) => {
        expect(await send(words)).not.toContain('Je ziet');
        expect(readPickupDay).toHaveBeenCalledExactlyOnceWith(scope, day);
    });

    it.each([
        ['ooit', 'Ik begrijp de datum ‘ooit’ niet. Je ziet vandaag.'],
        [
            '16-1',
            'Klanten kunnen niet bestellen voor 16 jan 2027. Je ziet vandaag.',
        ],
        [
            '8-1-2027',
            'Klanten kunnen niet bestellen voor 8 jan 2027. Je ziet vandaag.',
        ],
    ])('after "%s" says why it shows today', async (words, notice) => {
        const text = await send(words);
        expect(readPickupDay).toHaveBeenCalledExactlyOnceWith(scope, TODAY);
        expect(text.indexOf(notice)).toBeGreaterThan(-1);
        expect(text.indexOf(notice)).toBeLessThan(text.indexOf('9 jan 2027'));
    });

    it('says it for an old button too', async () => {
        const screen = await afhalen.screens
            ?.find(({ code }) => code === ScreenCode.PickupDay)
            ?.open(contextWith(''), { page: 1, subject: '2027-01-08' });
        expect(screen && toText(screen)).toContain(
            'Klanten kunnen niet bestellen voor 8 jan 2027.',
        );
    });
});

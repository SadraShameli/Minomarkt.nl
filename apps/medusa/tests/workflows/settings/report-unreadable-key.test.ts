import type { MedusaContainer } from '@medusajs/framework/types';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { OutsideService } from '@minomarkt/shared/mode';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, expect, it, vi } from 'vitest';

import { reportUnreadableKey } from '~/workflows/settings/report-unreadable-key';

interface Raised {
    readonly kind: string;
    readonly subject: { readonly id: string };
    readonly values: object;
}

const { raised } = vi.hoisted(() => ({ raised: [] as Raised[] }));

vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({
        run: async ({ input }: { input: Raised }) => {
            raised.push(input);
        },
    }),
}));

beforeEach(() => {
    raised.length = 0;
});

it.each([
    [OutsideService.Mail, 'lettermint'],
    [OutsideService.Sms, 'bird'],
    [OutsideService.AddressLookup, 'postcode'],
    [OutsideService.Statistics, 'google'],
])('names the service behind the key of %s', async (service, name) => {
    await reportUnreadableKey({} as MedusaContainer, {
        day: '2027-01-09',
        service,
    });
    expect(raised[0]?.subject.id).toBe(`${name}:2027-01-09`);
    const values = { ...raised[0]?.values, alert: AlertKind.KeysUnreadable };
    expect(ALERT_VALUES[AlertKind.KeysUnreadable].parse(values)).toMatchObject({
        fault: 'unreadable',
        service: name,
    });
});

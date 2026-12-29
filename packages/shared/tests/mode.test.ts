import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    mayLeave,
    OutsideService,
    readMode,
    searchPrefix,
    ShopMode,
} from '../src/mode.ts';

const RECEIVERS = 'staff@example.test, +31600000000,-1000000000001';

type Case = readonly [
    service: OutsideService,
    receiver: string | undefined,
    leaves: boolean,
];

const services = Object.values(OutsideService);

const testCases: readonly Case[] = [
    [OutsideService.Mollie, 'test_invented', true],
    [OutsideService.Mollie, 'live_invented', false],
    [OutsideService.Mollie, undefined, false],
    [OutsideService.Mail, 'staff@example.test', true],
    [OutsideService.Mail, ' Staff@Example.test ', true],
    [OutsideService.Mail, 'customer@example.test', false],
    [OutsideService.Mail, undefined, false],
    [OutsideService.Sms, '+31600000000', true],
    [OutsideService.Sms, '+31600000001', false],
    [OutsideService.Sms, undefined, false],
    [OutsideService.Telegram, '-1000000000001', true],
    [OutsideService.Telegram, '-1000000000002', false],
    [OutsideService.Telegram, undefined, false],
    [OutsideService.Google, undefined, false],
    [OutsideService.Brevo, undefined, false],
    [OutsideService.MerchantCenter, undefined, false],
    [OutsideService.Statistics, undefined, false],
    [OutsideService.Algolia, 'minomarkt_test_site_v1', true],
    [OutsideService.Algolia, 'minomarkt_live_site_v1', false],
    [OutsideService.Algolia, undefined, false],
    [OutsideService.SearchEngines, undefined, false],
    [OutsideService.KeyCheck, undefined, true],
    [OutsideService.GoogleSignIn, undefined, true],
    [OutsideService.AddressLookup, undefined, true],
    [OutsideService.HumanCheck, undefined, true],
    [OutsideService.ErrorReports, undefined, false],
    [OutsideService.ErrorReports, 'http://a@127.0.0.1/1', false],
];

beforeEach(() => {
    vi.stubEnv('TEST_RECEIVERS', RECEIVERS);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('readMode', () => {
    it.each(Object.values(ShopMode))('reads %s', (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        expect(readMode()).toBe(mode);
    });

    it.each([undefined, ''])('is test for %j', (value) => {
        vi.stubEnv('SHOP_MODE', value);
        expect(readMode()).toBe(ShopMode.Test);
    });

    it.each(['production', 'LIVE', 'live '])('refuses %j', (value) => {
        vi.stubEnv('SHOP_MODE', value);
        expect(() => readMode()).toThrow('SHOP_MODE');
        expect(() => mayLeave(OutsideService.KeyCheck)).toThrow('SHOP_MODE');
    });
});

describe('mayLeave in local', () => {
    it.each(services)('keeps %s on the computer', (service) => {
        vi.stubEnv('SHOP_MODE', ShopMode.Local);
        expect(mayLeave(service)).toBe(false);
        expect(mayLeave(service, 'staff@example.test')).toBe(false);
        expect(mayLeave(service, 'test_invented')).toBe(false);
    });

    it.each([
        ['http://invented@127.0.0.1:4400/1', true],
        ['http://invented@localhost:4400/1', true],
        ['https://invented@errors.example.test/1', false],
        ['https://localhost@errors.example.test/1', false],
    ])('sends reports to %s: %s', (receiver, leaves) => {
        vi.stubEnv('SHOP_MODE', ShopMode.Local);
        expect(mayLeave(OutsideService.ErrorReports, receiver)).toBe(leaves);
    });
});

describe.each([ShopMode.Test, undefined])(
    'mayLeave with the mode %s',
    (mode) => {
        it.each(testCases)(
            'answers for %s to %s: %s',
            (service, receiver, leaves) => {
                vi.stubEnv('SHOP_MODE', mode);
                expect(mayLeave(service, receiver)).toBe(leaves);
            },
        );

        it('has a case for every service', () => {
            expect(new Set(testCases.map(([service]) => service))).toEqual(
                new Set(services),
            );
        });

        it.each([undefined, '', ' , '])(
            'sends to nobody when the receivers are %s',
            (receivers) => {
                vi.stubEnv('SHOP_MODE', mode);
                vi.stubEnv('TEST_RECEIVERS', receivers);
                expect(
                    mayLeave(OutsideService.Mail, 'staff@example.test'),
                ).toBe(false);
                expect(mayLeave(OutsideService.Mail, '')).toBe(false);
            },
        );
    },
);

describe('mayLeave in live', () => {
    it.each(services)('lets %s out', (service) => {
        vi.stubEnv('SHOP_MODE', ShopMode.Live);
        expect(mayLeave(service)).toBe(true);
        expect(mayLeave(service, 'customer@example.test')).toBe(true);
    });

    it('uses the live key of Mollie', () => {
        vi.stubEnv('SHOP_MODE', ShopMode.Live);
        expect(mayLeave(OutsideService.Mollie, 'live_invented')).toBe(true);
    });
});

it('names the lists at Algolia as the keys of the shop allow', () => {
    expect(searchPrefix(ShopMode.Live)).toBe('minomarkt_live');
});

import { visitorOf } from '@minomarkt/observability/visitor';
import { LimitName } from '@minomarkt/shared/limits';
import { describe, expect, it } from 'vitest';

describe('a visitor of a limit against guessing', () => {
    it.each([
        ['192.0.2.1', '192.0.2.1'],
        ['::ffff:192.0.2.1', '192.0.2.1'],
        ['::FFFF:c000:0201', '192.0.2.1'],
        ['2001:db8:1:2:3:4:5:6', '2001:db8:1::'],
        ['2001:0db8:0001:ffff::1', '2001:db8:1::'],
        ['2001:db8::1', '2001:db8:0::'],
        ['fe80::1%eth0', 'fe80:0:0::'],
        ['::1', '0:0:0::'],
    ])('reads %s as %s', (address, visitor) => {
        expect(visitorOf(address, LimitName.LoginIp)).toBe(visitor);
    });

    it.each(['', 'unknown', '192.0.2.1, 192.0.2.2', '192.0.2.256', '1:2:3'])(
        'knows no visitor in "%s"',
        (address) => {
            expect(visitorOf(address, LimitName.LoginIp)).toBeNull();
        },
    );
});

describe('a visitor of a limit on shopping', () => {
    it.each([
        ['192.0.2.1', '192.0.2.1'],
        ['2001:db8:1:2:3:4:5:6', '2001:db8:1:0::'],
        ['2001:db8:1:2ff::1', '2001:db8:1:200::'],
        ['2001:db8:1:201::1', '2001:db8:1:200::'],
        ['2001:db8:1:300::1', '2001:db8:1:300::'],
    ])('reads %s as %s', (address, visitor) => {
        expect(visitorOf(address, LimitName.CheckoutSubmit)).toBe(visitor);
    });
});

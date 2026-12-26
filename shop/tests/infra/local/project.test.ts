import { describe, expect, it } from 'vitest';

import { type Network, subnetFor } from '../../../infra/local/project.ts';

const PROJECT = 'shop-verzonnen';
const SMALL = /^10\.213\.\d{1,3}\.\d{1,3}\/28$/;

function network(name: string, ...subnets: readonly string[]): Network {
    return {
        IPAM: { Config: subnets.map((Subnet) => ({ Subnet })) },
        Name: name,
    };
}

describe('the range of a local shop', () => {
    it('is small, and the same every time', () => {
        const subnet = subnetFor(PROJECT, []);
        expect(subnet).toMatch(SMALL);
        expect(subnetFor(PROJECT, [])).toBe(subnet);
        expect(subnetFor('shop-ander', [])).not.toBe(subnet);
    });

    it('is another one when somebody has it, also inside a larger one', () => {
        const subnet = subnetFor(PROJECT, []);
        const [, , third] = subnet.split('.');
        const other = subnetFor(PROJECT, [network('ander_default', subnet)]);
        expect(other).toMatch(SMALL);
        expect(other).not.toBe(subnet);
        const further = subnetFor(PROJECT, [
            network('ander_default', `10.213.${third}.0/24`),
        ]);
        expect(further.split('.')[2]).not.toBe(third);
    });

    it('stays the one the shop has', () => {
        const own = network(`${PROJECT}_default`, '10.213.7.0/28', 'fd00::/64');
        expect(subnetFor(PROJECT, [own])).toBe('10.213.7.0/28');
    });

    it('takes the place of a large one of the shop itself', () => {
        const own = network(`${PROJECT}_default`, '172.28.0.0/16');
        expect(subnetFor(PROJECT, [own])).toMatch(SMALL);
    });

    it('passes networks without a range', () => {
        const host = { IPAM: { Config: null }, Name: 'host' };
        expect(subnetFor(PROJECT, [host])).toMatch(SMALL);
    });
});

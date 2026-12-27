import { isIP } from 'node:net';

import {
    type LimitName,
    LIMITS,
    WithoutCounter,
} from '@minomarkt/shared/limits';

const IPV6_GROUPS = 8;
const GROUPS_OF_ONE_PERSON = 3;
const HIGH_HALF = 0xff_00;
const IPV4_IN_IPV6 = '0:0:0:0:0:ffff';

function groupsOf(address: string): readonly string[] {
    const [withoutZone = ''] = address.split('%', 1);
    const short = new URL(`http://[${withoutZone}]`).hostname.slice(1, -1);
    const [start = [], end = []] = short
        .split('::')
        .map((half) => half.split(':').filter((group) => group !== ''));
    const zeros = IPV6_GROUPS - start.length - end.length;
    return [...start, ...Array.from({ length: zeros }, () => '0'), ...end];
}

function ipv4Of(groups: readonly string[]): string {
    return groups
        .map((group) => Number.parseInt(group, 16))
        .flatMap((group) => [group >> 8, group & 255])
        .join('.');
}

function networkOf(groups: readonly string[], name: LimitName): string {
    const person = groups.slice(0, GROUPS_OF_ONE_PERSON);
    if (LIMITS[name].withoutCounter === WithoutCounter.Refuse) {
        return `${person.join(':')}::`;
    }
    const next = Number.parseInt(groups[GROUPS_OF_ONE_PERSON] ?? '0', 16);
    return `${[...person, (next & HIGH_HALF).toString(16)].join(':')}::`;
}

export function visitorOf(address: string, name: LimitName): string | null {
    const version = isIP(address);
    if (version === 0) {
        return null;
    }
    if (version === 4) {
        return address;
    }
    const groups = groupsOf(address);
    return groups.slice(0, 6).join(':') === IPV4_IN_IPV6
        ? ipv4Of(groups.slice(6))
        : networkOf(groups, name);
}

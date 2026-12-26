import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

import type { MedusaRequest } from '@medusajs/framework/http';

import { readEnvironment } from '../../environment.ts';

const STAFF_ADDRESS = /^\/(?:admin|auth)\//;

const IPV6_GROUPS = 8;
const VISITOR_GROUPS = 4;
const IPV4_IN_IPV6 = '0:0:0:0:0:ffff';

let siteKey: Buffer | undefined;

function fingerprint(value: string): Buffer {
    return createHash('sha256').update(value).digest();
}

export function hasSiteKey(request: MedusaRequest): boolean {
    const given = request.get('x-site-key');
    if (given === undefined) {
        return false;
    }
    siteKey ??= fingerprint(readEnvironment().SITE_KEY);
    return timingSafeEqual(fingerprint(given), siteKey);
}

function groupsOf(address: string): readonly string[] {
    const [withoutZone = ''] = address.split('%');
    const short = new URL(`http://[${withoutZone}]`).hostname.slice(1, -1);
    const [start = [], end = []] = short
        .split('::')
        .map((half) => half.split(':').filter((group) => group !== ''));
    const zeros = IPV6_GROUPS - start.length - end.length;
    return [...start, ...Array<string>(zeros).fill('0'), ...end];
}

function ipv4Of(groups: readonly string[]): string {
    return groups
        .map((group) => Number.parseInt(group, 16))
        .flatMap((group) => [group >> 8, group & 255])
        .join('.');
}

export function visitorOf(address: string): string | null {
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
        : `${groups.slice(0, VISITOR_GROUPS).join(':')}::`;
}

export function readVisitor(
    request: MedusaRequest,
    address: string,
): string | null {
    if (hasSiteKey(request)) {
        return visitorOf(request.get('x-visitor-ip') ?? '');
    }
    return STAFF_ADDRESS.test(address) ? visitorOf(request.ip ?? '') : null;
}

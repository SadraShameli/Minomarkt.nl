import { BlockList, isIP } from 'node:net';

const CLOUDFLARE_RANGES = [
    '173.245.48.0/20',
    '103.21.244.0/22',
    '103.22.200.0/22',
    '103.31.4.0/22',
    '141.101.64.0/18',
    '108.162.192.0/18',
    '190.93.240.0/20',
    '188.114.96.0/20',
    '197.234.240.0/22',
    '198.41.128.0/17',
    '162.158.0.0/15',
    '104.16.0.0/13',
    '104.24.0.0/14',
    '172.64.0.0/13',
    '131.0.72.0/22',
    '2400:cb00::/32',
    '2606:4700::/32',
    '2803:f800::/32',
    '2405:b500::/32',
    '2405:8100::/32',
    '2a06:98c0::/29',
    '2c0f:f248::/32',
] as const;

function familyOf(address: string): 'ipv4' | 'ipv6' {
    return isIP(address) === 6 ? 'ipv6' : 'ipv4';
}

const cloudflare = new BlockList();
for (const range of CLOUDFLARE_RANGES) {
    const [network = '', bits] = range.split('/');
    cloudflare.addSubnet(network, Number(bits), familyOf(network));
}

function isCloudflare(address: string): boolean {
    return cloudflare.check(address, familyOf(address));
}

export function visitorAddress(forwarded?: null | string): null | string {
    const named = forwarded?.split(',').map((part) => part.trim()) ?? [];
    const last = named.at(-1) ?? '';
    const before = named.at(-2) ?? '';
    if (isCloudflare(last) && isIP(before) !== 0) {
        return before;
    }
    return last === '' ? null : last;
}

export function isTrustedHop(address: string, hop: number): boolean {
    return hop === 0 || (hop === 1 && isCloudflare(address));
}

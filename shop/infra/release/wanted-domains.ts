import {
    type Address,
    type Application,
    CERTIFICATE_SETTING,
} from './applications.ts';
import { ReleaseProblem } from './dokploy.ts';

export type Given = Readonly<Record<string, string | undefined>>;

export function readGiven(given: Given, name: string): string {
    const value = given[name];
    if (!value) {
        throw new ReleaseProblem(`The setting ${name} is missing in Dokploy`);
    }
    return value;
}

export function hostOf(
    given: Given,
    { host, prefix = '' }: Pick<Address, 'host' | 'prefix'>,
): string {
    const address = readGiven(given, host);
    if (!URL.canParse(address)) {
        throw new ReleaseProblem(`The setting ${host} is not an address`);
    }
    return `${prefix}${new URL(address).hostname}`;
}

export function wantedDomains(given: Given, { addresses }: Application) {
    return addresses.flatMap((address) =>
        address.paths.map((path) => ({
            certificateType: 'custom',
            customCertResolver: readGiven(given, CERTIFICATE_SETTING),
            host: hostOf(given, address),
            https: true,
            middlewares: address.middlewares ?? [],
            path,
            port: address.port,
        })),
    );
}

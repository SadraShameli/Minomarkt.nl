import { KeyFault } from '~/modules/system/settings/row';
import { fingerprintOfClient } from '~/lib/google/connection';

export const pretendEnvironment = {
    DASHBOARD_ADDRESS: 'https://dashboard.example.test',
};

export const CLIENT = { clientId: 'client', clientSecret: 'secret' };

export function settingsOf(given: readonly string[], fingerprint?: string) {
    return {
        clientId: CLIENT.clientId,
        permissions: {
            fingerprint: fingerprint ?? fingerprintOfClient(CLIENT),
            given,
        },
    };
}

export function keysOf(keys: Readonly<Record<string, string>>) {
    return async (_group: string, name: string) => {
        const value = keys[name];
        return value === undefined
            ? { ok: false, reason: KeyFault.Missing }
            : { ok: true, value };
    };
}

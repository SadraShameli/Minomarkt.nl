import { createHash } from 'node:crypto';

import { logger } from '@medusajs/framework/logger';
import type { MedusaContainer } from '@medusajs/framework/types';
import { KeyedService, type KeyFault } from '@minomarkt/emails/lib/alerts';
import {
    GooglePermission,
    GoogleSettings,
} from '@minomarkt/shared/settings/google';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readEnvironment } from '../../environment.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type {
    SettingResult,
    SystemService,
} from '../../modules/system/service.ts';
import { encryptKeys } from '../../modules/system/settings/change.ts';
import {
    forgetSettings,
    readKey,
    readSettings,
} from '../../modules/system/settings/read.ts';
import {
    type KeyAnswer,
    KeyFault as StoredKeyFault,
} from '../../modules/system/settings/row.ts';
import { describeError } from '../describe-error.ts';
import { GoogleAction, GoogleFault, throwGoogleFault } from './errors.ts';
import {
    type GoogleConnectionState,
    PermissionState,
} from './permissions.ts';

const RETURN_PATH = '/admin/shop/google/callback';

export interface GoogleAccount {
    readonly clientId: string;
    readonly clientSecret: string;
}

export interface OpenedConnection extends GoogleAccount {
    readonly refreshToken: string;
}

export interface GivenConnection {
    readonly fingerprint: string;
    readonly given: readonly GooglePermission[];
    readonly person: string;
    readonly refreshToken: string;
}

type Permissions = GoogleSettings['permissions'];

export function returnAddress(): string {
    return new URL(RETURN_PATH, readEnvironment().DASHBOARD_ADDRESS).href;
}

export function fingerprintOfClient({
    clientId,
    clientSecret,
}: GoogleAccount): string {
    return createHash('sha256')
        .update(JSON.stringify([clientId, clientSecret, returnAddress()]))
        .digest('hex');
}

function requireValue(answer: KeyAnswer, missing: GoogleFault): string {
    if (answer.ok) {
        return answer.value;
    }
    return throwGoogleFault(
        GoogleAction.SignIn,
        answer.reason === StoredKeyFault.Unreadable
            ? GoogleFault.Unreadable
            : missing,
    );
}

export async function readAccount(): Promise<GoogleAccount> {
    const { clientId } = await readSettings(SettingGroup.Google, {
        fresh: true,
    });
    const secret = await readKey(SettingGroup.Google, 'clientSecret');
    const clientSecret = requireValue(secret, GoogleFault.ClientMissing);
    return clientId === ''
        ? throwGoogleFault(GoogleAction.SignIn, GoogleFault.ClientMissing)
        : { clientId, clientSecret };
}

export async function openConnection(
    permission: GooglePermission,
): Promise<OpenedConnection> {
    const account = await readAccount();
    const { permissions } = await readSettings(SettingGroup.Google);
    const { fingerprint, given } = permissions;
    if (fingerprint === '') {
        throwGoogleFault(GoogleAction.SignIn, GoogleFault.NotConnected);
    }
    if (fingerprint !== fingerprintOfClient(account)) {
        throwGoogleFault(GoogleAction.SignIn, GoogleFault.ClientChanged);
    }
    if (given.length === 0) {
        throwGoogleFault(GoogleAction.SignIn, GoogleFault.Ended);
    }
    if (!given.includes(permission)) {
        throwGoogleFault(GoogleAction.SignIn, GoogleFault.PermissionMissing);
    }
    const token = await readKey(SettingGroup.Google, 'refreshToken');
    return {
        ...account,
        refreshToken: requireValue(token, GoogleFault.Ended),
    };
}

function stateOf(
    permission: GooglePermission,
    { fingerprint, given }: Permissions,
    current: string | null,
): PermissionState {
    if (fingerprint === '') {
        return PermissionState.Never;
    }
    if (given.length === 0 || fingerprint !== current) {
        return PermissionState.Ended;
    }
    return given.includes(permission)
        ? PermissionState.Works
        : PermissionState.Missing;
}

export async function connectionState(): Promise<GoogleConnectionState> {
    const { clientId, permissions } = await readSettings(
        SettingGroup.Google,
        { fresh: true },
    );
    const secret = await readKey(SettingGroup.Google, 'clientSecret');
    const token = await readKey(SettingGroup.Google, 'refreshToken');
    const current =
        secret.ok && token.ok
            ? fingerprintOfClient({ clientId, clientSecret: secret.value })
            : null;
    const read = (permission: GooglePermission): PermissionState =>
        stateOf(permission, permissions, current);
    return {
        hasClient: clientId !== '' && secret.ok,
        permissions: {
            [GooglePermission.BusinessProfile]: read(
                GooglePermission.BusinessProfile,
            ),
            [GooglePermission.Analytics]: read(GooglePermission.Analytics),
            [GooglePermission.SearchConsole]: read(
                GooglePermission.SearchConsole,
            ),
            [GooglePermission.MerchantCenter]: read(
                GooglePermission.MerchantCenter,
            ),
        },
        returnAddress: returnAddress(),
    };
}

export async function saveConnection(
    system: SystemService,
    { fingerprint, given, person, refreshToken }: GivenConnection,
): Promise<SettingResult> {
    const result = await system.changeSetting({
        change: (stored) => ({
            ...stored,
            permissions: { fingerprint, given },
        }),
        encryptedKeys: encryptKeys({ refreshToken }),
        group: SettingGroup.Google,
        person,
    });
    forgetSettings(SettingGroup.Google);
    return result;
}

async function readScope(): Promise<MedusaContainer> {
    const { container } = await import('@medusajs/framework');
    return container;
}

export async function endConnection(refreshToken: string): Promise<void> {
    const current = await readKey(SettingGroup.Google, 'refreshToken');
    if (!current.ok || current.value !== refreshToken) {
        return;
    }
    const system = (await readScope()).resolve<SystemService>(SYSTEM_MODULE);
    await system.changeSetting({
        change: (stored) => {
            const { permissions } = GoogleSettings.parse(stored);
            return { ...stored, permissions: { ...permissions, given: [] } };
        },
        group: SettingGroup.Google,
        person: null,
    });
    forgetSettings(SettingGroup.Google);
}

async function nameOfConnection(): Promise<string> {
    const token = await readKey(SettingGroup.Google, 'refreshToken');
    return createHash('sha256')
        .update(token.ok ? token.value : '')
        .digest('hex');
}

export async function reportConnection(fault: KeyFault): Promise<void> {
    const service = KeyedService.Google;
    try {
        const { raiseAlertAlone } = await import(
            '../../workflows/messages/raise-alert.ts'
        );
        await raiseAlertAlone(await readScope()).run({
            input: {
                kind: AlertKind.KeysUnreadable,
                subject: {
                    event: `${fault}:${await nameOfConnection()}`,
                    id: service,
                    type: 'service',
                },
                values: { fault, service },
            },
        });
    } catch (error) {
        logger.error(
            `The alert about Google was not queued: ${describeError(error)}`,
        );
    }
}

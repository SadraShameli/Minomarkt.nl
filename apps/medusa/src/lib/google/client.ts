import { KeyFault } from '@minomarkt/emails/lib/alerts';
import { mayLeave, type OutsideService } from '@minomarkt/shared/mode';
import type { GooglePermission } from '@minomarkt/shared/settings/google';
import { OAuth2Client } from 'google-auth-library';
import type * as z from 'zod';

import { readEnvironment } from '~/environment';

import {
    endConnection,
    fingerprintOfClient,
    type GoogleAccount,
    openConnection,
    type OpenedConnection,
    reportConnection,
    returnAddress,
} from './connection';
import {
    asGoogleFault,
    GoogleAction,
    GoogleFault,
    readGoogleFault,
    throwGoogleFault,
} from './errors';
import { serviceOf } from './permissions';

const LONGEST_WAIT_MS = 30_000;

type GoogleRequest = Parameters<OAuth2Client['request']>[0];

export interface GoogleCall<Shape extends z.ZodType> extends GoogleRequest {
    readonly action: string;
    readonly shape: Shape;
    readonly url: string;
}

interface KeptClient {
    readonly client: OAuth2Client;
    readonly fingerprint: string;
    readonly refreshToken: string;
}

let kept: KeptClient | null = null;

export function requireLeave(service: OutsideService, action: string): void {
    if (!readEnvironment().GOOGLE_API_ROOT && !mayLeave(service)) {
        throwGoogleFault(action, GoogleFault.HeldBack);
    }
}

function atRoot(root: string, asked: Request): Request {
    return new Request(
        asked.url.replace('https:/', () => root),
        asked,
    );
}

export function makeClient(account: GoogleAccount): OAuth2Client {
    const { GOOGLE_API_ROOT: root } = readEnvironment();
    return new OAuth2Client({
        ...account,
        ...(root !== undefined && {
            endpoints: {
                oauth2AuthBaseUrl: `${root}/accounts.google.com/o/oauth2/v2/auth`,
            },
        }),
        redirectUri: returnAddress(),
        transporterOptions: {
            fetchImplementation: (input, init) =>
                root === undefined
                    ? fetch(input, init)
                    : fetch(atRoot(root, new Request(input, init))),
            retryConfig: { retry: 0 },
            timeout: LONGEST_WAIT_MS,
        },
    });
}

function clientFor(connection: OpenedConnection): OAuth2Client {
    const { refreshToken } = connection;
    const fingerprint = fingerprintOfClient(connection);
    if (
        kept?.fingerprint !== fingerprint ||
        kept.refreshToken !== refreshToken
    ) {
        const client = makeClient(connection);
        client.setCredentials({ refresh_token: refreshToken });
        kept = { client, fingerprint, refreshToken };
    }
    return kept.client;
}

async function signIn(
    client: OAuth2Client,
    refreshToken: string,
): Promise<void> {
    try {
        await client.getAccessToken();
    } catch (error) {
        const fault = asGoogleFault(GoogleAction.SignIn, error);
        if (fault.fault === GoogleFault.Ended) {
            await endConnection(refreshToken);
        }
        throw fault;
    }
}

const ALERTS: Readonly<Partial<Record<GoogleFault, KeyFault>>> = {
    [GoogleFault.ClientChanged]: KeyFault.PermissionGone,
    [GoogleFault.ClientRefused]: KeyFault.Refused,
    [GoogleFault.Ended]: KeyFault.PermissionGone,
};

export async function googleClient(
    permission: GooglePermission,
): Promise<OAuth2Client> {
    requireLeave(serviceOf(permission), GoogleAction.SignIn);
    try {
        const connection = await openConnection(permission);
        const client = clientFor(connection);
        await signIn(client, connection.refreshToken);
        return client;
    } catch (error) {
        const fault = readGoogleFault(error)?.fault;
        const alert = fault === undefined ? undefined : ALERTS[fault];
        if (alert !== undefined) {
            await reportConnection(alert);
        }
        throw error;
    }
}

export async function askGoogle<Shape extends z.ZodType>(
    client: OAuth2Client,
    { action, shape, ...request }: GoogleCall<Shape>,
): Promise<z.output<Shape>> {
    let answer: { readonly data: unknown; readonly status: number };
    try {
        answer = await client.request<unknown>(request);
    } catch (error) {
        throw asGoogleFault(action, error);
    }
    const body = shape.safeParse(answer.data);
    return body.success
        ? body.data
        : throwGoogleFault(action, GoogleFault.WrongAnswer, answer.status);
}

import * as z from 'zod';

const FAULT_NAME = 'GoogleFault';
const ENDED_TOKEN = 'invalid_grant';
const WRONG_CLIENTS: ReadonlySet<string> = new Set([
    'invalid_client',
    'unauthorized_client',
]);
const REQUEST_TIMEOUT = 408;
const TOO_MANY = 429;
const FIRST_SERVER_FAULT = 500;

export const GoogleFault = {
    Busy: 'busy',
    ClientChanged: 'client_changed',
    ClientMissing: 'client_missing',
    ClientRefused: 'client_refused',
    Ended: 'ended',
    HeldBack: 'held_back',
    NoAnswer: 'no_answer',
    NotConnected: 'not_connected',
    PermissionMissing: 'permission_missing',
    Refused: 'refused',
    Unreadable: 'unreadable',
    WrongAnswer: 'wrong_answer',
} as const;

export type GoogleFault = (typeof GoogleFault)[keyof typeof GoogleFault];

const WITHOUT_CONNECTION: ReadonlySet<GoogleFault> = new Set([
    GoogleFault.ClientChanged,
    GoogleFault.ClientMissing,
    GoogleFault.ClientRefused,
    GoogleFault.Ended,
    GoogleFault.HeldBack,
    GoogleFault.NotConnected,
    GoogleFault.PermissionMissing,
    GoogleFault.Unreadable,
]);

export const GoogleAction = {
    Connect: 'connect',
    FindSource: 'find_source',
    MakeSource: 'make_source',
    ReadLocation: 'read_location',
    ReadMenu: 'read_menu',
    ReadProducts: 'read_products',
    RemoveProduct: 'remove_product',
    SendMenu: 'send_menu',
    SendProduct: 'send_product',
    SignIn: 'sign_in',
} as const;

export type GoogleAction = (typeof GoogleAction)[keyof typeof GoogleAction];

const ThrownFault = z.object({
    action: z.string(),
    fault: z.enum(GoogleFault),
    name: z.literal(FAULT_NAME),
    status: z.number().nullable(),
});

export type ThrownFault = z.infer<typeof ThrownFault>;

const Answered = z.union([
    z
        .object({
            response: z.object({
                data: z.unknown().optional(),
                status: z.number(),
            }),
        })
        .transform(({ response: { data, status } }) => ({ data, status })),
    z
        .object({ httpStatusCode: z.number() })
        .transform(({ httpStatusCode }) => ({
            data: null,
            status: httpStatusCode,
        })),
]);

const TokenRefusal = z.object({ error: z.string() });

function makeGoogleFault(
    action: string,
    fault: GoogleFault,
    status: number | null,
): Error & ThrownFault {
    return Object.assign(
        new Error(`Google: ${action} failed (${status ?? fault})`),
        { action, fault, name: FAULT_NAME, status } as const,
    );
}

export function throwGoogleFault(
    action: string,
    fault: GoogleFault,
    status: number | null = null,
): never {
    throw makeGoogleFault(action, fault, status);
}

export function readGoogleFault(error: unknown): ThrownFault | null {
    const thrown = ThrownFault.safeParse(error);
    return thrown.success ? thrown.data : null;
}

export function isWithoutConnection(
    thrown: ThrownFault | null,
): thrown is ThrownFault {
    return thrown !== null && WITHOUT_CONNECTION.has(thrown.fault);
}

function faultOfStatus(status: number): GoogleFault {
    return status === REQUEST_TIMEOUT ||
        status === TOO_MANY ||
        status >= FIRST_SERVER_FAULT
        ? GoogleFault.Busy
        : GoogleFault.Refused;
}

function faultOfAnswer(data: unknown, status: number): GoogleFault {
    const refusal = TokenRefusal.safeParse(data);
    if (refusal.success && refusal.data.error === ENDED_TOKEN) {
        return GoogleFault.Ended;
    }
    return refusal.success && WRONG_CLIENTS.has(refusal.data.error)
        ? GoogleFault.ClientRefused
        : faultOfStatus(status);
}

export function asGoogleFault(
    action: string,
    error: unknown,
): Error & ThrownFault {
    const answered = Answered.safeParse(error);
    if (!answered.success) {
        return makeGoogleFault(action, GoogleFault.NoAnswer, null);
    }
    const { data, status } = answered.data;
    return makeGoogleFault(action, faultOfAnswer(data, status), status);
}

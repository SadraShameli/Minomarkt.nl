import { BrevoClient } from '@getbrevo/brevo';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { algoliasearch } from 'algoliasearch';
import { Api } from 'grammy';
import { Lettermint } from 'lettermint';
import { z } from 'zod';

const LONGEST_ANSWER_MS = 10_000;
const LONGEST_ANSWER_SECONDS = LONGEST_ANSWER_MS / 1000;

const BIRD_REGION = /^bk_(eu1|us1)_/;
const POSTCODE_ACCOUNT = 'https://api.postcode.eu/account/v1/info';

const SEARCH_RIGHT = 'search';
const WRITE_RIGHTS = [
    'addObject',
    'deleteObject',
    'deleteIndex',
    'editSettings',
] as const;

const HttpStatus = {
    BadRequest: 400,
    Unauthorized: 401,
    Forbidden: 403,
    NotFound: 404,
} as const;

export const ServiceAnswer = {
    Good: 'good',
    Refused: 'refused',
    Unknown: 'unknown',
    NotAsked: 'not_asked',
} as const;

export type ServiceAnswer = (typeof ServiceAnswer)[keyof typeof ServiceAnswer];

const ServiceFault = z.object({
    error_code: z.number().optional(),
    status: z.number().optional(),
    statusCode: z.number().optional(),
});

function statusOf(error: unknown): number | null {
    const fault = ServiceFault.safeParse(error);
    return fault.success
        ? (fault.data.status ??
              fault.data.statusCode ??
              fault.data.error_code ??
              null)
        : null;
}

async function ask(
    question: () => Promise<boolean>,
    refusals: readonly number[],
): Promise<ServiceAnswer> {
    if (!mayLeave(OutsideService.KeyCheck)) {
        return ServiceAnswer.NotAsked;
    }
    try {
        return (await question())
            ? ServiceAnswer.Good
            : ServiceAnswer.Refused;
    } catch (error) {
        const status = statusOf(error);
        return status !== null && refusals.includes(status)
            ? ServiceAnswer.Refused
            : ServiceAnswer.Unknown;
    }
}

async function read(address: string, authorization: string): Promise<true> {
    const response = await fetch(address, {
        headers: { authorization },
        redirect: 'error',
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    await response.body?.cancel();
    if (!response.ok) {
        throw Object.assign(new Error('The service gave no good answer'), {
            status: response.status,
        });
    }
    return true;
}

export function askTelegram(token: string): Promise<ServiceAnswer> {
    return ask(async () => {
        const bot = await new Api(token, {
            timeoutSeconds: LONGEST_ANSWER_SECONDS,
        }).getMe();
        return bot.is_bot;
    }, [HttpStatus.Unauthorized, HttpStatus.NotFound]);
}

function openBrevo(apiKey: string): BrevoClient {
    return new BrevoClient({
        apiKey,
        maxRetries: 0,
        timeoutInSeconds: LONGEST_ANSWER_SECONDS,
    });
}

export function askBrevoKey(apiKey: string): Promise<ServiceAnswer> {
    return ask(async () => {
        await openBrevo(apiKey).account.getAccount();
        return true;
    }, [HttpStatus.Unauthorized, HttpStatus.Forbidden]);
}

export function askBrevoList(
    apiKey: string,
    listId: string,
): Promise<ServiceAnswer> {
    return ask(async () => {
        await openBrevo(apiKey).contacts.getList({ listId: Number(listId) });
        return true;
    }, [HttpStatus.BadRequest, HttpStatus.NotFound]);
}

export function askLettermintKey(
    sendingToken: string,
): Promise<ServiceAnswer> {
    return ask(async () => {
        await new Lettermint({
            sendingToken,
            timeout: LONGEST_ANSWER_MS,
        }).ping();
        return true;
    }, [HttpStatus.Unauthorized, HttpStatus.Forbidden]);
}

export function askLettermintTeam(teamToken: string): Promise<ServiceAnswer> {
    return ask(async () => {
        await new Lettermint({
            teamToken,
            timeout: LONGEST_ANSWER_MS,
        }).ping();
        return true;
    }, [HttpStatus.Unauthorized, HttpStatus.Forbidden]);
}

export function askBird(key: string): Promise<ServiceAnswer> {
    return ask(async () => {
        const region = BIRD_REGION.exec(key)?.[1];
        return region === undefined
            ? false
            : read(
                  `https://${region}.platform.bird.com/v1/sms/messages?limit=1`,
                  `Bearer ${key}`,
              );
    }, [HttpStatus.Unauthorized]);
}

export function askPostcode(
    key: string,
    secret: string,
): Promise<ServiceAnswer> {
    return ask(
        () =>
            read(
                POSTCODE_ACCOUNT,
                `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`,
            ),
        [HttpStatus.Unauthorized, HttpStatus.Forbidden],
    );
}

function askAlgolia(
    appId: string,
    key: string,
    isRight: (rights: readonly string[]) => boolean,
): Promise<ServiceAnswer> {
    return ask(async () => {
        const { acl } = await algoliasearch(appId, key).getApiKey({ key });
        return isRight(acl);
    }, [HttpStatus.Unauthorized, HttpStatus.Forbidden, HttpStatus.NotFound]);
}

export function askAlgoliaSearchKey(
    appId: string,
    key: string,
): Promise<ServiceAnswer> {
    return askAlgolia(
        appId,
        key,
        (rights) =>
            rights.includes(SEARCH_RIGHT) &&
            !WRITE_RIGHTS.some((right) => rights.includes(right)),
    );
}

export function askAlgoliaWriteKey(
    appId: string,
    key: string,
): Promise<ServiceAnswer> {
    return askAlgolia(appId, key, (rights) =>
        WRITE_RIGHTS.every((right) => rights.includes(right)),
    );
}

import { ErrorsSettings } from '@minomarkt/shared/settings/errors';

import { withRedis } from './redis.ts';

const ERRORS_KEY = 'settings:errors';

const TIME_BETWEEN_LOOKS = 10_000;

export function writeErrorsSettings(
    redisAddress: string,
    settings: ErrorsSettings,
): Promise<unknown> {
    const text = JSON.stringify(ErrorsSettings.parse(settings));
    return withRedis(redisAddress, (redis) => redis.set(ERRORS_KEY, text));
}

export async function readErrorsSettings(
    redisAddress: string,
): Promise<ErrorsSettings | null> {
    const text = await withRedis(redisAddress, (redis) =>
        redis.get(ERRORS_KEY),
    );
    return text === null ? null : ErrorsSettings.parse(JSON.parse(text));
}

interface Following {
    readonly read: () => Promise<ErrorsSettings | null>;
    readonly take: (settings: ErrorsSettings) => void;
}

export async function followErrorsSettings({
    read,
    take,
}: Following): Promise<void> {
    let isFailing = false;
    const look = async (): Promise<void> => {
        try {
            const settings = await read();
            if (settings !== null) {
                take(settings);
            }
            isFailing = false;
        } catch {
            if (!isFailing) {
                console.error(
                    'The settings of the error reports cannot be read; trying again',
                );
            }
            isFailing = true;
        }
        setTimeout(() => void look(), TIME_BETWEEN_LOOKS).unref();
    };
    await look();
}

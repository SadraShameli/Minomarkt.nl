import { captureException } from '@sentry/bun';
import { BotError, GrammyError, HttpError } from 'grammy';

function withoutContent(error: unknown): unknown {
    if (error instanceof BotError) {
        return withoutContent(error.error);
    }
    if (error instanceof GrammyError) {
        return new Error(
            `Telegram refused ${error.method} (${error.error_code}: ${error.description})`,
        );
    }
    return error instanceof HttpError
        ? new Error('Telegram gave no answer')
        : error;
}

const REFUSED_STATUSES: readonly number[] = [400, 403];

export function isRefused(error: unknown): error is GrammyError {
    return (
        error instanceof GrammyError &&
        REFUSED_STATUSES.includes(error.error_code)
    );
}

export function reportFault(error: unknown, bot: string): void {
    captureException(withoutContent(error), { tags: { bot } });
}

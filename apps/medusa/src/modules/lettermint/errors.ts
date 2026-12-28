import {
    ApiError,
    AuthenticationError,
    ConflictError,
    LettermintConfigError,
    LettermintValidationError,
    PermissionError,
    RateLimitError,
    ServerError,
    ValidationError,
} from 'lettermint';
import { z } from 'zod';

import { faultNamed, SendFaultName, type WrittenFault } from '~/lib/sending';

const RECEIVER_FIELD = /^to(?:\.|$)/;

const RepeatedKey = z.object({
    outcome_unknown: z.boolean(),
    reason: z.string(),
});

const STILL_RUNNING = 'concurrent_idempotent_requests';

export const KeyConflict = {
    KeyIsSpent: 'key-is-spent',
    StillRunning: 'still-running',
} as const;

export type KeyConflict = (typeof KeyConflict)[keyof typeof KeyConflict];

export function readKeyConflict(error: unknown): KeyConflict | null {
    if (!(error instanceof ConflictError)) {
        return null;
    }
    const details = RepeatedKey.safeParse(error.details);
    const isSpent =
        details.success &&
        (details.data.outcome_unknown || details.data.reason !== STILL_RUNNING);
    return isSpent ? KeyConflict.KeyIsSpent : KeyConflict.StillRunning;
}

function isReceiverWrong({ errors = {} }: ValidationError): boolean {
    return Object.keys(errors).some((field) => RECEIVER_FIELD.test(field));
}

export function mailFault(error: unknown): WrittenFault {
    if (error instanceof LettermintConfigError) {
        return faultNamed(SendFaultName.KeyRefused);
    }
    if (error instanceof LettermintValidationError) {
        return faultNamed(SendFaultName.Rejected);
    }
    if (!(error instanceof ApiError)) {
        return faultNamed(SendFaultName.NoAnswer);
    }
    const { status } = error;
    if (
        error instanceof AuthenticationError ||
        error instanceof PermissionError
    ) {
        return faultNamed(SendFaultName.KeyRefused, { status });
    }
    if (error instanceof RateLimitError) {
        return faultNamed(SendFaultName.TooMany, {
            status,
            waitSeconds: error.retryAfter ?? null,
        });
    }
    if (error instanceof ServerError) {
        return faultNamed(SendFaultName.NoAnswer, {
            status,
            waitSeconds: error.retryAfter ?? null,
        });
    }
    if (error instanceof ValidationError) {
        if (error.errors === undefined) {
            return faultNamed(SendFaultName.MailsRefused, { status });
        }
        if (isReceiverWrong(error)) {
            return faultNamed(SendFaultName.ReceiverWrong, { status });
        }
    }
    return faultNamed(SendFaultName.Rejected, { status });
}

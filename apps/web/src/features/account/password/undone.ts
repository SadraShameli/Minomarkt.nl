import { EmailUndoResult } from '@minomarkt/shared/shapes/sign-in';

import type { SignInWords } from '~/features/account/sign-in/schema';
import { routes } from '~/lib/routes';

export const UNDO_PARAMETER = 'hersteld';

const CONFIRMED = 'bevestigd';

const RESULT_WORDS = {
    [EmailUndoResult.ByHand]: 'met-de-hand',
    [EmailUndoResult.Cancelled]: 'geannuleerd',
    [EmailUndoResult.PutBack]: 'teruggezet',
} as const satisfies Readonly<Record<EmailUndoResult, string>>;

export const PASSWORD_ADDRESS_AFTER_CONFIRMING = `${routes.account.password}?${new URLSearchParams({ [UNDO_PARAMETER]: CONFIRMED })}`;

export function passwordAddressAfterUndo(result: EmailUndoResult): string {
    const parameters = new URLSearchParams({
        [UNDO_PARAMETER]: RESULT_WORDS[result],
    });
    return `${routes.account.password}?${parameters}`;
}

export function undoneText(t: SignInWords, asked: unknown): string | null {
    switch (asked) {
        case CONFIRMED: {
            return t('newPassword.undone.confirmed');
        }
        case RESULT_WORDS[EmailUndoResult.Cancelled]: {
            return t('newPassword.undone.cancelled');
        }
        case RESULT_WORDS[EmailUndoResult.PutBack]: {
            return t('newPassword.undone.putBack');
        }
        default: {
            return null;
        }
    }
}

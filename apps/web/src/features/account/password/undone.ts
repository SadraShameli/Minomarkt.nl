import { EmailUndoResult } from '@minomarkt/shared/shapes/sign-in';

import type { SignInTexts } from '~/features/account/sign-in/schema';
import { routes } from '~/lib/routes';

export const UNDO_PARAMETER = 'hersteld';

const CONFIRMED = 'confirmed';

export const PASSWORD_ADDRESS_AFTER_CONFIRMING = `${routes.account.password}?${new URLSearchParams({ [UNDO_PARAMETER]: CONFIRMED })}`;

export function passwordAddressAfterUndo(result: EmailUndoResult): string {
    const parameters = new URLSearchParams({ [UNDO_PARAMETER]: result });
    return `${routes.account.password}?${parameters}`;
}

export function undoneText(t: SignInTexts, asked: unknown): string | null {
    switch (asked) {
        case CONFIRMED: {
            return t('newPassword.undone.confirmed');
        }
        case EmailUndoResult.Cancelled: {
            return t('newPassword.undone.cancelled');
        }
        case EmailUndoResult.PutBack: {
            return t('newPassword.undone.putBack');
        }
        default: {
            return null;
        }
    }
}

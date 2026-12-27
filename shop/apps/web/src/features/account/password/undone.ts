import { EmailUndoResult } from '@minomarkt/shared/shapes/sign-in';

import { PASSWORD_ADDRESS } from '~/features/account/frame/sections';

export const UNDO_PARAMETER = 'hersteld';

const CONFIRMED = 'confirmed';
const CONFIRMED_TEXT =
    'Je e-mailadres is bevestigd. Je oude wachtwoord werkt niet meer. Kies een nieuw wachtwoord.';

export const PASSWORD_ADDRESS_AFTER_CONFIRMING = `${PASSWORD_ADDRESS}?${new URLSearchParams({ [UNDO_PARAMETER]: CONFIRMED })}`;

export function passwordAddressAfterUndo(result: EmailUndoResult): string {
    const parameters = new URLSearchParams({ [UNDO_PARAMETER]: result });
    return `${PASSWORD_ADDRESS}?${parameters}`;
}

const UNDONE_TEXTS: Readonly<Partial<Record<EmailUndoResult, string>>> = {
    [EmailUndoResult.Cancelled]:
        'De wijziging is geannuleerd en alle apparaten zijn uitgelogd. Kies nu een nieuw wachtwoord.',
    [EmailUndoResult.PutBack]:
        'Je oude e-mailadres staat weer op je account en alle apparaten zijn uitgelogd. Kies nu een nieuw wachtwoord.',
};

export function undoneText(asked: unknown): string | null {
    if (asked === CONFIRMED) {
        return CONFIRMED_TEXT;
    }
    const result = Object.values(EmailUndoResult).find(
        (known) => known === asked,
    );
    return (result && UNDONE_TEXTS[result]) ?? null;
}

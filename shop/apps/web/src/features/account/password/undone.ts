import { EmailUndoResult } from '@minomarkt/shared/shapes/sign-in';

import { PASSWORD_ADDRESS } from '../frame/sections';

export const UNDO_PARAMETER = 'hersteld';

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
    const result = Object.values(EmailUndoResult).find(
        (known) => known === asked,
    );
    return (result && UNDONE_TEXTS[result]) ?? null;
}

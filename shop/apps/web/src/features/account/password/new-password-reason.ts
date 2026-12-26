import { EmailUndoResult } from '@minomarkt/shared/shapes/sign-in';

import { PASSWORD_ADDRESS } from '../frame/sections';

export const REASON_PARAMETER = 'reden';

const CONFIRMED = 'confirmed';
const CONFIRMED_TEXT = 'Je e-mailadres is bevestigd. Kies een nieuw wachtwoord.';

export const PASSWORD_ADDRESS_AFTER_CONFIRMING = `${PASSWORD_ADDRESS}?${new URLSearchParams({ [REASON_PARAMETER]: CONFIRMED })}`;

export function passwordAddressAfterUndo(result: EmailUndoResult): string {
    const parameters = new URLSearchParams({ [REASON_PARAMETER]: result });
    return `${PASSWORD_ADDRESS}?${parameters}`;
}

const UNDONE_TEXTS: Readonly<Partial<Record<EmailUndoResult, string>>> = {
    [EmailUndoResult.Cancelled]:
        'De wijziging is geannuleerd en alle apparaten zijn uitgelogd. Kies nu een nieuw wachtwoord.',
    [EmailUndoResult.PutBack]:
        'Je oude e-mailadres staat weer op je account en alle apparaten zijn uitgelogd. Kies nu een nieuw wachtwoord.',
};

const CONFIRMED = 'bevestigd';

export function passwordAddressAfterProof(): string {
    const parameters = new URLSearchParams({ [REASON_PARAMETER]: CONFIRMED });
    return `${PASSWORD_ADDRESS}?${parameters}`;
}

export function newPasswordReason(asked: unknown): string | null {
    if (asked === CONFIRMED) {
        return CONFIRMED_TEXT;
    }
    if (asked === CONFIRMED) {
        return 'Je e-mailadres is bevestigd. Kies een nieuw wachtwoord.';
    }
    const result = Object.values(EmailUndoResult).find(
        (known) => known === asked,
    );
    return (result && UNDONE_TEXTS[result]) ?? null;
}

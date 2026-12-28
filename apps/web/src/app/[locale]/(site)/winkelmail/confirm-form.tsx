'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { useActionState } from 'react';

import { Button } from '~/components/ui/button';

import { confirmShopMailbox } from './actions';

const ASK_AGAIN = 'Vul het adres opnieuw in bij de instellingen.';

const PROBLEM_TEXTS: Readonly<Partial<Record<ProblemCode, string>>> = {
    [ProblemCode.LinkExpired]: `Deze link werkt niet meer. ${ASK_AGAIN}`,
    [ProblemCode.LinkUnknown]: `Deze link klopt niet. ${ASK_AGAIN}`,
    [ProblemCode.LinkUsed]: 'Deze link is al gebruikt.',
    [ProblemCode.TooManyAttempts]:
        'Je hebt dit te vaak geprobeerd. Wacht even en probeer het dan opnieuw.',
};

function textOf({ code }: ShopProblem): string {
    return (
        PROBLEM_TEXTS[code] ?? 'Bevestigen lukt nu niet. Probeer het opnieuw.'
    );
}

export function ConfirmForm({ code }: { readonly code: string }) {
    const [answer, confirm, isPending] = useActionState(
        confirmShopMailbox,
        null,
    );
    if (answer !== null && 'received' in answer) {
        return (
            <p role="status">
                Gelukt. Meldingen van de winkel komen vanaf nu op dit adres
                binnen.
            </p>
        );
    }
    return (
        <form
            action={confirm}
            className="flex flex-col items-start gap-space-20-24"
        >
            <p>Bevestig dat meldingen van de winkel hier mogen binnenkomen.</p>
            <input name="code" type="hidden" value={code} />
            {answer !== null && (
                <p className="text-primary-700" role="alert">
                    {textOf(answer)}
                </p>
            )}
            <Button
                aria-busy={isPending}
                disabled={isPending}
                type="submit"
                variant="dark"
            >
                Adres bevestigen
            </Button>
        </form>
    );
}

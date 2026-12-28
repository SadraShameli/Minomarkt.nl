'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { useActionState } from 'react';

import { Envelope } from '~/components/drawings/envelope';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { NoticePage } from '~/components/page/notice-page';
import { NoticeActions, NoticeSign } from '~/components/page/notice-sign';
import { Button } from '~/components/ui/button';
import { routes } from '~/lib/routes';

import { confirmShopMailbox } from './actions';

const TITLE = 'Adres voor meldingen';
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
    const isDone = answer !== null && 'received' in answer;
    const face = {
        drawing: (
            <MovingDrawing movement={MovementName.Envelope}>
                <Envelope />
            </MovingDrawing>
        ),
        title: TITLE,
    };
    const question = {
        ...face,
        action: (
            <NoticeActions render={<form action={confirm} />}>
                <input name="code" type="hidden" value={code} />
                {answer !== null && !isDone && (
                    <p className="w-full text-primary-700" role="alert">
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
            </NoticeActions>
        ),
        text: 'Bevestig dat meldingen van de winkel hier mogen binnenkomen.',
    };

    return (
        <NoticePage
            isAnswer={answer !== null}
            trail={[{ title: 'Home', url: routes.home }, { title: TITLE }]}
        >
            <NoticeSign
                face={
                    isDone
                        ? {
                              ...face,
                              action: null,
                              text: 'Meldingen van de winkel komen vanaf nu op dit adres binnen.',
                              title: 'Gelukt',
                          }
                        : question
                }
                previous={isDone ? question : undefined}
            />
        </NoticePage>
    );
}

'use client';

import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { startTransition, useActionState } from 'react';

import { Lock } from '~/components/drawings/lock';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { NoticePage } from '~/components/page/notice-page';
import { NoticeForm, NoticeSign } from '~/components/page/notice-sign';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';

import { openPageWithPassword, type PasswordAnswer } from './open-page-action';

const FIELD = 'page-password';
const FAULT = `${FIELD}-error`;
const MINUTE = 60;
const TRAIL = [{ title: 'Home', url: '/' }, { title: 'Beveiligde pagina' }];
const NOTHING_TRIED: PasswordAnswer = { problem: null, refusals: 0 };

export function passwordProblemText(problem: ShopProblem): string {
    switch (problem.code) {
        case ProblemCode.WrongPassword:
            return 'Dit wachtwoord klopt niet.\nProbeer het opnieuw.';
        case ProblemCode.TooManyAttempts: {
            const minutes = Math.ceil(problem.values.waitSeconds / MINUTE);
            const wait = minutes === 1 ? '1 minuut' : `${minutes} minuten`;
            return `Je hebt dit te vaak geprobeerd.\nProbeer het over ${wait} opnieuw.`;
        }
        default:
            return GENERAL_FAULT;
    }
}

export function PasswordView({ address }: { readonly address: string }) {
    const [{ problem, refusals }, open, isOpening] = useActionState(
        openPageWithPassword,
        NOTHING_TRIED,
    );
    const isRefused = problem !== null;

    return (
        <NoticePage isAnswer={isRefused} trail={TRAIL}>
            <NoticeSign
                face={{
                    action: (
                        <NoticeForm
                            action={open}
                            onSubmit={(event) => {
                                event.preventDefault();
                                const form = new FormData(event.currentTarget);
                                startTransition(() => open(form));
                            }}
                        >
                            <input
                                name="address"
                                type="hidden"
                                value={address}
                            />
                            <Field data-invalid={isRefused || undefined}>
                                <FieldLabel htmlFor={FIELD}>
                                    Wachtwoord
                                </FieldLabel>
                                <Input
                                    aria-describedby={
                                        isRefused ? FAULT : undefined
                                    }
                                    aria-invalid={isRefused}
                                    autoComplete="current-password"
                                    id={FIELD}
                                    maxLength={255}
                                    name="password"
                                    required
                                    type="password"
                                />
                                {isRefused && (
                                    <FieldError id={FAULT}>
                                        {passwordProblemText(problem)}
                                    </FieldError>
                                )}
                            </Field>
                            <Button
                                aria-busy={isOpening}
                                disabled={isOpening}
                                type="submit"
                                variant="dark"
                            >
                                Pagina openen
                            </Button>
                        </NoticeForm>
                    ),
                    drawing: (
                        <MovingDrawing movement={MovementName.Lock}>
                            <Lock />
                        </MovingDrawing>
                    ),
                    text: 'Vul het wachtwoord in om de pagina te openen.',
                    title: 'Deze pagina is beveiligd',
                }}
                refusals={refusals}
            />
        </NoticePage>
    );
}

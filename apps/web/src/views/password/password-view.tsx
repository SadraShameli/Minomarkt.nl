'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { useTranslations } from 'next-intl';
import { startTransition, useActionState } from 'react';

import { Lock } from '~/components/drawings/lock';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { FormField } from '~/components/form-fields';
import { NoticePage } from '~/components/page/notice-page';
import { NoticeForm, NoticeSign } from '~/components/page/notice-sign';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import type { Translator } from '~/lib/i18n/translator';
import { routes } from '~/lib/routes';

import { openPageWithPassword, type PasswordAnswer } from './open-page-action';

const FIELD = 'page-password';
const FAULT = `${FIELD}-error`;
const MINUTE = 60;
const NOTHING_TRIED: PasswordAnswer = { problem: null, refusals: 0 };

function passwordProblemText(
    problem: ShopProblem,
    t: Translator<'pages.password'>,
): string | null {
    switch (problem.code) {
        case ProblemCode.WrongPassword: {
            return t('wrong');
        }
        case ProblemCode.TooManyAttempts: {
            return t('wait', {
                count: Math.ceil(problem.values.waitSeconds / MINUTE),
            });
        }
        default: {
            return null;
        }
    }
}

export function PasswordView({ address }: { readonly address: string }) {
    const common = useTranslations('common');
    const faults = useTranslations('faults');
    const t = useTranslations('pages.password');
    const [{ problem, refusals }, open, isOpening] = useActionState(
        openPageWithPassword,
        NOTHING_TRIED,
    );
    const isRefused = problem !== null;

    return (
        <NoticePage
            isAnswer={isRefused}
            trail={[
                { title: common('home'), url: routes.home },
                { title: t('trail') },
            ]}
        >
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
                            <FormField
                                error={
                                    problem &&
                                    (passwordProblemText(problem, t) ??
                                        faults('general'))
                                }
                                errorProps={{ id: FAULT }}
                                label={t('field')}
                            >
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
                            </FormField>
                            <Button
                                aria-busy={isOpening}
                                disabled={isOpening}
                                type="submit"
                                variant="dark"
                            >
                                {t('open')}
                            </Button>
                        </NoticeForm>
                    ),
                    drawing: (
                        <MovingDrawing movement={MovementName.Lock}>
                            <Lock />
                        </MovingDrawing>
                    ),
                    text: t('text'),
                    title: t('title'),
                }}
                refusals={refusals}
            />
        </NoticePage>
    );
}

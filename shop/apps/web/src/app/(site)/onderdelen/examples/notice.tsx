'use client';

import { type FormEvent, useState } from 'react';

import { Envelope } from '~/components/drawings/envelope';
import { Lock } from '~/components/drawings/lock';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { Review } from '~/components/drawings/review';
import { ReviewDone } from '~/components/drawings/review-done';
import { ArrowLink } from '~/components/page/arrow-link';
import { NoticePage } from '~/components/page/notice-page';
import {
    NoticeActions,
    type NoticeFace,
    NoticeForm,
    NoticeSign,
} from '~/components/page/notice-sign';
import { ActionButton } from '~/components/page/page-actions';
import { Button } from '~/components/ui/button';
import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';

const HERE = '#notice';
const PAGE = '-mx-gutter isolate';
const HOME = { title: 'Terug naar de homepagina', url: HERE };

function trailTo(title: string) {
    return [{ title: 'Home', url: '/' }, { title }];
}

function PasswordNotice() {
    const [refusals, setRefusals] = useState(0);
    const isRefused = refusals > 0;

    function refuse(event: FormEvent): void {
        event.preventDefault();
        setRefusals((current) => current + 1);
    }

    return (
        <NoticePage
            className={PAGE}
            isAnswer={isRefused}
            trail={trailTo('Beveiligde pagina')}
        >
            <NoticeSign
                face={{
                    action: (
                        <NoticeForm noValidate onSubmit={refuse}>
                            <Field data-invalid={isRefused}>
                                <FieldLabel htmlFor="notice-password">
                                    Wachtwoord
                                </FieldLabel>
                                <Input
                                    aria-describedby={
                                        isRefused
                                            ? 'notice-password-error'
                                            : undefined
                                    }
                                    aria-invalid={isRefused}
                                    autoComplete="off"
                                    id="notice-password"
                                    type="password"
                                />
                                {isRefused && (
                                    <FieldError id="notice-password-error">
                                        {
                                            'Dit wachtwoord klopt niet.\nProbeer het opnieuw.'
                                        }
                                    </FieldError>
                                )}
                            </Field>
                            <Button type="submit" variant="dark">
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

function StopNotice() {
    const [isStopped, setIsStopped] = useState(false);
    const question: NoticeFace = {
        action: (
            <NoticeActions>
                <Button onClick={() => setIsStopped(true)} variant="dark">
                    Afmelden
                </Button>
            </NoticeActions>
        ),
        drawing: (
            <MovingDrawing movement={MovementName.Review}>
                <Review />
            </MovingDrawing>
        ),
        text: 'Wil je geen beoordelingsverzoeken van ons ontvangen? Berichten over je bestellingen blijf je gewoon ontvangen.',
        title: 'Afmelden\u00A0voor beoordelings\u00ADverzoeken',
    };
    const answer: NoticeFace = {
        action: (
            <NoticeActions>
                <ActionButton link={HOME} />
            </NoticeActions>
        ),
        drawing: (
            <MovingDrawing movement={MovementName.Review}>
                <ReviewDone />
            </MovingDrawing>
        ),
        text: 'We sturen je geen beoordelingsverzoeken. Berichten over je bestellingen blijf je gewoon ontvangen.',
        title: 'Je bent afgemeld',
    };

    return (
        <NoticePage
            className={PAGE}
            isAnswer={isStopped}
            trail={trailTo('Afmelden')}
        >
            <NoticeSign
                face={isStopped ? answer : question}
                previous={isStopped ? question : undefined}
            />
        </NoticePage>
    );
}

function NewsletterNotice() {
    return (
        <NoticePage className={PAGE} trail={trailTo('Nieuwsbrief')}>
            <NoticeSign
                face={{
                    action: (
                        <NoticeActions>
                            <ActionButton
                                link={{ title: 'Opnieuw aanmelden', url: HERE }}
                            />
                            <ArrowLink link={HOME} />
                        </NoticeActions>
                    ),
                    drawing: (
                        <MovingDrawing movement={MovementName.Envelope}>
                            <Envelope />
                        </MovingDrawing>
                    ),
                    text: 'Deze link is verlopen of al gebruikt. Meld je onderaan deze pagina opnieuw aan.',
                    title: 'Aanmelden niet gelukt',
                }}
            />
        </NoticePage>
    );
}

export function NoticeExample() {
    return (
        <div className="flex flex-col gap-space-72">
            <PasswordNotice />
            <StopNotice />
            <NewsletterNotice />
        </div>
    );
}

'use client';

import { NEWSLETTER_FIELD } from '@minomarkt/shared/newsletter-field';
import { FormKind } from '@minomarkt/shared/values/requests';
import { ExclamationMark } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef } from 'react';
import { Controller } from 'react-hook-form';

import { HumanCheck } from '~/components/human-check/human-check';
import { Alert, AlertContent } from '~/components/ui/alert';

import { NEWSLETTER_ANCHOR } from './form-names';
import { NewsletterLine } from './newsletter-line';
import { RequestField } from './request-field';
import { RequestThanks } from './request-thanks';
import { Outcome } from './texts';
import { useRequestForm } from './use-request-form';

const MEASURED_NAME = 'newsletter';
const { name: EMAIL } = NEWSLETTER_FIELD;

export interface NewsletterStart {
    readonly email: string;
    readonly hasFocus: boolean;
    readonly isSent: boolean;
    readonly trap: string;
}

export function NewsletterSending({
    start,
}: {
    readonly start?: NewsletterStart;
}) {
    const id = useId();
    const line = useRef<HTMLFormElement>(null);
    const {
        control,
        errorOf,
        firstEarlierFault,
        isSending,
        keepElement,
        outcome,
        humanCheck,
        startCheck,
        submit,
        submitAction,
        trap: trapRef,
    } = useRequestForm({
        anchor: NEWSLETTER_ANCHOR,
        form: FormKind.Newsletter,
        start: start && { [EMAIL]: start.email },
        title: MEASURED_NAME,
    });

    const goOn = useEffectEvent(() => {
        if (start?.hasFocus || start?.isSent) {
            startCheck();
        }
        if (start && trapRef.current) {
            trapRef.current.value = start.trap;
        }
        if (start?.isSent) {
            line.current?.requestSubmit();
        }
    });
    useEffect(() => goOn(), []);

    if (outcome?.kind === Outcome.Sent || outcome?.kind === Outcome.Waiting) {
        return (
            <RequestThanks
                form={FormKind.Newsletter}
                isWaiting={outcome.kind === Outcome.Waiting}
            />
        );
    }

    return (
        <>
            {outcome?.kind === Outcome.Refused && (
                <Alert className="mb-space-12-14" variant="destructive">
                    <ExclamationMark />
                    <AlertContent>{outcome.text}</AlertContent>
                </Alert>
            )}
            <Controller
                control={control}
                name={EMAIL}
                render={({ field: { onBlur, onChange, value } }) => (
                    <NewsletterLine
                        action={submitAction}
                        isSending={isSending}
                        onFocus={startCheck}
                        onSubmit={(event) => {
                            void submit(event);
                        }}
                        ref={line}
                        trap={trapRef}
                    >
                        <RequestField
                            error={errorOf(EMAIL)}
                            field={NEWSLETTER_FIELD}
                            fieldRef={(element) => {
                                keepElement(EMAIL, element);
                            }}
                            hasFocus={
                                start?.hasFocus === true ||
                                firstEarlierFault === EMAIL
                            }
                            id={id}
                            onBlur={onBlur}
                            onChange={onChange}
                            value={value}
                        />
                    </NewsletterLine>
                )}
            />
            <HumanCheck action={FormKind.Newsletter} ref={humanCheck} />
        </>
    );
}

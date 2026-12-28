'use client';

import { NEWSLETTER_FIELD } from '@minomarkt/shared/newsletter-field';
import { FormKind } from '@minomarkt/shared/values/requests';
import { ExclamationMark } from 'lucide-react';
import { useEffect, useEffectEvent, useRef } from 'react';
import { Controller } from 'react-hook-form';

import { Alert, AlertContent } from '~/components/ui/alert';

import { NEWSLETTER_ANCHOR } from './form-names';
import { StartWithoutScripts } from './hidden-parts';
import { NewsletterLine } from './newsletter-line';
import { RequestThanks } from './request-thanks';
import { SpamCheck } from './spam-check';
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
    const line = useRef<HTMLFormElement>(null);
    const {
        control,
        errorOf,
        firstEarlierFault,
        isSending,
        keepElement,
        outcome,
        spamCheck,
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
                        error={errorOf(EMAIL)}
                        fieldRef={(element) => {
                            keepElement(EMAIL, element);
                        }}
                        hasFocus={
                            start?.hasFocus === true ||
                            firstEarlierFault === EMAIL
                        }
                        isSending={isSending}
                        onBlur={onBlur}
                        onChange={onChange}
                        onFocus={startCheck}
                        onSubmit={(event) => {
                            void submit(event);
                        }}
                        ref={line}
                        trap={trapRef}
                        value={value}
                    />
                )}
            />
            <SpamCheck ref={spamCheck} />
            <StartWithoutScripts />
        </>
    );
}

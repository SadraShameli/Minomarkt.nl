'use client';

import { RequestForms } from '@minomarkt/shared/shapes/requests';
import { FormKind } from '@minomarkt/shared/values/requests';
import { ExclamationMark } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Controller } from 'react-hook-form';

import { Alert, AlertContent } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import { cn } from '~/lib/utils';

import { HiddenFields, StartWithoutScripts } from './hidden-parts';
import { RequestField } from './request-field';
import { RequestThanks } from './request-thanks';
import { SpamCheck } from './spam-check';
import { NEWSLETTER_ANCHOR, Outcome } from './texts';
import { useRequestForm } from './use-request-form';

const MEASURED_NAME = 'newsletter';

const LINE =
    'relative isolate grid grid-cols-[minmax(0,1fr)_auto] p-[5px] large-text:grid-cols-[minmax(0,1fr)] large-text:gap-3.5';

const EDGE =
    'before:absolute before:inset-x-0 before:top-0 before:-z-1 before:h-[calc(var(--spacing-size-44-50)+10px)] before:rounded-pill before:border-2 before:border-primary-700 before:bg-white before:transition-[border-color] has-[[data-slot=input]:hover]:before:border-primary-800 has-[[data-slot=input]:focus-visible]:before:field-focus has-[[data-slot=input][aria-invalid=true]]:before:border-3 has-[[data-slot=input][aria-invalid=true]]:before:border-primary-700';

const INPUT =
    '[&_[data-slot=field]]:contents [&_[data-slot=input]]:h-size-44-50 [&_[data-slot=input]]:rounded-pill [&_[data-slot=input]]:border-2 [&_[data-slot=input]]:border-transparent [&_[data-slot=input]]:outline-none';

const FAULT =
    '[&_[data-slot=field-error]]:col-span-full [&_[data-slot=field-error]]:mt-0 [&_[data-slot=field-error]]:items-center [&_[data-slot=field-error]]:gap-space-9-10 [&_[data-slot=field-error]]:pt-space-17-19 [&_[data-slot=field-error]]:text-16-17 [&_[data-slot=field-error]]:text-primary-800';

export function NewsletterForm() {
    const t = useTranslations('requests');
    const id = useId();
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
        trap,
    } = useRequestForm({
        anchor: NEWSLETTER_ANCHOR,
        form: FormKind.Newsletter,
        title: MEASURED_NAME,
    });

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
            <form
                action={submitAction}
                aria-busy={isSending}
                className={cn(LINE, EDGE, INPUT, FAULT)}
                noValidate
                onFocus={startCheck}
                onSubmit={(event) => {
                    void submit(event);
                }}
            >
                <HiddenFields form={FormKind.Newsletter} trap={trap} />
                {RequestForms[FormKind.Newsletter].fields.map((field) => (
                    <Controller
                        control={control}
                        key={field.name}
                        name={field.name}
                        render={({ field: { onBlur, onChange, value } }) => (
                            <RequestField
                                error={errorOf(field.name)}
                                field={field}
                                fieldRef={(element) => {
                                    keepElement(field.name, element);
                                }}
                                hasFocus={firstEarlierFault === field.name}
                                id={`${id}-${field.name}`}
                                onBlur={onBlur}
                                onChange={onChange}
                                value={value}
                            />
                        )}
                    />
                ))}
                <Button
                    aria-disabled={isSending}
                    className="col-start-2 row-start-1 h-size-44-50 px-space-20-24 text-16-17 max-[350px]:px-2.5 large-text:col-auto large-text:row-auto large-text:-mx-[5px]"
                    type="submit"
                    variant="dark"
                >
                    {isSending && <Spinner className="size-[1em] border-2" />}
                    {t('send.newsletter')}
                </Button>
            </form>
            <SpamCheck ref={spamCheck} />
            <StartWithoutScripts />
        </>
    );
}

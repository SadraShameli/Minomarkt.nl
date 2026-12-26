'use client';

import { RequestForms } from '@minomarkt/shared/shapes/requests';
import type { FormKind } from '@minomarkt/shared/values/requests';
import { type ReactNode, useId } from 'react';
import { Controller } from 'react-hook-form';

import { Icon, IconName } from '~/components/icons';
import { Alert, AlertContent } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { FieldGroup } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Spinner } from '~/components/ui/spinner';

import { FORM_FIELD, TRAP_FIELD } from './field-names';
import { RequestField } from './request-field';
import { RequestThanks } from './request-thanks';
import { SpamCheck } from './spam-check';
import { Outcome, type RequestEntry, SEND_TEXTS } from './texts';
import { useRequestForm } from './use-request-form';

const START_ADDRESS = '/api/requests/start';

interface RequestFormProps {
    readonly form: Exclude<FormKind, typeof FormKind.Newsletter>;
    readonly privacyUrl: string;
    readonly start?: RequestEntry;
    readonly title: string;
}

export function RequestForm({
    form,
    privacyUrl,
    start,
    title,
}: RequestFormProps) {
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
    } = useRequestForm({ form, start, title });

    if (outcome?.kind === Outcome.Sent || outcome?.kind === Outcome.Waiting) {
        return (
            <RequestCard>
                <RequestThanks
                    form={form}
                    isWaiting={outcome.kind === Outcome.Waiting}
                />
            </RequestCard>
        );
    }

    return (
        <RequestCard>
            <form
                action={submitAction}
                aria-busy={isSending}
                noValidate
                onFocus={startCheck}
                onSubmit={(event) => {
                    void submit(event);
                }}
            >
                <input name={FORM_FIELD} type="hidden" value={form} />
                <div
                    aria-hidden
                    className="absolute -left-[10000px] size-px overflow-hidden"
                >
                    <Label htmlFor={`${id}-trap`}>Laat dit veld leeg</Label>
                    <Input
                        autoComplete="off"
                        data-1p-ignore
                        data-bwignore="true"
                        data-form-type="other"
                        data-lpignore="true"
                        id={`${id}-trap`}
                        name={TRAP_FIELD}
                        ref={trap}
                        tabIndex={-1}
                    />
                </div>
                <FieldGroup>
                    {outcome?.kind === Outcome.Refused && (
                        <Alert
                            className="col-span-full"
                            variant="destructive"
                        >
                            <Icon name={IconName.Alert} />
                            <AlertContent>{outcome.text}</AlertContent>
                        </Alert>
                    )}
                    {RequestForms[form].fields.map((field) => (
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
                                    value={value ?? ''}
                                />
                            )}
                        />
                    ))}
                    <Button
                        aria-disabled={isSending}
                        className="w-full desktop:w-fit"
                        type="submit"
                    >
                        {isSending && (
                            <Spinner className="size-[1em] border-2" />
                        )}
                        {SEND_TEXTS[form]}
                    </Button>
                    <p className="col-span-full text-16 leading-[1.4] text-pretty">
                        We gebruiken je gegevens alleen om contact op te nemen.
                        Zie ons{' '}
                        <a
                            className="font-bold"
                            href={privacyUrl}
                            rel="noopener"
                            target="_blank"
                        >
                            <span className="link-line-always">
                                privacybeleid
                            </span>
                        </a>
                        .
                    </p>
                </FieldGroup>
            </form>
            <SpamCheck ref={spamCheck} />
            <noscript>
                <img
                    alt=""
                    className="sr-only"
                    height="1"
                    src={START_ADDRESS}
                    width="1"
                />
            </noscript>
        </RequestCard>
    );
}

function RequestCard({ children }: { readonly children: ReactNode }) {
    return (
        <Card className="block rounded-[28px] bg-white px-4 py-5 text-primary-950 ring-0 desktop:rounded-[36px] desktop:p-9">
            {children}
        </Card>
    );
}

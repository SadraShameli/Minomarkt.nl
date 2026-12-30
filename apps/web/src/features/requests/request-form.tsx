'use client';

import { RequestForms } from '@minomarkt/shared/request-forms';
import type { FormKind } from '@minomarkt/shared/values/requests';
import { ExclamationMark } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { Controller } from 'react-hook-form';

import { HumanCheck } from '~/components/human-check/human-check';
import { LeaveQuestion } from '~/components/leave-question';
import { PlainLink } from '~/components/page/plain-link';
import { Alert, AlertContent } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { FieldGroup } from '~/components/ui/field';

import { HiddenFields } from './hidden-parts';
import { RequestField } from './request-field';
import { RequestThanks } from './request-thanks';
import { Outcome, type RequestEntry } from './texts';
import { useRequestForm } from './use-request-form';

export interface RequestFormProps extends Pick<
    ComponentProps<typeof RequestField>,
    'dateField'
> {
    readonly form: Exclude<FormKind, typeof FormKind.Newsletter>;
    readonly privacyUrl: string;
    readonly start?: RequestEntry;
    readonly title: string;
}

export function RequestForm({
    dateField,
    form,
    privacyUrl,
    start,
    title,
}: RequestFormProps) {
    const t = useTranslations('requests');
    const id = useId();
    const anchor = `formulier-${form}`;
    const {
        control,
        errorOf,
        firstEarlierFault,
        isSending,
        isTyped,
        keepElement,
        keepTyped,
        outcome,
        humanCheck,
        startCheck,
        submit,
        submitAction,
        trap,
    } = useRequestForm({ anchor, form, start, title });

    if (outcome?.kind === Outcome.Sent || outcome?.kind === Outcome.Waiting) {
        return (
            <RequestCard anchor={anchor}>
                <RequestThanks
                    form={form}
                    isWaiting={outcome.kind === Outcome.Waiting}
                />
            </RequestCard>
        );
    }

    return (
        <RequestCard anchor={anchor}>
            <form
                action={submitAction}
                aria-busy={isSending}
                noValidate
                onFocus={startCheck}
                onSubmit={(event) => {
                    void submit(event);
                }}
                ref={keepTyped}
            >
                <HiddenFields form={form} trap={trap} />
                <FieldGroup>
                    {outcome?.kind === Outcome.Refused && (
                        <Alert className="col-span-full" variant="destructive">
                            <ExclamationMark />
                            <AlertContent>{outcome.text}</AlertContent>
                        </Alert>
                    )}
                    {RequestForms[form].fields.map((field) => (
                        <Controller
                            control={control}
                            key={field.name}
                            name={field.name}
                            render={({
                                field: { onBlur, onChange, value },
                            }) => (
                                <RequestField
                                    dateField={dateField}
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
                    <HumanCheck action={form} ref={humanCheck} />
                    <Button
                        aria-disabled={isSending}
                        className="w-full desktop:w-fit"
                        type="submit"
                        variant="dark"
                    >
                        {t(`send.${form}`)}
                    </Button>
                    <p className="col-span-full text-15-16 leading-[1.4] text-pretty">
                        {t.rich('privacy', {
                            link: (words) => (
                                <PlainLink
                                    className="font-bold"
                                    href={privacyUrl}
                                    rel="noopener"
                                    target="_blank"
                                >
                                    <span className="link-line-always">
                                        {words}
                                    </span>
                                </PlainLink>
                            ),
                        })}
                    </p>
                </FieldGroup>
            </form>
            <LeaveQuestion isTyped={isTyped} />
        </RequestCard>
    );
}

function RequestCard({
    anchor,
    children,
}: {
    readonly anchor: string;
    readonly children: ReactNode;
}) {
    return (
        <Card
            className="block rounded-[28px] bg-white px-4 py-5 text-primary-950 ring-0 desktop:rounded-[36px] desktop:p-9"
            id={anchor}
        >
            {children}
        </Card>
    );
}

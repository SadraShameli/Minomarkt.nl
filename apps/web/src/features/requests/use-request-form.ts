'use client';

import { RequestForms } from '@minomarkt/shared/request-forms';
import {
    type FormKind,
    RequestFieldKind,
} from '@minomarkt/shared/values/requests';
import { useTranslations } from 'next-intl';
import { type SubmitEvent, useActionState, useRef, useState } from 'react';
import { type FieldErrors, useForm } from 'react-hook-form';

import type { HumanCheckHandle } from '~/components/human-check/human-check';
import {
    MessageSource,
    MessageType,
    replaceMessages,
    showMessage,
} from '~/components/messages';
import { measureFormError, measureGenerateLead } from '~/features/measuring';
import { answerInTime } from '~/lib/answer-in-time';
import { holdPress } from '~/lib/press-guard';

import { NOTHING_SENT } from './form-names';
import { focusQuietly } from './quiet-focus';
import { submitRequest, submitWithoutScripts } from './send-request';
import {
    type FaultTexts,
    faultTexts,
    Outcome,
    outcomeOf,
    type RequestEntry,
    type RequestOutcome,
} from './texts';

interface RequestFormInput {
    readonly anchor: string;
    readonly form: FormKind;
    readonly start?: RequestEntry | undefined;
    readonly title: string;
}

async function loadFaultCheck(form: FormKind) {
    const asksPhone = RequestForms[form].fields.some(
        ({ kind }) => kind === RequestFieldKind.Phone,
    );
    try {
        const [{ requestFaults }, phone] = await Promise.all([
            import('@minomarkt/shared/request-faults'),
            asksPhone ? import('@minomarkt/shared/phone') : null,
        ]);
        return (answers: RequestEntry) =>
            requestFaults(form, answers, phone?.cleanPhone ?? (() => null));
    } catch (error) {
        reportError(error);
        return null;
    }
}

function firstWith(form: FormKind, texts: FaultTexts): string | undefined {
    return RequestForms[form].fields.find(({ name }) =>
        Object.hasOwn(texts, name),
    )?.name;
}

export function useRequestForm({
    anchor,
    form,
    start,
    title,
}: RequestFormInput) {
    const faults = useTranslations('faults');
    const t = useTranslations('requests');
    const [earlier, submitAction] = useActionState(
        submitWithoutScripts,
        NOTHING_SENT,
        `#${anchor}`,
    );
    const [ownOutcome, setOwnOutcome] = useState<RequestOutcome | null>(null);
    const [hasOwnTurn, setHasOwnTurn] = useState(false);
    const isSending = useRef(false);
    const humanCheck = useRef<HumanCheckHandle>(null);
    const trap = useRef<HTMLInputElement>(null);
    const elements = useRef(new Map<string, HTMLElement>());
    const { control, formState, getValues, handleSubmit, setError, setValue } =
        useForm<RequestEntry>({
            defaultValues: Object.fromEntries(
                RequestForms[form].fields.map(({ name }) => [
                    name,
                    earlier.answers[name] ?? start?.[name] ?? '',
                ]),
            ),
            resolver: async (answers) => {
                const readFaults = await loadFaultCheck(form);
                const texts = faultTexts(
                    form,
                    answers,
                    readFaults?.(answers) ?? [],
                    t,
                );
                const names = Object.entries(texts);
                return names.length === 0
                    ? { errors: {}, values: answers }
                    : {
                          errors: Object.fromEntries(
                              names.map(([name, message]) => [
                                  name,
                                  { message, type: 'fault' },
                              ]),
                          ),
                          values: {},
                      };
            },
            shouldFocusError: false,
        });
    const earlierOutcome =
        hasOwnTurn || earlier.answer === null
            ? null
            : outcomeOf(form, earlier.answers, earlier.answer, t);
    const outcome = ownOutcome ?? earlierOutcome;
    const earlierTexts: FaultTexts =
        earlierOutcome?.kind === Outcome.Faults ? earlierOutcome.texts : {};

    function focusFirst(texts: FaultTexts): void {
        const name = firstWith(form, texts);
        if (name !== undefined) {
            focusQuietly(elements.current.get(name));
        }
    }

    function showError(text: string): void {
        showMessage({
            kind: MessageType.Error,
            source: MessageSource.Form,
            text,
        });
    }

    function measure(wasSent: boolean): void {
        if ((trap.current?.value ?? '') === '') {
            (wasSent ? measureGenerateLead : measureFormError)({ form, title });
        }
    }

    function follow(next: RequestOutcome): void {
        const wasSent =
            next.kind === Outcome.Sent || next.kind === Outcome.Waiting;
        measure(wasSent);
        replaceMessages(MessageSource.Form, []);
        if (wasSent) {
            setOwnOutcome(next);
        } else if (next.kind === Outcome.Refused) {
            showError(next.text);
        } else {
            for (const [name, message] of Object.entries(next.texts)) {
                setError(name, { message, type: 'fault' });
            }
            focusFirst(next.texts);
        }
    }

    async function send(answers: RequestEntry): Promise<void> {
        const proof = (await humanCheck.current?.takeToken()) ?? null;
        const answer = await answerInTime(() =>
            submitRequest({
                answers,
                form,
                proof,
                trap: trap.current?.value ?? '',
            }),
        );
        if (typeof answer === 'string') {
            follow({
                kind: Outcome.Refused,
                text:
                    answer === faults('general')
                        ? t('refused.notSent')
                        : answer,
            });
        } else {
            follow(outcomeOf(form, answers, answer, t));
        }
    }

    function showFaults(errors: FieldErrors<RequestEntry>): void {
        measure(false);
        focusFirst(
            Object.fromEntries(
                Object.entries(errors).map(([name, error]) => [
                    name,
                    error?.message ?? '',
                ]),
            ),
        );
    }

    function keepTyped(shown: HTMLFormElement | null): void {
        for (const { name } of RequestForms[form].fields) {
            const input = shown?.elements.namedItem(name);
            const isField =
                input instanceof HTMLInputElement ||
                input instanceof HTMLTextAreaElement;
            if (isField && input.value !== '' && getValues(name) === '') {
                setValue(name, input.value, { shouldDirty: true });
            }
        }
    }

    async function submit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        if (isSending.current) {
            return;
        }
        isSending.current = true;
        setHasOwnTurn(true);
        const restPress = holdPress();
        try {
            await handleSubmit(send, showFaults)(event);
        } finally {
            isSending.current = false;
            restPress();
        }
    }

    return {
        control,
        errorOf: (name: string): string | undefined =>
            formState.errors[name]?.message ?? earlierTexts[name],
        firstEarlierFault: firstWith(form, earlierTexts),
        isSending: formState.isSubmitting,
        isTyped: formState.isDirty,
        keepTyped,
        keepElement: (name: string, element: HTMLElement | null) => {
            if (element) {
                elements.current.set(name, element);
            } else {
                elements.current.delete(name);
            }
        },
        outcome,
        humanCheck,
        startCheck: () => {
            humanCheck.current?.start();
            void loadFaultCheck(form);
        },
        submit,
        submitAction,
        trap,
    };
}

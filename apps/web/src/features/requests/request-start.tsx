'use client';

import { RequestForms } from '@minomarkt/shared/request-forms';
import type { CateringAnswers } from '@minomarkt/shared/shapes/requests';
import { FormKind } from '@minomarkt/shared/values/requests';
import { type SubmitEvent, useId, useState } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { hasReducedMotion } from '~/components/motion/reduced';
import { Button } from '~/components/ui/button';

import { DateField } from './date-field';
import { RequestField } from './request-field';
import type { RequestEntry } from './texts';

interface RequestStartProps {
    readonly anchor: string;
    readonly beat?: number | undefined;
    readonly title: string;
}

const { fields: CATERING_FIELDS } = RequestForms[FormKind.Catering];
const [FIRST_FIELD] = CATERING_FIELDS;
const START_NAMES: ReadonlySet<keyof CateringAnswers> = new Set([
    'date',
    'people',
]);
const START_FIELDS = CATERING_FIELDS.filter(({ name }) =>
    START_NAMES.has(name),
);

const MOUSE = '(hover: hover) and (pointer: fine)';

function inputIn(place: HTMLElement, name: string): HTMLInputElement | null {
    return place.querySelector<HTMLInputElement>(
        `input[name="${CSS.escape(name)}"]`,
    );
}

function typeInto(input: HTMLInputElement, text: string): void {
    Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
    )?.set?.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

export function RequestStart({ anchor, beat, title }: RequestStartProps) {
    const id = useId();
    const [typed, setTyped] = useState<RequestEntry>({});

    function moveToForm(event: SubmitEvent<HTMLFormElement>): void {
        const place = document.getElementById(anchor);
        if (place === null) {
            return;
        }
        event.preventDefault();
        for (const [name, text] of Object.entries(typed)) {
            const input = inputIn(place, name);
            if (input !== null && text !== '') {
                typeInto(input, text);
            }
        }
        place.scrollIntoView({
            behavior: hasReducedMotion() ? 'instant' : 'smooth',
        });
        if (window.matchMedia(MOUSE).matches) {
            inputIn(place, FIRST_FIELD.name)?.focus({ preventScroll: true });
        }
    }

    return (
        <Enter
            beat={beat}
            className="text-primary-950 [--focus-ring:var(--color-primary-700)] desktop:relative desktop:grid desktop:grid-cols-[repeat(2,minmax(0,1fr))_auto] desktop:items-end desktop:gap-4 desktop:rounded-[36px] desktop:bg-white desktop:p-9 low:py-[18px] narrow:grid-cols-2"
            effect={EntranceEffect.Form}
            render={
                <form
                    action={`#${anchor}`}
                    data-bar-rival=""
                    noValidate
                    onSubmit={moveToForm}
                />
            }
        >
            {START_FIELDS.map((field) => (
                <div className="max-desktop:hidden" key={field.name}>
                    <RequestField
                        dateField={DateField}
                        error={undefined}
                        field={{ ...field, required: false }}
                        fieldRef={() => undefined}
                        hasFocus={false}
                        id={`${id}-${field.name}`}
                        onBlur={() => undefined}
                        onChange={(text) => {
                            setTyped((before) => ({
                                ...before,
                                [field.name]: text,
                            }));
                        }}
                        value={typed[field.name] ?? ''}
                    />
                </div>
            ))}
            <Button
                className="max-desktop:w-full narrow:col-span-full"
                type="submit"
                variant="dark"
            >
                {title}
            </Button>
        </Enter>
    );
}

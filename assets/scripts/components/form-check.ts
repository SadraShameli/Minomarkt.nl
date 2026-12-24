import { focusInFreeView } from '~/scripts/utils';

import { DateFormat } from './date-format';

const FORM = 'form[data-mino-form-check]';
const REFUSED = `${FORM} [aria-invalid="true"]`;
const FIELD =
    'input[data-mino-check], select[data-mino-check], textarea[data-mino-check]';
const TOGGLE = '[data-mino-password-toggle]';
const TOGGLE_LABEL = '[data-mino-password-toggle-label]';
const COMPLETE_EMAIL = /\.\w+$/;

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function siblingValue(input: Field, name?: string): string {
    const sibling = name && input.form?.elements.namedItem(name);

    return sibling instanceof HTMLInputElement ? sibling.value : '';
}

function valueOf(input: Field): string {
    if (input instanceof HTMLInputElement && input.type === 'checkbox') {
        return input.checked ? input.value : '';
    }

    return input.dataset.minoSecret === undefined
        ? input.value.trim()
        : input.value;
}

function todayIn(timeZone: string): Date {
    const parts = new Map(
        new Intl.DateTimeFormat('en', {
            day: 'numeric',
            month: 'numeric',
            timeZone,
            year: 'numeric',
        })
            .formatToParts(new Date())
            .map(({ type, value }) => [type, Number(value)]),
    );

    return new Date(
        parts.get('year') ?? NaN,
        (parts.get('month') ?? NaN) - 1,
        parts.get('day'),
    );
}

function dateErrorOf({ dataset }: Field, value: string): string {
    if (dataset.minoDate === undefined) {
        return '';
    }

    const format = new DateFormat(dataset.minoDate);
    const date = format.parse(value);
    if (!date || format.format(date) !== value) {
        return dataset.minoMessageInvalid ?? '';
    }

    return dataset.minoMessagePast !== undefined &&
        date < todayIn(dataset.minoTimeZone ?? 'UTC')
        ? dataset.minoMessagePast
        : '';
}

function errorOf(input: Field): string {
    const { dataset, validity } = input;
    const value = valueOf(input);
    const isRequired =
        input.required || siblingValue(input, dataset.minoRequiredWith) !== '';

    if (value === '' && isRequired) {
        return dataset.minoMessageRequired ?? '';
    }
    if (
        dataset.minoMatch &&
        siblingValue(input, dataset.minoMatch) !== input.value
    ) {
        return dataset.minoMessageMatch ?? '';
    }
    if (value === '') {
        return '';
    }
    if (
        validity.typeMismatch ||
        validity.patternMismatch ||
        validity.badInput ||
        validity.rangeUnderflow ||
        validity.rangeOverflow ||
        (input.type === 'email' && !COMPLETE_EMAIL.test(value))
    ) {
        return dataset.minoMessageInvalid ?? '';
    }

    return 'minLength' in input && value.length < input.minLength
        ? (dataset.minoMessageShort ?? '')
        : dateErrorOf(input, value);
}

function isShown(input: Field): boolean {
    return input.closest('[hidden]') === null;
}

function isInvalid(input: Field): boolean {
    return input.getAttribute('aria-invalid') === 'true';
}

function check(input: Field): void {
    const message = errorOf(input);
    const error = document.getElementById(`${input.id}-error`);

    if (error !== null) {
        error.textContent = message;
        error.hidden = message === '';
    }
    if (message === '') {
        input.removeAttribute('aria-invalid');
    } else {
        input.setAttribute('aria-invalid', 'true');
    }
}

function showPassword(toggle: HTMLElement, isVisible: boolean): void {
    const input = toggle.previousElementSibling;
    const label = toggle.querySelector(TOGGLE_LABEL);
    if (!(input instanceof HTMLInputElement) || label === null) {
        return;
    }

    input.type = isVisible ? 'text' : 'password';
    label.textContent =
        (isVisible
            ? toggle.dataset.minoLabelHide
            : toggle.dataset.minoLabelShow) ?? '';
}

function bindToggles(form: HTMLFormElement): HTMLElement[] {
    const toggles = [...form.querySelectorAll<HTMLElement>(TOGGLE)];
    for (const toggle of toggles) {
        const input = toggle.previousElementSibling;
        toggle.hidden = false;
        toggle.addEventListener('click', () => {
            showPassword(
                toggle,
                input instanceof HTMLInputElement && input.type === 'password',
            );
        });
    }

    return toggles;
}

const bound = new WeakSet<HTMLFormElement>();

export function bindForm(form: HTMLFormElement): void {
    if (bound.has(form)) {
        return;
    }
    bound.add(form);
    const fields = [...form.querySelectorAll<Field>(FIELD)];
    const toggles = bindToggles(form);
    let isPressing = false;

    form.noValidate = true;
    form.addEventListener('pointerdown', ({ target }) => {
        isPressing =
            target instanceof Element && target.closest('a, button') !== null;
    });
    for (const event of ['pointerup', 'pointercancel']) {
        window.addEventListener(event, () => {
            isPressing = false;
        });
    }

    for (const field of fields) {
        field.addEventListener('blur', () => {
            if (!isPressing && (valueOf(field) !== '' || isInvalid(field))) {
                check(field);
            }
        });
        field.addEventListener('input', () => {
            for (const other of fields) {
                if (isInvalid(other)) {
                    check(other);
                }
            }
        });
    }

    form.addEventListener('submit', (event) => {
        const shown = fields.filter(isShown);
        shown.forEach(check);
        const firstInvalid = shown.find(isInvalid);
        if (firstInvalid !== undefined) {
            event.preventDefault();
            focusInFreeView(firstInvalid);
            return;
        }
        for (const toggle of toggles) {
            showPassword(toggle, false);
        }
    });
}

document.querySelectorAll<HTMLFormElement>(FORM).forEach(bindForm);

function showRefused(): void {
    const field = document.querySelector<HTMLElement>(REFUSED);
    if (field) {
        window.requestAnimationFrame(() => focusInFreeView(field));
    }
}

if (document.readyState === 'complete') {
    showRefused();
} else {
    window.addEventListener('load', showRefused, { once: true });
}

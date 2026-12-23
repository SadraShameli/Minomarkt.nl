const FORM = 'form[data-mino-form-check]';
const FIELD = 'input[data-mino-check]';
const TOGGLE = '[data-mino-password-toggle]';
const TOGGLE_LABEL = '[data-mino-password-toggle-label]';
const COMPLETE_EMAIL = /\.\w+$/;

function siblingValue(input: HTMLInputElement, name?: string): string {
    const sibling = name && input.form?.elements.namedItem(name);

    return sibling instanceof HTMLInputElement ? sibling.value : '';
}

function errorOf(input: HTMLInputElement): string {
    const { dataset, validity } = input;
    const isPassword = dataset.minoSecret !== undefined;
    const value = isPassword ? input.value : input.value.trim();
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
        (input.type === 'email' && !COMPLETE_EMAIL.test(value))
    ) {
        return dataset.minoMessageInvalid ?? '';
    }

    return value.length < input.minLength
        ? (dataset.minoMessageShort ?? '')
        : '';
}

function isShown(input: HTMLInputElement): boolean {
    return input.closest('[hidden]') === null;
}

function isInvalid(input: HTMLInputElement): boolean {
    return input.getAttribute('aria-invalid') === 'true';
}

function check(input: HTMLInputElement): void {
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

function bindForm(form: HTMLFormElement): void {
    const fields = [...form.querySelectorAll<HTMLInputElement>(FIELD)];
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
            if (!isPressing && (field.value !== '' || isInvalid(field))) {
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
            firstInvalid.focus();
            return;
        }
        for (const toggle of toggles) {
            showPassword(toggle, false);
        }
    });
}

document.querySelectorAll<HTMLFormElement>(FORM).forEach(bindForm);

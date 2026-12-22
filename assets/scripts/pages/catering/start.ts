import { MOTION_QUERY } from '~/scripts/utils';

enum StartSelector {
    Form = '[data-mino-catering-start]',
    Request = '[data-mino-catering-request]',
    Field = '[data-mino-start-target]',
    FirstInput = '.gform_fields input:not([type="hidden"])',
}

const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';

type StartField = HTMLInputElement | HTMLSelectElement;

function today(): string {
    const now = new Date();

    return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
        .map((part) => String(part).padStart(2, '0'))
        .join('-');
}

function answer({ dataset, value }: StartField): string {
    const pattern = dataset['minoStartPattern'];
    const [year, month, day] = value.split('-');
    if (!pattern || !year || !month || !day) {
        return value;
    }

    return pattern.replace('d', day).replace('m', month).replace('y', year);
}

function copy(field: StartField): void {
    const target = document.getElementById(
        field.dataset['minoStartTarget'] ?? '',
    );
    if (
        field.value === '' ||
        !(
            target instanceof HTMLInputElement ||
            target instanceof HTMLSelectElement
        )
    ) {
        return;
    }

    target.value = answer(field);
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
}

export function initStart(root: HTMLElement): void {
    const form = root.querySelector<HTMLFormElement>(StartSelector.Form);
    const request = root.querySelector<HTMLElement>(StartSelector.Request);
    if (!form || !request) {
        return;
    }

    const fields = Array.from(
        form.querySelectorAll<StartField>(StartSelector.Field),
    );
    for (const field of fields) {
        if (field.type === 'date' && field instanceof HTMLInputElement) {
            field.min = today();
        }
    }
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        fields.forEach(copy);
        request.scrollIntoView({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
        });
        if (window.matchMedia(MOUSE_QUERY).matches) {
            request
                .querySelector<HTMLInputElement>(StartSelector.FirstInput)
                ?.focus({ preventScroll: true });
        }
    });
}

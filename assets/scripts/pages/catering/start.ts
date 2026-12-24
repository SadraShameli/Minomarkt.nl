import { bindCalendars } from '~/scripts/components/calendar';
import { MOTION_QUERY } from '~/scripts/utils';

enum StartSelector {
    Form = '[data-mino-catering-start]',
    Request = '[data-mino-catering-request]',
    Field = '[data-mino-start-target]',
    FirstInput = '.mino-field input',
}

const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';

type StartField = HTMLInputElement | HTMLSelectElement;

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

    target.value = field.value;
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
    bindCalendars(form);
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

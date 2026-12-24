const ROW = '.form-row';
const MESSAGE = '.checkout-inline-error-message';
const MESSAGE_CLASS = 'checkout-inline-error-message';

export function rowOf(field: Element): HTMLElement | null {
    return field.closest<HTMLElement>(ROW);
}

export function hasMessage(field: Element): boolean {
    return Boolean(rowOf(field)?.querySelector(MESSAGE));
}

export function explain(field: Element, text: string): void {
    const message = document.createElement('p');
    message.id = `${field.id}_description`;
    message.className = MESSAGE_CLASS;
    message.textContent = text;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', message.id);
    rowOf(field)?.append(message);
}

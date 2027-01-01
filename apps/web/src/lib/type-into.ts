export function typeInto(input: HTMLInputElement, text: string): void {
    Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
    )?.set?.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

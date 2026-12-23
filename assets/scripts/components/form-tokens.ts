import { request } from '~/scripts/utils';

const TOKEN = 'input[type="hidden"][name$="nonce"]';

export function writeTokens(
    form: HTMLFormElement,
    tokens: Record<string, string>,
): void {
    for (const input of form.querySelectorAll<HTMLInputElement>(TOKEN)) {
        const token = tokens[input.name];
        if (token !== undefined) {
            input.value = token;
        }
    }
}

export function hasTokens(form: HTMLFormElement): boolean {
    return form.querySelector(TOKEN) !== null;
}

export async function renewTokens(form: HTMLFormElement): Promise<void> {
    const page = new DOMParser().parseFromString(
        await request(window.location.href.split('#')[0] ?? '', (response) =>
            response.text(),
        ),
        'text/html',
    );
    writeTokens(
        form,
        Object.fromEntries(
            Array.from(
                page.querySelectorAll<HTMLInputElement>(TOKEN),
                ({ name, value }) => [name, value],
            ),
        ),
    );
}

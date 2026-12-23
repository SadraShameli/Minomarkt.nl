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
    const response = await fetch(window.location.href.split('#')[0] ?? '');
    const page = new DOMParser().parseFromString(
        await response.text(),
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

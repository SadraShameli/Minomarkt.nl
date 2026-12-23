enum FieldSelector {
    Form = '.mino-catalogue-search',
    Input = '[data-mino-list-input]',
    Clear = '[data-mino-list-clear-search]',
    Hidden = 'input[type="hidden"]',
}

const TYPING_PAUSE = 300;

export class SearchFields {
    private readonly forms: readonly HTMLFormElement[];

    private typing = 0;

    private changed: HTMLFormElement | null = null;

    public constructor(
        private readonly search: (url: URL, field: HTMLInputElement) => void,
    ) {
        this.forms = [
            ...document.querySelectorAll<HTMLFormElement>(FieldSelector.Form),
        ];
        for (const form of this.forms) {
            this.listen(form);
        }
        this.showClear();
    }

    public get term(): string {
        return this.input(this.forms[0])?.value.trim() ?? '';
    }

    public get field(): HTMLInputElement | null {
        return this.input(this.forms[0]);
    }

    public get isWaiting(): boolean {
        return this.typing !== 0;
    }

    public get typed(): string {
        return this.input(this.changed)?.value.trim() ?? this.term;
    }

    public stopWaiting(): void {
        window.clearTimeout(this.typing);
        this.typing = 0;
    }

    public update(next: ParentNode, keepsTyped: boolean): void {
        const forms = next.querySelectorAll<HTMLFormElement>(
            FieldSelector.Form,
        );
        this.forms.forEach((form, order) => {
            const other = forms[order];
            if (!other) {
                return;
            }

            form.action = other.action;
            form.querySelectorAll(FieldSelector.Hidden).forEach((field) =>
                field.remove(),
            );
            form.prepend(...other.querySelectorAll(FieldSelector.Hidden));
            const input = this.input(form);
            const value = this.input(other)?.value ?? '';
            if (input && !(keepsTyped && document.activeElement === input)) {
                input.value = value;
            }
        });
        this.changed = null;
        this.showClear();
    }

    private listen(form: HTMLFormElement): void {
        const input = this.input(form);
        input?.addEventListener('input', () => {
            this.showClear();
            this.stopWaiting();
            this.changed = form;
            this.typing = window.setTimeout(
                () => this.send(form),
                TYPING_PAUSE,
            );
        });
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            this.send(form);
            input?.blur();
        });
        form.querySelector(FieldSelector.Clear)?.addEventListener(
            'click',
            () => {
                if (input) {
                    input.value = '';
                    input.focus({ preventScroll: true });
                }
                this.showClear();
                this.send(form);
            },
        );
    }

    public send(form: HTMLFormElement): void {
        this.stopWaiting();
        const url = new URL(form.action);
        for (const [name, value] of new FormData(form)) {
            if (typeof value === 'string' && value.trim() !== '') {
                url.searchParams.set(name, value.trim());
            }
        }
        const input = this.input(form);
        if (input) {
            this.search(url, input);
        }
    }

    private input(
        form: HTMLFormElement | null | undefined,
    ): HTMLInputElement | null {
        return (
            form?.querySelector<HTMLInputElement>(FieldSelector.Input) ?? null
        );
    }

    private showClear(): void {
        for (const form of this.forms) {
            form.querySelector(FieldSelector.Clear)?.toggleAttribute(
                'hidden',
                !this.input(form)?.value,
            );
        }
    }
}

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

    public constructor(
        root: HTMLElement,
        private readonly search: (url: string) => void,
    ) {
        this.forms = [
            ...root.querySelectorAll<HTMLFormElement>(FieldSelector.Form),
        ];
        for (const form of this.forms) {
            this.listen(form);
        }
        this.showClear();
    }

    public get term(): string {
        return this.input(this.forms[0])?.value.trim() ?? '';
    }

    public stopWaiting(): void {
        window.clearTimeout(this.typing);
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
        this.showClear();
    }

    private listen(form: HTMLFormElement): void {
        const input = this.input(form);
        input?.addEventListener('input', () => {
            this.showClear();
            this.stopWaiting();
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

    private send(form: HTMLFormElement): void {
        this.stopWaiting();
        const url = new URL(form.action);
        for (const [name, value] of new FormData(form)) {
            if (typeof value === 'string' && value.trim() !== '') {
                url.searchParams.set(name, value.trim());
            }
        }
        this.search(url.href);
    }

    private input(form: HTMLFormElement | undefined): HTMLInputElement | null {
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

import { GlidingDialog } from '~/scripts/utils';

enum WindowSelector {
    Dialog = '[data-mino-catalogue-filters]',
    Open = '[data-mino-catalogue-filters-open]',
    Close = '[data-mino-catalogue-filters-close]',
    Form = '[data-mino-catalogue-filters-form]',
    Body = '[data-mino-catalogue-filters-body]',
    Count = '[data-mino-catalogue-filters-count]',
    Group = '[data-mino-option-group]',
    More = '[data-mino-option-more]',
    MoreLabel = '[data-mino-option-more-label]',
}

const OPEN_GROUP_CLASS = 'mino-product-options__group--open';
const LIST_MARK = '[]';
const CATEGORY = '_product_category';
const CATEGORY_LIST = `${CATEGORY}${LIST_MARK}`;
const ALLERGENS = '_product_allergens';
const SEPARATOR = ',';

interface FilterWindowEvents {
    changed: (url: string, isFirst: boolean) => void;
    closed: () => void;
}

export class FilterWindow {
    private readonly glide: GlidingDialog;

    private hasChanged = false;

    private start: string | null = null;

    private unlisted: readonly string[] = [];

    private readonly removed = new Set<string>();

    private constructor(
        private readonly dialog: HTMLDialogElement,
        private readonly form: HTMLFormElement,
        private readonly body: HTMLElement,
        private readonly events: FilterWindowEvents,
    ) {
        this.glide = new GlidingDialog(dialog, WindowSelector.Close);
        document.addEventListener('click', ({ target }) => {
            if (
                target instanceof Element &&
                target.closest(WindowSelector.Open)
            ) {
                this.open();
            }
        });
        dialog.addEventListener('close', () => {
            if (this.hasChanged) {
                this.events.closed();
            }
        });
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            this.glide.close();
        });
        form.addEventListener('change', () => {
            this.events.changed(this.address(), !this.hasChanged);
            this.hasChanged = true;
        });
    }

    public static mount(events: FilterWindowEvents): FilterWindow | null {
        const dialog = document.querySelector<HTMLDialogElement>(
            WindowSelector.Dialog,
        );
        const form = dialog?.querySelector<HTMLFormElement>(
            WindowSelector.Form,
        );
        const body = form?.querySelector<HTMLElement>(WindowSelector.Body);

        return dialog && form && body
            ? new FilterWindow(dialog, form, body, events)
            : null;
    }

    public contains(element: Element): boolean {
        return this.dialog.contains(element);
    }

    public restore(): void {
        this.form.reset();
        this.forget();
    }

    public chosen(): Map<string, string> {
        const chosen = new Map<string, string>();
        for (const [name, value] of new FormData(this.form)) {
            if (typeof value === 'string' && name.endsWith(LIST_MARK)) {
                const parameter = name.slice(0, -LIST_MARK.length);
                const before = chosen.get(parameter);
                chosen.set(
                    parameter,
                    before === undefined ? value : before + SEPARATOR + value,
                );
            }
        }

        return chosen;
    }

    public update(next: ParentNode): void {
        const dialog = next.querySelector(WindowSelector.Dialog);
        const form = dialog?.querySelector<HTMLFormElement>(
            WindowSelector.Form,
        );
        const body = dialog?.querySelector(WindowSelector.Body);
        if (!form || !body) {
            return;
        }

        const { activeElement } = document;
        const focused =
            activeElement instanceof HTMLInputElement &&
            this.body.contains(activeElement)
                ? activeElement
                : null;
        const isMoreFocused =
            activeElement?.matches(WindowSelector.More) === true;
        const unfolded = [
            ...this.body.querySelectorAll<HTMLElement>(`.${OPEN_GROUP_CLASS}`),
        ].map((group) => group.dataset.minoOptionGroup ?? '');
        const { scrollTop } = this.body;

        this.forget();
        this.form.action = form.action;
        this.body.replaceChildren(...body.childNodes);
        unfolded.forEach((name) => this.unfold(name));
        this.body.scrollTop = scrollTop;
        if (focused) {
            this.body
                .querySelector<HTMLElement>(
                    `[name="${CSS.escape(focused.name)}"][value="${CSS.escape(focused.value)}"]`,
                )
                ?.focus({ preventScroll: true });
        } else if (isMoreFocused) {
            this.body
                .querySelector<HTMLElement>(WindowSelector.More)
                ?.focus({ preventScroll: true });
        }

        const count = this.dialog.querySelector(WindowSelector.Count);
        if (count) {
            count.textContent =
                dialog?.querySelector(WindowSelector.Count)?.textContent ?? '';
        }
    }

    public startFrom(address: string, choice = ''): void {
        const categories = choice.split(SEPARATOR).filter(Boolean);
        const boxes = this.boxes.filter(({ name }) => name === CATEGORY_LIST);
        for (const box of this.boxes) {
            box.checked = boxes.includes(box) && categories.includes(box.value);
        }
        this.start = address;
        this.unlisted = categories.filter(
            (category) => !boxes.some(({ value }) => value === category),
        );
    }

    public addressWithout(choice: string): string {
        for (const box of this.boxes) {
            if (box.value === choice) {
                box.checked = false;
            }
        }
        this.removed.add(choice);

        return this.address();
    }

    private get boxes(): readonly HTMLInputElement[] {
        return [
            ...this.form.querySelectorAll<HTMLInputElement>(
                `input[name$="${LIST_MARK}"]`,
            ),
        ];
    }

    private open(): void {
        this.hasChanged = false;
        this.glide.open();
        this.body.scrollTop = 0;
    }

    private address(): string {
        const url = new URL(this.start ?? this.form.action);
        url.search = '';
        for (const [name, value] of this.start ? [] : new FormData(this.form)) {
            if (typeof value === 'string' && !name.endsWith(LIST_MARK)) {
                url.searchParams.set(
                    name,
                    name === ALLERGENS ? this.withoutRemoved(value) : value,
                );
            }
        }
        this.chosen().forEach((value, name) => {
            url.searchParams.set(name, value);
        });
        if (this.unlisted.length > 0) {
            const listed = url.searchParams.get(CATEGORY);
            url.searchParams.set(
                CATEGORY,
                [...(listed ? [listed] : []), ...this.unlisted].join(SEPARATOR),
            );
        }

        return url.href;
    }

    private withoutRemoved(values: string): string {
        return values
            .split(SEPARATOR)
            .filter((value) => !this.removed.has(value))
            .join(SEPARATOR);
    }

    private forget(): void {
        this.start = null;
        this.unlisted = [];
        this.removed.clear();
    }

    private unfold(name: string): void {
        const group = this.body.querySelector<HTMLElement>(
            `[data-mino-option-group="${CSS.escape(name)}"]`,
        );
        const more = group?.querySelector<HTMLElement>(WindowSelector.More);
        const label = more?.querySelector(WindowSelector.MoreLabel);
        if (group && more && label) {
            group.classList.add(OPEN_GROUP_CLASS);
            more.setAttribute('aria-expanded', 'true');
            label.textContent = more.dataset.minoLabelLess ?? '';
        }
    }
}

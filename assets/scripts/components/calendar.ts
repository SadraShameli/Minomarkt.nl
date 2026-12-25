import chevron from '~/icons/line/chevron.svg?raw';
import { freeView, MOTION_QUERY, on } from '~/scripts/utils';

import { addDays, DateFormat, earliestDate, todayIn } from './date-format';

const GAP = 8;
const EDGE = 12;
const CARD = '[data-mino-form-name]';
const WEEK = 7;
const FIRST_MONDAY = new Date(2024, 0, 1);

const KEY_DAYS: Readonly<Record<string, number>> = {
    ArrowDown: WEEK,
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -WEEK,
};
const KEY_MONTHS: Readonly<Record<string, number>> = {
    PageDown: 1,
    PageUp: -1,
};

function addMonths(date: Date, months: number): Date {
    const lastDay = new Date(
        date.getFullYear(),
        date.getMonth() + months + 1,
        0,
    );

    return new Date(
        lastDay.getFullYear(),
        lastDay.getMonth(),
        Math.min(date.getDate(), lastDay.getDate()),
    );
}

function element(
    tag: 'button' | 'div' | 'span',
    className: string,
    text = '',
): HTMLElement {
    const created = document.createElement(tag);
    created.className = className;
    created.textContent = text;
    if (created instanceof HTMLButtonElement) {
        created.type = 'button';
    }

    return created;
}

class Calendar {
    private readonly locale = document.documentElement.lang;

    private readonly today: Date;

    private readonly earliest: Date;

    private readonly panel = element('div', 'mino-calendar');

    private readonly title = element('div', 'mino-calendar__title');

    private readonly days = element('div', 'mino-calendar__days');

    private readonly previous = this.stepButton(-1);

    private readonly next = this.stepButton(1);

    private readonly format: DateFormat;

    private shown: Date;

    private isReturning = false;

    public constructor(private readonly input: HTMLInputElement) {
        this.today = todayIn(input.dataset.minoTimeZone);
        this.earliest = earliestDate(input.dataset);
        this.shown = this.earliest;
        this.format = new DateFormat(input.dataset['minoDate'] ?? '');
        this.build();
        input.inputMode = 'none';
        input.autocomplete = 'off';
        input.setAttribute('aria-haspopup', 'dialog');
        input.addEventListener('focus', () => {
            if (
                !this.isReturning &&
                input.getAttribute('aria-invalid') !== 'true'
            ) {
                this.open();
            }
        });
        input.addEventListener('click', () => this.open());
        input.addEventListener('keydown', (event) => {
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                this.open();
                this.focusShown();
            } else if (event.key === 'Escape') {
                this.close();
            }
        });
        input.addEventListener('input', () => {
            const typed = this.format.parse(input.value);
            if (typed && !this.panel.hidden) {
                this.show(typed);
            }
        });
        const placed = new AbortController();
        const { signal } = placed;
        document.addEventListener(
            'pointerdown',
            ({ target }) => {
                if (
                    target instanceof Node &&
                    target !== input &&
                    !this.panel.contains(target)
                ) {
                    this.close();
                }
            },
            { signal },
        );
        on(
            'mino:form:placed',
            () => {
                if (!input.isConnected) {
                    placed.abort();
                    this.panel.remove();
                }
            },
            signal,
        );
        for (const part of [input, this.panel]) {
            part.addEventListener('focusout', ({ relatedTarget }) => {
                if (
                    relatedTarget instanceof Node &&
                    relatedTarget !== input &&
                    !this.panel.contains(relatedTarget)
                ) {
                    this.close();
                }
            });
        }
        window.addEventListener(
            'resize',
            () => {
                if (!this.panel.hidden) {
                    this.place();
                }
            },
            { signal },
        );
    }

    private build(): void {
        const header = element('div', 'mino-calendar__header');
        this.title.setAttribute('aria-live', 'polite');
        header.append(this.previous, this.title, this.next);

        const weekdays = element('div', 'mino-calendar__weekdays');
        weekdays.setAttribute('aria-hidden', 'true');
        const weekday = new Intl.DateTimeFormat(this.locale, {
            weekday: 'short',
        });
        for (let day = 0; day < WEEK; day++) {
            weekdays.append(
                element(
                    'span',
                    'mino-calendar__weekday',
                    weekday.format(addDays(FIRST_MONDAY, day)),
                ),
            );
        }

        this.panel.hidden = true;
        this.panel.setAttribute('role', 'dialog');
        this.panel.setAttribute(
            'aria-label',
            this.input.labels?.[0]?.textContent.trim() ?? '',
        );
        this.panel.append(header, weekdays, this.days);
        this.panel.addEventListener('keydown', (event) => this.onKey(event));
        document.body.append(this.panel);
    }

    private stepButton(months: number): HTMLButtonElement {
        const button = document.createElement('button');
        button.type = 'button';
        button.className =
            months > 0
                ? 'mino-calendar__step mino-calendar__step--next'
                : 'mino-calendar__step';
        button.innerHTML = chevron;
        button.setAttribute(
            'aria-label',
            new Intl.RelativeTimeFormat(document.documentElement.lang, {
                numeric: 'auto',
            }).format(months, 'month'),
        );
        button.addEventListener('click', () =>
            this.show(addMonths(this.shown, months)),
        );

        return button;
    }

    private open(): void {
        if (!this.panel.hidden) {
            return;
        }

        this.show(this.format.parse(this.input.value) ?? this.earliest);
        this.panel.hidden = false;
        this.place();
    }

    private close(): void {
        this.panel.hidden = true;
    }

    private closeToInput(): void {
        this.isReturning = true;
        this.input.focus({ preventScroll: true });
        this.isReturning = false;
        this.close();
    }

    private show(date: Date): void {
        this.shown = date < this.earliest ? this.earliest : date;
        const chosen = this.format.parse(this.input.value)?.getTime();
        const first = new Date(
            this.shown.getFullYear(),
            this.shown.getMonth(),
            1,
        );
        const count = addDays(addMonths(first, 1), -1).getDate();
        const full = new Intl.DateTimeFormat(this.locale, {
            dateStyle: 'full',
        });
        this.title.textContent = new Intl.DateTimeFormat(this.locale, {
            month: 'long',
            year: 'numeric',
        }).format(first);
        this.previous.disabled = first <= this.earliest;
        this.days.replaceChildren(
            ...Array.from({ length: count }, (_, index) => {
                const day = addDays(first, index);
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'mino-calendar__day';
                button.textContent = String(day.getDate());
                button.disabled = day < this.earliest;
                button.tabIndex =
                    day.getTime() === this.shown.getTime() ? 0 : -1;
                button.setAttribute('aria-label', full.format(day));
                button.setAttribute(
                    'aria-pressed',
                    String(day.getTime() === chosen),
                );
                if (day.getTime() === this.today.getTime()) {
                    button.setAttribute('aria-current', 'date');
                }
                if (index === 0) {
                    button.style.gridColumnStart = String(
                        ((first.getDay() + WEEK - 1) % WEEK) + 1,
                    );
                }
                button.addEventListener('click', () => this.choose(day));

                return button;
            }),
        );
    }

    private choose(day: Date): void {
        this.input.value = this.format.format(day);
        this.input.dispatchEvent(new Event('input', { bubbles: true }));
        this.input.dispatchEvent(new Event('change', { bubbles: true }));
        this.closeToInput();
    }

    private focusShown(): void {
        this.days
            .querySelector<HTMLElement>('[tabindex="0"]')
            ?.focus({ preventScroll: true });
    }

    private onKey(event: KeyboardEvent): void {
        const { key } = event;
        if (key === 'Escape') {
            this.closeToInput();

            return;
        }

        const isOnDay =
            event.target instanceof Node && this.days.contains(event.target);
        const days = KEY_DAYS[key];
        const months = KEY_MONTHS[key];
        if (!isOnDay || (days === undefined && months === undefined)) {
            return;
        }

        event.preventDefault();
        this.show(
            days === undefined
                ? addMonths(this.shown, months ?? 0)
                : addDays(this.shown, days),
        );
        this.focusShown();
    }

    private place(): void {
        const field = this.input.getBoundingClientRect();
        const labelTop =
            this.input.labels?.[0]?.getBoundingClientRect().top ?? field.top;
        const height = this.panel.offsetHeight + GAP;
        const missing = height + GAP - (window.innerHeight - field.bottom);
        const above = labelTop - freeView(field).top;
        const isAbove = missing > 0 && above >= height;
        const top = isAbove ? labelTop - height : field.bottom + GAP;
        const { right, width } = (
            this.input.closest(CARD) ?? document.documentElement
        ).getBoundingClientRect();
        const spare = Math.max(0, (width - this.panel.offsetWidth) / 2);
        const farthest =
            right - this.panel.offsetWidth - Math.min(EDGE, spare);
        this.panel.style.top = `${String(top + window.scrollY)}px`;
        this.panel.style.left = `${String(Math.max(EDGE, Math.min(field.left, farthest)))}px`;
        if (missing > 0 && !isAbove) {
            window.scrollBy({
                behavior: window.matchMedia(MOTION_QUERY).matches
                    ? 'smooth'
                    : 'instant',
                top: Math.min(missing, above),
            });
        }
    }
}

const bound = new WeakSet<HTMLInputElement>();

export function bindCalendars(root: ParentNode): void {
    root.querySelectorAll<HTMLInputElement>('input[data-mino-date]').forEach(
        (input) => {
            if (!bound.has(input)) {
                bound.add(input);
                new Calendar(input);
            }
        },
    );
}

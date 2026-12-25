import {
    ActiveMarker,
    type ActiveMarkerClasses,
} from '~/scripts/components/active-marker';
import { MOTION_QUERY } from '~/scripts/utils';

const CHOICE_SELECTOR = '[data-mino-list-choice]';
const ACTIVE_SELECTOR = '[aria-current]';
const SEVERAL = 'several';
const SEPARATOR = ',';
const NEARLY_THERE = 56;
const STATE_ATTRIBUTES = ['href', 'role', 'aria-current', 'aria-disabled'];
const MARKER_CLASSES: ActiveMarkerClasses = {
    marked: 'mino-list-bar__choices--marked',
    marker: 'mino-list-bar__marker',
    moving: 'mino-list-bar__marker--moving',
};

export function centredIn(row: HTMLElement, choice: HTMLElement): number {
    const { clientWidth, scrollWidth } = row;
    const end = scrollWidth - clientWidth;
    const left = choice.offsetLeft - (clientWidth - choice.offsetWidth) / 2;
    if (end - left < NEARLY_THERE) {
        return end;
    }

    return left < NEARLY_THERE ? 0 : left;
}

function copyAttributes(from: HTMLElement, to: HTMLElement): void {
    for (const name of STATE_ATTRIBUTES) {
        const value = from.getAttribute(name);
        if (value === null) {
            to.removeAttribute(name);
        } else {
            to.setAttribute(name, value);
        }
    }
}

export class ListChoices {
    private readonly marker: ActiveMarker | null;

    public constructor(
        private readonly container: HTMLElement,
        markerClasses = MARKER_CLASSES,
    ) {
        const active = this.active;
        this.marker =
            active && !this.isSeveral
                ? new ActiveMarker(container, active, markerClasses)
                : null;
    }

    private get isSeveral(): boolean {
        return this.container.dataset.minoListChoices === SEVERAL;
    }

    private get active(): HTMLElement | null {
        return this.container.querySelector<HTMLElement>(ACTIVE_SELECTOR);
    }

    private byValue(container: HTMLElement): Map<string, HTMLElement> {
        return new Map(
            [...container.querySelectorAll<HTMLElement>(CHOICE_SELECTOR)].map(
                (choice) => [choice.dataset.minoListChoice ?? '', choice],
            ),
        );
    }

    private get activeOnes(): ReadonlySet<HTMLElement> {
        return new Set(
            this.container.querySelectorAll<HTMLElement>(ACTIVE_SELECTOR),
        );
    }

    public get values(): readonly string[] {
        return [...this.activeOnes].map(
            (choice) => choice.dataset.minoListChoice ?? '',
        );
    }

    public contains(element: Element): boolean {
        return this.container.contains(element);
    }

    public valueAfter(choice: HTMLElement): string {
        const value = choice.dataset.minoListChoice ?? '';
        if (value === '' || !this.isSeveral) {
            return value;
        }

        const values = this.values.filter((active) => active !== '');

        return (
            values.includes(value)
                ? values.filter((active) => active !== value)
                : [...values, value]
        ).join(SEPARATOR);
    }

    public mark(value: string): void {
        const before = this.activeOnes;
        const values = this.isSeveral ? value.split(SEPARATOR) : [value];
        for (const [name, choice] of this.byValue(this.container)) {
            if (values.includes(name)) {
                choice.setAttribute('aria-current', 'true');
            } else {
                choice.removeAttribute('aria-current');
            }
        }
        this.showChange(before);
    }

    public update(next: HTMLElement): void {
        const choices = this.byValue(this.container);
        const before = this.activeOnes;
        for (const [value, choice] of this.byValue(next)) {
            const current = choices.get(value);
            if (current) {
                copyAttributes(choice, current);
                choices.delete(value);
            } else {
                this.container.append(choice);
            }
        }
        choices.forEach((choice) => choice.remove());
        this.showChange(before);
    }

    private showChange(before: ReadonlySet<HTMLElement>): void {
        const active = this.active;
        if (active) {
            this.marker?.moveTo(active);
        }
        const chosen = [...this.activeOnes].find(
            (choice) => !before.has(choice),
        );
        if (chosen) {
            this.showInRow(chosen);
        }
    }

    private showInRow(choice: HTMLElement): void {
        const { clientWidth, scrollLeft, scrollWidth } = this.container;
        const edge = parseFloat(
            getComputedStyle(this.container).paddingInlineStart,
        );
        const isCut =
            choice.offsetLeft < scrollLeft + edge ||
            choice.offsetLeft + choice.offsetWidth >
                scrollLeft + clientWidth - edge;
        if (scrollWidth > clientWidth && isCut) {
            this.container.scrollTo({
                behavior: window.matchMedia(MOTION_QUERY).matches
                    ? 'smooth'
                    : 'instant',
                left: centredIn(this.container, choice),
            });
        }
    }
}

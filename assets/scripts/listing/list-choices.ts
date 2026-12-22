import { ActiveMarker } from '~/scripts/components/active-marker';
import { MOTION_QUERY } from '~/scripts/utils';

const CHOICE_SELECTOR = '[data-mino-list-choice]';
const ACTIVE_SELECTOR = '[aria-current]';
const STATE_ATTRIBUTES = ['href', 'role', 'aria-current', 'aria-disabled'];
const MARKER_CLASSES = {
    marked: 'mino-list-bar__choices--marked',
    marker: 'mino-list-bar__marker',
    moving: 'mino-list-bar__marker--moving',
};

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

    public constructor(private readonly container: HTMLElement) {
        const active = this.active;
        this.marker = active
            ? new ActiveMarker(container, active, MARKER_CLASSES)
            : null;
    }

    private get active(): HTMLElement | null {
        return this.container.querySelector<HTMLElement>(ACTIVE_SELECTOR);
    }

    public update(next: HTMLElement): void {
        const choices =
            this.container.querySelectorAll<HTMLElement>(CHOICE_SELECTOR);
        next.querySelectorAll<HTMLElement>(CHOICE_SELECTOR).forEach(
            (choice, index) => {
                const current = choices[index];
                if (current) {
                    copyAttributes(choice, current);
                }
            },
        );
        const active = this.active;
        if (active) {
            this.marker?.moveTo(active);
            this.showInRow(active);
        }
    }

    private showInRow(choice: HTMLElement): void {
        const { clientWidth, scrollWidth } = this.container;
        if (scrollWidth > clientWidth) {
            this.container.scrollTo({
                behavior: window.matchMedia(MOTION_QUERY).matches
                    ? 'smooth'
                    : 'instant',
                left:
                    choice.offsetLeft - (clientWidth - choice.offsetWidth) / 2,
            });
        }
    }
}

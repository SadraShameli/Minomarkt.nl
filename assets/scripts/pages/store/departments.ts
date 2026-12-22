import { HeldSection } from '~/scripts/pages/held-section';
import { DESKTOP_QUERY } from '~/scripts/utils';

enum DepartmentSelector {
    View = '[data-mino-departments]',
    Item = '[data-mino-department]',
    Toggle = '[data-mino-department-toggle]',
    Name = '[data-mino-department-name]',
}

const OPEN_CLASS = 'is-open';
const SCREENS_PER_ITEM = 0.45;
const RELEASE_EVENTS = ['scrollend', 'wheel', 'touchmove', 'keydown'] as const;

class Departments {
    private readonly desktop = window.matchMedia(DESKTOP_QUERY);

    private readonly held: HeldSection | null;

    private isChosen = false;

    public constructor(
        view: HTMLElement,
        private readonly items: readonly HTMLElement[],
    ) {
        this.held = HeldSection.around(view, () =>
            this.desktop.matches
                ? window.innerHeight * SCREENS_PER_ITEM * items.length
                : 0,
        );
        items.forEach((item, index) => {
            item.querySelector(DepartmentSelector.Toggle)?.addEventListener(
                'click',
                () => this.choose(item, index),
            );
        });
        if (this.held) {
            window.addEventListener('scroll', () => this.follow(), {
                passive: true,
            });
            for (const name of RELEASE_EVENTS) {
                window.addEventListener(
                    name,
                    () => {
                        this.isChosen = false;
                    },
                    { passive: true },
                );
            }
        }
    }

    private choose(item: HTMLElement, index: number): void {
        this.open(item);
        item.querySelector<HTMLElement>(DepartmentSelector.Name)?.focus({
            preventScroll: true,
        });
        if (this.held?.isHolding === true) {
            this.isChosen = true;
            this.held.scrollTo((index + 0.5) / this.items.length);
        }
    }

    private follow(): void {
        if (this.isChosen || this.held?.isHolding !== true) {
            return;
        }

        const index = Math.floor(this.held.progress() * this.items.length);
        const item = this.items[Math.min(this.items.length - 1, index)];
        if (item) {
            this.open(item);
        }
    }

    private open(chosen: HTMLElement): void {
        for (const item of this.items) {
            const isOpen = item === chosen;
            item.classList.toggle(OPEN_CLASS, isOpen);
            item.querySelector(DepartmentSelector.Toggle)?.setAttribute(
                'aria-expanded',
                String(isOpen),
            );
        }
    }
}

export function initDepartments(root: HTMLElement): void {
    const view = root.querySelector<HTMLElement>(DepartmentSelector.View);
    if (view) {
        new Departments(
            view,
            Array.from(
                view.querySelectorAll<HTMLElement>(DepartmentSelector.Item),
            ),
        );
    }
}

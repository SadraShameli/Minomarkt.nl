import { HeldSteps } from '~/scripts/pages/held-steps';
import { DESKTOP_QUERY } from '~/scripts/utils';

enum DepartmentSelector {
    View = '[data-mino-departments]',
    Item = '[data-mino-department]',
    Toggle = '[data-mino-department-toggle]',
    Name = '[data-mino-department-name]',
}

const OPEN_CLASS = 'is-open';

function open(items: readonly HTMLElement[], chosen: number): void {
    items.forEach((item, index) => {
        const isOpen = index === chosen;
        item.classList.toggle(OPEN_CLASS, isOpen);
        item.querySelector(DepartmentSelector.Toggle)?.setAttribute(
            'aria-expanded',
            String(isOpen),
        );
    });
}

export function initDepartments(root: HTMLElement): void {
    const view = root.querySelector<HTMLElement>(DepartmentSelector.View);
    if (!view) {
        return;
    }

    const desktop = window.matchMedia(DESKTOP_QUERY);
    const items = Array.from(
        view.querySelectorAll<HTMLElement>(DepartmentSelector.Item),
    );
    const steps = new HeldSteps(view, {
        count: items.length,
        isStepping: () => desktop.matches,
        show: (index) => open(items, index),
    });
    items.forEach((item, index) => {
        item.querySelector(DepartmentSelector.Toggle)?.addEventListener(
            'click',
            () => {
                steps.choose(index);
                item.querySelector<HTMLElement>(DepartmentSelector.Name)?.focus(
                    { preventScroll: true },
                );
            },
        );
    });
}

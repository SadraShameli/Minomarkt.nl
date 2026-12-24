enum DepartmentSelector {
    View = '[data-mino-departments]',
    Item = '[data-mino-department]',
    Toggle = '[data-mino-department-toggle]',
    Name = '[data-mino-department-name]',
}

const OPEN_CLASS = 'is-open';

function open(items: readonly HTMLElement[], chosen: HTMLElement): void {
    for (const item of items) {
        const isOpen = item === chosen;
        item.classList.toggle(OPEN_CLASS, isOpen);
        item.querySelector(DepartmentSelector.Toggle)?.setAttribute(
            'aria-expanded',
            String(isOpen),
        );
    }
}

export function initDepartments(root: HTMLElement): void {
    const items = Array.from(
        root.querySelectorAll<HTMLElement>(
            `${DepartmentSelector.View} ${DepartmentSelector.Item}`,
        ),
    );
    for (const item of items) {
        item.querySelector(DepartmentSelector.Toggle)?.addEventListener(
            'click',
            () => {
                open(items, item);
                item.querySelector<HTMLElement>(DepartmentSelector.Name)?.focus(
                    { preventScroll: true },
                );
            },
        );
    }
}

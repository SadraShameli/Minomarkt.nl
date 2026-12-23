import { fold } from './fold';

function isOpen(item: HTMLDetailsElement): boolean {
    return item.open && item.dataset['minoFolding'] !== 'closing';
}

function toggle(item: HTMLDetailsElement, opens: boolean): void {
    fold({
        box: item,
        opens,
        show: (visible) => {
            item.open = visible;
        },
    });
}

export function foldDetails(items: HTMLDetailsElement[]): void {
    for (const item of items) {
        item.removeAttribute('name');
        item.querySelector('summary')?.addEventListener('click', (event) => {
            event.preventDefault();
            const opens = !isOpen(item);
            items
                .filter((other) => other !== item && isOpen(other))
                .forEach((other) => toggle(other, false));
            toggle(item, opens);
        });
    }
}

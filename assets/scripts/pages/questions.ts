import { fold } from '~/scripts/utils';

enum QuestionSelector {
    Group = '[data-mino-questions]',
    Item = 'details',
    Question = 'summary',
}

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

export function initQuestions(root: HTMLElement): void {
    for (const group of root.querySelectorAll<HTMLElement>(
        QuestionSelector.Group,
    )) {
        const items = Array.from(
            group.querySelectorAll<HTMLDetailsElement>(QuestionSelector.Item),
        );
        for (const item of items) {
            item.querySelector(QuestionSelector.Question)?.addEventListener(
                'click',
                (event) => {
                    event.preventDefault();
                    const opens = !isOpen(item);
                    items
                        .filter((other) => other !== item && isOpen(other))
                        .forEach((other) => toggle(other, false));
                    toggle(item, opens);
                },
            );
        }
    }
}

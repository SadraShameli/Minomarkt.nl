import { foldDetails } from '~/scripts/utils';

const QUESTIONS_SELECTOR = '[data-mino-questions]';

export function initQuestions(root: HTMLElement): void {
    for (const group of root.querySelectorAll<HTMLElement>(
        QUESTIONS_SELECTOR,
    )) {
        foldDetails(Array.from(group.querySelectorAll('details')));
    }
}

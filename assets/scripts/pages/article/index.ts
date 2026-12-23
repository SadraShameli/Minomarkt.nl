import { initReadingBar } from '~/scripts/reading';

import { ReadingProgress } from './reading-progress';

export function init(root: HTMLElement): void {
    ReadingProgress.mount(root);

    const text = root.querySelector<HTMLElement>('[data-mino-article-body]');
    const bar = document.querySelector<HTMLElement>('[data-mino-reading-bar]');
    if (text && bar) {
        initReadingBar(bar, text, { clearsAfterText: true });
    }
}

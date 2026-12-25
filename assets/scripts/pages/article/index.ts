import { initReadingBar, ReadingContents } from '~/scripts/reading';

export function init(root: HTMLElement): void {
    const text = root.querySelector<HTMLElement>('[data-mino-article-body]');
    ReadingContents.mount(null);
    const bar = document.querySelector<HTMLElement>('[data-mino-reading-bar]');
    if (text && bar) {
        initReadingBar(bar, text, { clearsAfterText: true });
    }
}

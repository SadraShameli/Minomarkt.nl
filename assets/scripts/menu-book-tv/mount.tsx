import { createRoot } from 'react-dom/client';

import { MenuPayloadError } from '~/scripts/menu-book-tv/errors';

import { parsePayload } from './data';
import { MenuBookTv } from './MenuBookTv';
import '~/styles/menu-tv/menu-tv.scss';

function mount(root: HTMLElement): void {
    try {
        createRoot(root).render(<MenuBookTv payload={parsePayload(root)} />);
    } catch (error) {
        if (!(error instanceof MenuPayloadError)) {
            throw error;
        }
        console.error(error);
        root.textContent = root.dataset.minoMenuBookTvError ?? error.message;
    } finally {
        root.removeAttribute('aria-busy');
    }
}

function mountAll(): void {
    document
        .querySelectorAll<HTMLElement>('[data-mino-menu-book-tv]')
        .forEach(mount);
}

if (document.readyState !== 'loading') {
    mountAll();
} else {
    document.addEventListener('DOMContentLoaded', mountAll);
}

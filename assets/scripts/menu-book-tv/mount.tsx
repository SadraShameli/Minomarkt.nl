import { createRoot } from 'react-dom/client';

import { loadScreenFonts } from '~/scripts/menu-book-tv/components';
import { MenuPayloadError } from '~/scripts/menu-book-tv/errors';

import { parsePayload } from './data';
import { MenuBookTv } from './MenuBookTv';
import '~/styles/menu-tv/menu-tv.scss';

const ERROR_SELECTOR = 'template[data-mino-menu-book-tv-error]';
const RECEIPT_SELECTOR = '[data-mino-menu-book-tv-receipt]';
const RELOAD_SELECTOR = '[data-mino-menu-book-tv-reload]';

function showError(root: HTMLElement): void {
    const template = root.querySelector<HTMLTemplateElement>(ERROR_SELECTOR);
    root.replaceChildren(...(template ? [template.content] : []));
    root.querySelector(RELOAD_SELECTOR)?.addEventListener('click', () =>
        window.location.reload(),
    );
}

async function mount(root: HTMLElement): Promise<void> {
    try {
        const payload = parsePayload(root);
        await loadScreenFonts();
        createRoot(root).render(
            <MenuBookTv
                payload={payload}
                receiptRoot={document.querySelector<HTMLElement>(
                    RECEIPT_SELECTOR,
                )}
            />,
        );
    } catch (error) {
        if (!(error instanceof MenuPayloadError)) {
            throw error;
        }
        console.error(error);
        showError(root);
    } finally {
        root.removeAttribute('aria-busy');
    }
}

function mountAll(): void {
    document
        .querySelectorAll<HTMLElement>('[data-mino-menu-book-tv]')
        .forEach((root) => void mount(root));
}

if (document.readyState !== 'loading') {
    mountAll();
} else {
    document.addEventListener('DOMContentLoaded', mountAll);
}

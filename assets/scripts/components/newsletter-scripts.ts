import { whenNearViewport } from '~/scripts/utils';

const newsletter = document.querySelector<HTMLElement>(
    'form[data-mino-newsletter]',
);

function loadScripts(): void {
    const scripts = document.querySelectorAll<HTMLScriptElement>(
        'script[type="application/x-mino-newsletter"][data-mino-newsletter-src]',
    );
    for (const placeholder of scripts) {
        const src = placeholder.dataset.minoNewsletterSrc;
        if (!src) continue;

        const script = document.createElement('script');
        for (const attribute of placeholder.attributes) {
            if (
                !['type', 'defer', 'data-mino-newsletter-src'].includes(
                    attribute.name,
                )
            ) {
                script.setAttribute(attribute.name, attribute.value);
            }
        }
        script.async = false;
        script.nonce = placeholder.nonce;
        script.src = src;
        placeholder.replaceWith(script);
    }
}

if (!newsletter) {
    loadScripts();
} else {
    whenNearViewport(newsletter, loadScripts);
    newsletter.addEventListener('focusin', loadScripts, { once: true });
    newsletter.addEventListener('pointerdown', loadScripts, { once: true });
}

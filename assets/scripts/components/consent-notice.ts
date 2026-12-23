import { savedChoice } from '~/scripts/utils';

const SHORT_PHONE_QUERY = '(max-width: 800px) and (max-height: 740px)';
const NOTICE_AREA = '-35% 0px 0px';

function whenThereIsRoom(run: () => void): void {
    const first = document.querySelector('[data-mino-consent-first]');
    if (!first || !window.matchMedia(SHORT_PHONE_QUERY).matches) {
        run();

        return;
    }
    new IntersectionObserver(
        ([entry], observer) => {
            if (entry && !entry.isIntersecting) {
                observer.disconnect();
                if (!savedChoice()) {
                    run();
                }
            }
        },
        { rootMargin: NOTICE_AREA },
    ).observe(first);
}

const template = document.querySelector<HTMLTemplateElement>(
    'template[data-mino-consent]',
);

if (template) {
    const opener = document.querySelector<HTMLElement>(
        '[data-mino-consent-open]',
    );
    const opensNow =
        template.dataset.minoConsentOpens === 'true' && !savedChoice();
    const start = (): void => {
        void import('~/scripts/consent').then(({ initConsent }) =>
            initConsent(template, opener, opensNow),
        );
    };
    if (opensNow) {
        whenThereIsRoom(start);
    } else if (opener) {
        start();
    }
}

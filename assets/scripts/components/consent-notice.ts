import { savedChoice } from '~/scripts/utils';

const template = document.querySelector<HTMLTemplateElement>(
    'template[data-mino-consent]',
);

if (template) {
    const opener = document.querySelector<HTMLElement>(
        '[data-mino-consent-open]',
    );
    const opensNow = !savedChoice();
    if (opensNow || opener) {
        void import('~/scripts/consent').then(({ initConsent }) =>
            initConsent(template, opener, opensNow),
        );
    }
}

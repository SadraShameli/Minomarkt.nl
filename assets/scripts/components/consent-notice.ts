import { isUndecided, whenConsentIsAsked } from '~/scripts/consent/complianz';

const template = document.querySelector<HTMLTemplateElement>(
    'template[data-mino-consent]',
);

if (template) {
    whenConsentIsAsked(() => {
        const opener = document.querySelector<HTMLElement>(
            '[data-mino-consent-open]',
        );
        const opensNow =
            template.dataset.minoConsentOpens === 'true' && isUndecided();
        if (opener || opensNow) {
            void import('~/scripts/consent').then(({ initConsent }) =>
                initConsent(template, opener, opensNow),
            );
        }
    });
}

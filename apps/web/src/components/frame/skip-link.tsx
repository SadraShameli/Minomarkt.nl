import { useTranslations } from 'next-intl';

import { ButtonLink } from '~/components/page/button-link';

export const CONTENT_ID = 'content';

export function SkipLink() {
    const t = useTranslations('frame');

    return (
        <ButtonLink
            as="a"
            className="fixed start-4 top-4 z-60 focus-on-dark not-focus:pointer-events-none not-focus:[clip-path:inset(50%)] focus-visible:-outline-offset-6 print:hidden"
            href={`#${CONTENT_ID}`}
            variant="dark"
        >
            {t('skip')}
        </ButtonLink>
    );
}

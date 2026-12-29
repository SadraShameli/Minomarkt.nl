import { useTranslations } from 'next-intl';

import { PlainLink } from '~/components/page/plain-link';
import { buttonVariants } from '~/components/ui/button';
import { routes } from '~/lib/routes';

import { NEWSLETTER_ANCHOR } from './form-names';

export function NewsletterElsewhere() {
    const t = useTranslations('requests');

    return (
        <PlainLink
            className={buttonVariants({ variant: 'dark' })}
            href={`${routes.home}#${NEWSLETTER_ANCHOR}`}
            rel="noopener"
            target="_blank"
        >
            {t('send.newsletter')}
        </PlainLink>
    );
}

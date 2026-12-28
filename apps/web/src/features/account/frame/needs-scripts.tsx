import { useTranslations } from 'next-intl';

export function NeedsScripts() {
    const t = useTranslations('signIn');

    return (
        <p className="mb-space-16-20 not-noscript:hidden">
            {t('needsScripts')}
        </p>
    );
}

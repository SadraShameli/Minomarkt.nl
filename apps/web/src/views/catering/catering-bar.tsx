import { useTranslations } from 'next-intl';

import { PageBar } from '~/components/frame/page-bar';
import { ButtonLink } from '~/components/page/button-link';

export function CateringBar({
    anchor,
    phone,
    title,
}: {
    readonly anchor: string;
    readonly phone: string;
    readonly title: string;
}) {
    const t = useTranslations('pages');

    return (
        <PageBar aria-label={title} holds={false} role="navigation">
            <ButtonLink
                as="a"
                className="shrink max-[359px]:px-3.5"
                href={`#${anchor}`}
                size="bar"
                variant="dark"
            >
                {title}
            </ButtonLink>
            {phone !== '' && (
                <ButtonLink
                    as="a"
                    className="shrink max-[359px]:px-3.5"
                    href={`tel:${phone}`}
                    size="bar"
                    variant="outline"
                >
                    {t('callUs')}
                </ButtonLink>
            )}
        </PageBar>
    );
}

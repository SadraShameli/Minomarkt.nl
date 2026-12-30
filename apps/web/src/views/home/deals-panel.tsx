import { useTranslations } from 'next-intl';

import { Panel } from '~/components/page/panels';
import { PackageCardRow, type PackageCardRowProps } from '~/features/menu';
import { routes } from '~/lib/routes';

export function DealsPanel({ cards }: Pick<PackageCardRowProps, 'cards'>) {
    const t = useTranslations();
    if (cards.length === 0) {
        return null;
    }

    return (
        <Panel>
            <PackageCardRow
                cards={cards}
                link={{ title: t('common.allPackages'), url: routes.packages }}
                title={t('pages.packages.title')}
            />
        </Panel>
    );
}

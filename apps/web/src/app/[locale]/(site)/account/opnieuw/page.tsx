import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { NeedsScripts } from '~/features/account/frame/needs-scripts';
import { OrderAgainFromLink } from '~/features/order-again';
import { redirect } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';

const Parameter = { Key: 'key', Order: 'order' } as const;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.orderAgain');
    return { referrer: 'strict-origin', title: t('title') };
}

export default async function OrderAgainPage({
    searchParams,
}: PageProps<'/[locale]/account/opnieuw'>) {
    const [asked, t] = await Promise.all([
        searchParams,
        getTranslations('account.orderAgain'),
    ]);
    const key = asked[Parameter.Key];
    const number = asked[Parameter.Order];
    if (typeof number !== 'string' || number === '') {
        redirect({ href: routes.cart, locale: await getLocale() });
    }

    return (
        <Panels>
            <Panel isTall tone={PanelTone.Sand}>
                <NeedsScripts />
                <PageTitle title={t('title')} />
                <p className="mt-3 mb-space-20-24 max-w-[34em] desktop:mt-6 desktop:text-[20px]">
                    {t('text')}
                </p>
                <OrderAgainFromLink
                    order={{
                        key: typeof key === 'string' && key ? key : null,
                        number,
                    }}
                />
            </Panel>
        </Panels>
    );
}

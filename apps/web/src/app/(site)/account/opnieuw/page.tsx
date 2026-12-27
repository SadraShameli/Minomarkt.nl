import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { NeedsScripts } from '~/features/account/frame/needs-scripts';
import { OrderAgainFromLink } from '~/features/order-again';

const Parameter = { Key: 'key', Order: 'order' } as const;

export const metadata: Metadata = {
    referrer: 'strict-origin',
    title: 'Opnieuw bestellen',
};

interface OrderAgainPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

export default async function OrderAgainPage({
    searchParams,
}: OrderAgainPageProps) {
    const { [Parameter.Key]: key, [Parameter.Order]: number } =
        await searchParams;
    if (typeof number !== 'string' || number === '') {
        redirect('/cart/');
    }

    return (
        <Panels>
            <Panel isTall tone={PanelTone.Sand}>
                <NeedsScripts />
                <PageTitle title="Opnieuw bestellen" />
                <p className="mt-3 mb-space-20-24 max-w-[34em] desktop:mt-6 desktop:text-[20px]">
                    We zetten je gerechten in je winkelmandje.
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

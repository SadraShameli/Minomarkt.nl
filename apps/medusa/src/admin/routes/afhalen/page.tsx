import { defineRouteConfig } from '@medusajs/admin-sdk';
import { ShoppingBag } from '@medusajs/icons';
import { Button, Heading, Tabs } from '@medusajs/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import {
    type OpenWindow,
    OrderWindows,
} from '~/admin/components/orders/order-windows';

import { Open } from './board/open';
import { Today } from './board/today';
import { Days } from './days/days';

const TABS = ['today', 'open', 'days'] as const;

export default function PickupPage() {
    const [search, setSearch] = useSearchParams();
    const [opened, setOpened] = useState<OpenWindow | null>(null);
    const { t } = useTranslation('orders');
    const tab = TABS.find((name) => name === search.get('tab')) ?? 'today';
    return (
        <div className="flex flex-col gap-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Heading>{t('board.title')}</Heading>
                <OwnerOnly>
                    <Button asChild size="small">
                        <Link to="/bestelling-invoeren">
                            {t('actions.enter')}
                        </Link>
                    </Button>
                </OwnerOnly>
            </div>
            <Tabs
                onValueChange={(wanted) =>
                    setSearch({ tab: wanted }, { replace: true })
                }
                value={tab}
            >
                <Tabs.List>
                    {TABS.map((name) => (
                        <Tabs.Trigger key={name} value={name}>
                            {t(`board.tabs.${name}`)}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>
                <Tabs.Content
                    className="pt-4"
                    data-keeps-nothing
                    value="today"
                >
                    <Today onOpen={setOpened} />
                </Tabs.Content>
                <Tabs.Content
                    className="pt-4"
                    data-keeps-nothing
                    value="open"
                >
                    <Open onOpen={setOpened} />
                </Tabs.Content>
                <Tabs.Content className="pt-4" value="days">
                    <Days onOpen={setOpened} />
                </Tabs.Content>
            </Tabs>
            <OrderWindows onClose={() => setOpened(null)} window={opened} />
        </div>
    );
}

export const config = defineRouteConfig({
    icon: ShoppingBag,
    label: 'board.title',
    translationNs: 'orders',
});

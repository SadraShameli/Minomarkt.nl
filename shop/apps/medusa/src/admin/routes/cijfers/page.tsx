import { defineRouteConfig } from '@medusajs/admin-sdk';
import { ChartBar } from '@medusajs/icons';
import { Container, Heading, Tabs } from '@medusajs/ui';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';

import { useStaff } from '../../components/access/use-staff.ts';
import { StoredFile } from '../../components/reports/downloads.tsx';
import { useQuestion } from '../../components/reports/use-question.ts';
import { OrderExport } from './parts/order-export.tsx';
import { OwnerFigures } from './parts/owner.tsx';
import { ChosenPeriod } from './parts/period.tsx';
import {
    Deposits,
    Requested,
    RequestedDays,
    Reviews,
} from './parts/requests.tsx';
import { SearchWords } from './parts/search-words.tsx';
import { StandardReports } from './parts/standard.tsx';
import { Today } from './parts/today.tsx';

const TODAY = 'today';

interface Tab {
    readonly Content: ComponentType;
    readonly isForStaff: boolean;
    readonly name: string;
}

const TABS: readonly Tab[] = [
    { Content: Today, isForStaff: true, name: TODAY },
    { Content: ChosenPeriod, isForStaff: false, name: 'period' },
    { Content: OwnerFigures, isForStaff: false, name: 'owner' },
    {
        Content: () => (
            <RequestedDays
                choices={[7, 30, 90, 365]}
                name="points"
                start={30}
            />
        ),
        isForStaff: false,
        name: 'points',
    },
    { Content: Deposits, isForStaff: true, name: 'deposits' },
    {
        Content: () => <Requested name="preorders" query={{}} />,
        isForStaff: true,
        name: 'preorders',
    },
    { Content: Reviews, isForStaff: true, name: 'reviews' },
    { Content: SearchWords, isForStaff: false, name: 'searchWords' },
    { Content: StandardReports, isForStaff: false, name: 'standard' },
    { Content: OrderExport, isForStaff: false, name: 'orders' },
];

export default function FiguresPage() {
    const { t } = useTranslation('reports');
    const { choose, valueOf } = useQuestion();
    const { isOwner, isPending } = useStaff();
    if (isPending) {
        return null;
    }
    const tabs = TABS.filter(({ isForStaff }) => isOwner || isForStaff);
    const shown =
        tabs.find(({ name }) => name === valueOf('tab')) ?? tabs[0];
    return (
        <div className="flex flex-col gap-y-3">
            <Container className="flex flex-col gap-y-4">
                <Heading>{t('title')}</Heading>
                <Tabs onValueChange={choose} value={shown?.name ?? TODAY}>
                    <Tabs.List className="flex-wrap">
                        {tabs.map(({ name }) => (
                            <Tabs.Trigger key={name} value={name}>
                                {t(`tabs.${name}`)}
                            </Tabs.Trigger>
                        ))}
                    </Tabs.List>
                </Tabs>
                <StoredFile />
            </Container>
            {shown && <shown.Content key={shown.name} />}
        </div>
    );
}

export const config = defineRouteConfig({
    icon: ChartBar,
    label: 'title',
    translationNs: 'reports',
});

import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Envelope } from '@medusajs/icons';
import { Badge, Container, Heading, Tabs } from '@medusajs/ui';
import { FormKind } from '@minomarkt/shared/values/requests';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { readFromShop, repeatOf } from '~/admin/components/access/read-shop';
import { useStaff } from '~/admin/components/access/use-staff';
import { Choice } from '~/admin/components/filters';
import { NotRead } from '~/admin/components/not-read';
import { OldContent } from '~/admin/components/old-content';
import { useQuestion } from '~/admin/components/reports/use-question';
import { ASKS_AGAIN, LIVE_QUERY, wasNeverRead } from '~/admin/lib/fresh';
import { askedOf, FIRST_PAGE } from '~/admin/lib/list-question';
import { RequestView } from '~/workflows/requests/request-views';

import { useHandleMany } from './parts/actions';
import { FoundRequests, REQUESTS, REQUESTS_KEY } from './parts/read';
import { RequestsTable } from './parts/table';

const PERIODS = ['7', '30', '90'] as const;

export default function RequestsPage() {
    const { t } = useTranslation('requests');
    const { asked, change, valueOf } = useQuestion();
    const question = askedOf(asked);
    const { isOwner } = useStaff();
    const view =
        Object.values(RequestView).find((one) => one === valueOf('view')) ??
        RequestView.Inbox;
    const query = useQuery({
        placeholderData: keepPreviousData,
        queryFn: (context) =>
            readFromShop(
                `${REQUESTS}?${question}`,
                FoundRequests,
                repeatOf(context),
            ),
        queryKey: [...REQUESTS_KEY, 'list', question.toString()],
        ...ASKS_AGAIN,
        ...LIVE_QUERY,
    });
    const { data, isPending, refetch } = query;
    const handleMany = useHandleMany(refetch);

    return (
        <Container className="p-0">
            <div className="flex items-center gap-x-3 px-6 py-4">
                <Heading>{t('title')}</Heading>
                {data !== undefined && data.unread > 0 && (
                    <Badge size="2xsmall">
                        {t('unread', { count: data.unread })}
                    </Badge>
                )}
            </div>
            <Tabs
                onValueChange={(next) => change({ ...FIRST_PAGE, view: next })}
                value={view}
            >
                <Tabs.List className="flex-wrap px-6 pb-4">
                    {Object.values(RequestView).map((one) => (
                        <Tabs.Trigger
                            aria-controls={undefined}
                            key={one}
                            value={one}
                        >
                            {t(`views.${one}`)}
                            {data && ` (${data.numbers[one]})`}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>
            </Tabs>
            <OldContent className="mx-6 mb-4" query={query} />
            {wasNeverRead(query) ? (
                <NotRead className="px-6 py-4" query={query} />
            ) : (
                <RequestsTable
                    filters={
                        <>
                            <Choice
                                all={t('filters.allForms')}
                                choices={Object.values(FormKind).map((form) => [
                                    form,
                                    t(`forms.${form}`),
                                ])}
                                hidesLabel
                                label={t('filters.form')}
                                onChange={(form) =>
                                    change({ ...FIRST_PAGE, form })
                                }
                                value={valueOf('form')}
                            />
                            <Choice
                                all={t('filters.allDays')}
                                choices={PERIODS.map((days) => [
                                    days,
                                    t('filters.days', { count: Number(days) }),
                                ])}
                                hidesLabel
                                label={t('filters.period')}
                                onChange={(days) =>
                                    change({ ...FIRST_PAGE, days })
                                }
                                value={valueOf('days')}
                            />
                        </>
                    }
                    isLoading={isPending}
                    isOwner={isOwner}
                    key={view}
                    onHandle={handleMany}
                    requests={data?.requests ?? []}
                    total={data?.total ?? 0}
                    view={view}
                />
            )}
        </Container>
    );
}

export const config = defineRouteConfig({
    icon: Envelope,
    label: 'menu',
    translationNs: 'requests',
});

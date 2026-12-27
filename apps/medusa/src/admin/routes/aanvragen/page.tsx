import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Envelope } from '@medusajs/icons';
import {
    Badge,
    Button,
    Container,
    Heading,
    Select,
    Tabs,
    Text,
} from '@medusajs/ui';
import { FormKind } from '@minomarkt/shared/values/requests';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { readFromShop, repeatOf } from '~/admin/components/access/read-shop';
import { useStaff } from '~/admin/components/access/use-staff';
import { OldContent } from '~/admin/components/old-content';
import { ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';
import { RequestView } from '~/workflows/requests/request-views';

import { useHandleMany } from './parts/actions.tsx';
import { FoundRequests, REQUESTS, REQUESTS_KEY } from './parts/read.ts';
import { RequestsTable } from './parts/table.tsx';

const ALL = 'all';
const PERIODS = ['7', '30', '90'] as const;

interface ChoiceProps {
    readonly choices: readonly {
        readonly text: string;
        readonly value: string;
    }[];
    readonly label: string;
    readonly onChoose: (value: string) => void;
    readonly value: string;
}

function Choice({ choices, label, onChoose, value }: ChoiceProps) {
    return (
        <div className="w-48">
            <Select onValueChange={onChoose} size="small" value={value}>
                <Select.Trigger aria-label={label}>
                    <Select.Value />
                </Select.Trigger>
                <Select.Content>
                    {choices.map((choice) => (
                        <Select.Item key={choice.value} value={choice.value}>
                            {choice.text}
                        </Select.Item>
                    ))}
                </Select.Content>
            </Select>
        </div>
    );
}

export default function RequestsPage() {
    const { t } = useTranslation('requests');
    const navigate = useNavigate();
    const [question, setQuestion] = useSearchParams();
    const { isOwner } = useStaff();
    const view =
        Object.values(RequestView).find(
            (one) => one === question.get('view'),
        ) ?? RequestView.Inbox;
    const page = Math.max(1, Math.trunc(Number(question.get('page')) || 1));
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
    const { data, isError, isPending, refetch } = query;
    const handleMany = useHandleMany(refetch);

    function change(name: string, value: string | null): void {
        const next = new URLSearchParams(question);
        if (value === null || value === '') {
            next.delete(name);
        } else {
            next.set(name, value);
        }
        if (name !== 'page') {
            next.delete('page');
        }
        setQuestion(next, { replace: true });
    }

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
            <Tabs onValueChange={(next) => change('view', next)} value={view}>
                <Tabs.List className="flex-wrap px-6 pb-4">
                    {Object.values(RequestView).map((one) => (
                        <Tabs.Trigger key={one} value={one}>
                            {t(`views.${one}`)}
                            {data && ` (${data.numbers[one]})`}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>
            </Tabs>
            <OldContent className="mx-6 mb-4" query={query} />
            {isError && data === undefined ? (
                <div className="flex flex-col items-start gap-y-4 px-6 py-4">
                    <Text>{t('failed')}</Text>
                    <Button onClick={() => void refetch()} variant="secondary">
                        {t('retry')}
                    </Button>
                </div>
            ) : (
                <RequestsTable
                    filters={
                        <>
                            <Choice
                                choices={[
                                    { text: t('filters.allForms'), value: ALL },
                                    ...Object.values(FormKind).map((form) => ({
                                        text: t(`forms.${form}`),
                                        value: form,
                                    })),
                                ]}
                                label={t('filters.form')}
                                onChoose={(form) =>
                                    change('form', form === ALL ? null : form)
                                }
                                value={question.get('form') ?? ALL}
                            />
                            <Choice
                                choices={[
                                    { text: t('filters.allDays'), value: ALL },
                                    ...PERIODS.map((days) => ({
                                        text: t('filters.days', {
                                            count: Number(days),
                                        }),
                                        value: days,
                                    })),
                                ]}
                                label={t('filters.period')}
                                onChoose={(days) =>
                                    change('days', days === ALL ? null : days)
                                }
                                value={question.get('days') ?? ALL}
                            />
                        </>
                    }
                    isLoading={isPending}
                    isOwner={isOwner}
                    key={view}
                    onHandle={handleMany}
                    onOpen={(id) =>
                        void navigate(`/aanvragen/${encodeURIComponent(id)}`)
                    }
                    onPage={(next) => change('page', String(next))}
                    onWords={(words) => change('words', words)}
                    page={page}
                    requests={data?.requests ?? []}
                    total={data?.total ?? 0}
                    view={view}
                    words={question.get('words') ?? ''}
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

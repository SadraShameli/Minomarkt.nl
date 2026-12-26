import { StatusBadge, Text } from '@medusajs/ui';
import { PrivacyState } from '@minomarkt/shared/values/people';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Block, Fault, Line } from '../../../components/customers/block.tsx';
import { Pages } from '../../../components/customers/pages.tsx';
import {
    PRIVACY_KEY,
    type PrivacyRequestForStaff,
    readPrivacyRequests,
} from '../../../lib/customers/data-api.ts';
import { momentText } from '../../../lib/moment-text.ts';

const PER_PAGE = 20;
const LOOK_AGAIN_MS = 15_000;

const COLORS = {
    [PrivacyState.Asked]: 'grey',
    [PrivacyState.Confirmed]: 'blue',
    [PrivacyState.Done]: 'green',
    [PrivacyState.Failed]: 'orange',
    [PrivacyState.Waiting]: 'orange',
    [PrivacyState.Working]: 'blue',
} as const satisfies Readonly<Record<PrivacyState, string>>;

const RUNNING: readonly PrivacyState[] = [
    PrivacyState.Confirmed,
    PrivacyState.Working,
];

function Sources({
    sources,
}: {
    readonly sources: PrivacyRequestForStaff['sources'];
}) {
    const { t } = useTranslation('customers');
    return (
        <ul className="mt-2">
            {sources.map(({ isDone, name }) => (
                <Text asChild key={name} size="small">
                    <li>
                        {t(`data.sources.${name}`)}:{' '}
                        {isDone
                            ? t('data.requests.erased')
                            : t('data.requests.notYet')}
                    </li>
                </Text>
            ))}
            <Text asChild size="small">
                <li>{t('data.requests.kept')}</li>
            </Text>
        </ul>
    );
}

function Request({ request }: { readonly request: PrivacyRequestForStaff }) {
    const { t } = useTranslation('customers');
    const {
        contact,
        doneAt,
        kind,
        oldOrders,
        person,
        sources,
        state,
        waitsFor,
    } = request;
    const hasFault = sources.some(({ isDone }) => !isDone);
    return (
        <li className="flex flex-col gap-y-1 px-6 py-4">
            <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">
                    {t(`data.requests.kinds.${kind}`)}
                </Text>
                <StatusBadge color={COLORS[state]}>
                    {t(`data.requests.states.${state}`)}
                </StatusBadge>
            </div>
            <Text className="text-ui-fg-subtle" size="small">
                {contact ?? t('data.requests.noContact')} ·{' '}
                {momentText(request.askedAt)} ·{' '}
                {person?.name ?? t('data.requests.bySite')}
                {doneAt &&
                    ` · ${t('data.requests.doneAt', { day: momentText(doneAt) })}`}
            </Text>
            {waitsFor.length > 0 && (
                <Text size="small">
                    {t('data.requests.waitsFor', {
                        orders: numbersText(waitsFor),
                    })}
                </Text>
            )}
            {sources.length > 0 && <Sources sources={sources} />}
            {hasFault && (
                <Text size="small">
                    {state === PrivacyState.Failed
                        ? t('data.requests.byHand')
                        : t('data.requests.triesAgain')}
                </Text>
            )}
            {oldOrders.length > 0 && (
                <Text size="small">
                    {t('data.requests.oldCopy', {
                        orders: numbersText(oldOrders),
                    })}
                </Text>
            )}
        </li>
    );
}

function numbersText(orders: readonly string[]): string {
    return orders.map((order) => `#${order}`).join(', ');
}

export function PrivacyRequests() {
    const { t } = useTranslation('customers');
    const [page, setPage] = useState(1);
    const { data, isError, isPending, refetch } = useQuery({
        queryFn: () => readPrivacyRequests(page),
        queryKey: [...PRIVACY_KEY, page],
        refetchInterval: ({ state }) =>
            state.data?.requests.some((one) => RUNNING.includes(one.state))
                ? LOOK_AGAIN_MS
                : false,
    });
    return (
        <Block title={t('data.requests.title')}>
            {isPending && <Line>{t('loading')}</Line>}
            {isError && <Fault onRetry={() => void refetch()} />}
            {data?.requests.length === 0 && (
                <Line>{t('data.requests.none')}</Line>
            )}
            {data && data.requests.length > 0 && (
                <>
                    <ul className="divide-y">
                        {data.requests.map((request) => (
                            <Request key={request.id} request={request} />
                        ))}
                    </ul>
                    <Pages
                        onPage={setPage}
                        page={page}
                        perPage={PER_PAGE}
                        total={data.total}
                    />
                </>
            )}
        </Block>
    );
}

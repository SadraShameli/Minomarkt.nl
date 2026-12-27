import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Button, Container, Heading, Text } from '@medusajs/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { LogFilters } from '~/admin/components/log/log-filters';
import { LogTable } from '~/admin/components/log/log-table';
import {
    LOG,
    type LogFilter,
    questionOf,
    readLog,
} from '~/admin/components/log/read-log';
import { Pages } from '~/admin/components/pages';
import { OwnerPage } from '~/admin/components/settings/owner-page';

const PAGE = 'page';

function Log() {
    const [parameters, setParameters] = useSearchParams();
    const { t } = useTranslation('settings');
    const question = questionOf(parameters);
    const { data, isError } = useQuery({
        placeholderData: keepPreviousData,
        queryFn: () => readLog(question.toString()),
        queryKey: ['shop', 'log', question.toString()],
    });
    const file = new URLSearchParams(question);
    file.delete(PAGE);

    function change(name: LogFilter | typeof PAGE, value: string): void {
        const next = new URLSearchParams(parameters);
        next.delete(PAGE);
        if (value === '') {
            next.delete(name);
        } else {
            next.set(name, value);
        }
        setParameters(next, { replace: true });
    }

    return (
        <Container className="flex flex-col gap-y-6">
            <div className="flex items-center justify-between">
                <Heading>{t('log.title')}</Heading>
                <Button asChild variant="secondary">
                    <a download href={`${LOG}/file?${file}`}>
                        {t('log.download')}
                    </a>
                </Button>
            </div>
            <LogFilters
                onChange={change}
                onReset={() => setParameters({}, { replace: true })}
                valueOf={(filter) => parameters.get(filter) ?? ''}
            />
            {isError && <Text role="status">{t('log.failed')}</Text>}
            {data?.lines.length === 0 && <Text>{t('log.none')}</Text>}
            {data !== undefined && data.lines.length > 0 && (
                <>
                    <LogTable lines={data.lines} />
                    <Pages
                        isAlwaysShown
                        onPage={(page) => change(PAGE, String(page))}
                        page={Number(question.get(PAGE) ?? 1)}
                        perPage={data.perPage}
                        total={data.total}
                    />
                </>
            )}
        </Container>
    );
}

export default function LogPage() {
    return (
        <OwnerPage address={LOG}>
            <Log />
        </OwnerPage>
    );
}

export const config = defineRouteConfig({
    label: 'log.title',
    rank: 3,
    translationNs: 'settings',
});

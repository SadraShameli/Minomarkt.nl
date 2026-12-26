import { Button, Container, Heading, Table, Text } from '@medusajs/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { LogFilters } from './log-filters.tsx';
import { LogTable } from './log-table.tsx';
import {
    LOG,
    type LogFilter,
    type LogPage as Page,
    questionOf,
    readLog,
} from './read-log.ts';

const PAGE = 'page';

interface PagesProps {
    readonly onPage: (page: number) => void;
    readonly page: number;
    readonly shown: Page;
}

function Pages({ onPage, page, shown: { perPage, total } }: PagesProps) {
    const { t } = useTranslation('settings');
    const pages = Math.max(1, Math.ceil(total / perPage));
    return (
        <Table.Pagination
            canNextPage={page < pages}
            canPreviousPage={page > 1}
            count={total}
            nextPage={() => onPage(page + 1)}
            pageCount={pages}
            pageIndex={page - 1}
            pageSize={perPage}
            previousPage={() => onPage(page - 1)}
            translations={{
                next: t('photos.next'),
                of: t('log.of'),
                pages: t('log.pages'),
                prev: t('photos.previous'),
                results: t('log.results'),
            }}
        />
    );
}

export function LogPage() {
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
                        onPage={(page) => change(PAGE, String(page))}
                        page={Number(question.get(PAGE) ?? 1)}
                        shown={data}
                    />
                </>
            )}
        </Container>
    );
}

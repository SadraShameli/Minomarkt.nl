import { Badge, Button, Container, Heading, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/emails/lib/dutch';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import { RequestAction } from '@minomarkt/shared/values/requests';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { askShop } from '~/admin/components/access/ask-shop';
import { findInShop, repeatOf } from '~/admin/components/access/read-shop';
import { OldContent } from '~/admin/components/old-content';
import { ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';

import { RequestActions } from '../parts/actions.tsx';
import {
    OpenedRequest,
    REQUESTS,
    REQUESTS_KEY,
    senderOf,
} from '../parts/read.ts';
import { RequestStatus } from '../parts/status.tsx';

const LIST = '/aanvragen';

function Row({
    children,
    label,
}: {
    readonly children: ReactNode;
    readonly label: string;
}) {
    return (
        <div className="grid grid-cols-1 gap-1 px-6 py-4 md:grid-cols-2">
            <Text asChild size="small" weight="plus">
                <dt>{label}</dt>
            </Text>
            <Text asChild className="whitespace-pre-wrap" size="small">
                <dd>{children}</dd>
            </Text>
        </div>
    );
}

function useOpened(request: RequestForStaff | undefined) {
    const client = useQueryClient();
    const openedId = useRef<string | null>(null);
    const { mutate } = useMutation({
        mutationFn: (id: string) =>
            askShop(`${REQUESTS}/${encodeURIComponent(id)}/read`, {
                method: 'POST',
            }),
        onSuccess: () => client.invalidateQueries({ queryKey: REQUESTS_KEY }),
    });
    useEffect(() => {
        if (request === undefined || openedId.current === request.id) {
            return;
        }
        openedId.current = request.id;
        if (request.possibleActions.includes(RequestAction.Read)) {
            mutate(request.id);
        }
    }, [mutate, request]);
}

function RequestDetails({ request }: { readonly request: RequestForStaff }) {
    const { t } = useTranslation('requests');
    return (
        <>
            <Container className="divide-y p-0">
                <Heading className="px-6 py-4" level="h2">
                    {t('one.answers')}
                </Heading>
                <dl className="divide-y">
                    {request.answers.map(({ label, value }) => (
                        <Row key={label} label={label}>
                            {value}
                        </Row>
                    ))}
                    <Row label={t('one.page')}>{request.page}</Row>
                    <Row label={t('one.sentAt')}>
                        {momentText(request.sentAt)}
                    </Row>
                    {request.closedAt !== null && (
                        <Row label={t('one.closedAt')}>
                            {momentText(request.closedAt)}
                        </Row>
                    )}
                    <Row label={t('columns.assignedTo')}>
                        {request.assignedTo?.name ?? t('one.nobody')}
                    </Row>
                </dl>
            </Container>
            <Container className="divide-y p-0">
                <Heading className="px-6 py-4" level="h2">
                    {t('one.history')}
                </Heading>
                <ul className="divide-y">
                    {request.history.map(({ at, person, text }) => (
                        <li className="px-6 py-4" key={`${at}:${text}`}>
                            <Text size="small">
                                {person === null
                                    ? text
                                    : t('one.by', {
                                          person: person.name,
                                          text,
                                      })}
                            </Text>
                            <Text className="text-ui-fg-subtle" size="small">
                                {momentText(at)}
                            </Text>
                        </li>
                    ))}
                </ul>
            </Container>
        </>
    );
}

export default function RequestPage() {
    const { id = '' } = useParams();
    const { t } = useTranslation('requests');
    const navigate = useNavigate();
    const client = useQueryClient();
    const query = useQuery({
        queryFn: (context) =>
            findInShop(
                `${REQUESTS}/${encodeURIComponent(id)}`,
                OpenedRequest,
                repeatOf(context),
            ),
        queryKey: [...REQUESTS_KEY, 'one', id],
        ...ASKS_AGAIN,
        ...LIVE_QUERY,
    });
    const { data, isError, refetch } = query;
    const request = data?.request;
    useOpened(request);

    async function follow(done: RequestAction | null): Promise<void> {
        if (done === RequestAction.Delete) {
            await navigate(LIST);
        }
        await client.invalidateQueries({ queryKey: REQUESTS_KEY });
    }

    if (request === undefined) {
        const isGone = data === null;
        return (
            <Container className="flex flex-col items-start gap-y-4">
                {(isGone || isError) && (
                    <Text>{t(isGone ? 'gone' : 'failedOne')}</Text>
                )}
                {isError && !isGone && (
                    <Button onClick={() => void refetch()} variant="secondary">
                        {t('retry')}
                    </Button>
                )}
                <Link to={LIST}>{t('back')}</Link>
            </Container>
        );
    }

    return (
        <div className="flex flex-col gap-y-3">
            <OldContent query={query} />
            <Container className="flex flex-col gap-y-4">
                <Link className="text-ui-fg-interactive" to={LIST}>
                    {t('back')}
                </Link>
                <div className="flex flex-wrap items-center gap-3">
                    <Heading>{senderOf(request) ?? t('unknownSender')}</Heading>
                    <Badge size="2xsmall">{t(`forms.${request.form}`)}</Badge>
                    <Badge size="2xsmall">{t(`boxes.${request.box}`)}</Badge>
                    <RequestStatus request={request} />
                </div>
                <div className="flex flex-wrap gap-2">
                    {request.email !== null && (
                        <Button asChild size="small">
                            <a
                                href={`mailto:${encodeURIComponent(request.email)}`}
                            >
                                {t('one.mail')}
                            </a>
                        </Button>
                    )}
                    {request.phone !== null && (
                        <Button asChild size="small">
                            <a href={`tel:${request.phone}`}>{t('one.call')}</a>
                        </Button>
                    )}
                </div>
                <RequestActions
                    assignees={data?.assignees ?? []}
                    onDone={follow}
                    request={request}
                />
            </Container>
            <RequestDetails request={request} />
        </div>
    );
}

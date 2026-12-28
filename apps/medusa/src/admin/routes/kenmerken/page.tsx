import { defineRouteConfig } from '@medusajs/admin-sdk';
import {
    Button,
    Container,
    Heading,
    Input,
    Tabs,
    Text,
    toast,
} from '@medusajs/ui';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { type SubmitEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import {
    useCatalogueSave,
    useTerms,
} from '~/admin/components/catalogue/catalogue-client';
import { SaveBar } from '~/admin/components/catalogue/form-section';
import { OrderList } from '~/admin/components/catalogue/order-list';
import { TermDrawer } from '~/admin/components/catalogue/term-form';
import { NotRead } from '~/admin/components/not-read';
import { hideSearchIcon } from '~/admin/lib/search-icon';
import type { ListedTerm } from '~/workflows/catalogue/read/read-terms';

const KINDS = Object.values(TermKind);

function TermRow({
    onOpen,
    term: { choiceCount, dishCount, name },
}: {
    readonly onOpen: () => void;
    readonly term: ListedTerm;
}) {
    const { t } = useTranslation('catalogue');

    return (
        <Button
            className="w-full flex-col items-start gap-y-0 px-2 text-left"
            onClick={onOpen}
            size="small"
            type="button"
            variant="transparent"
        >
            <Text as="span" className="block" size="small" weight="plus">
                {name}
            </Text>
            <Text as="span" className="text-ui-fg-subtle block" size="small">
                {t('terms.usedBy', { choices: choiceCount, dishes: dishCount })}
            </Text>
        </Button>
    );
}

interface TermListProps {
    readonly kind: TermKind;
    readonly onOpen: (id: string) => void;
    readonly terms: readonly ListedTerm[];
}

function TermList({ kind, onOpen, terms }: TermListProps) {
    const [moved, setMoved] = useState<readonly string[] | null>(null);
    const [words, setWords] = useState('');
    const { isSaving, save } = useCatalogueSave();
    const letGo = useLeaveQuestion(moved !== null);
    const { t } = useTranslation('catalogue');
    const sought = words.trim().toLocaleLowerCase('nl');
    const placeOf = ({ id }: ListedTerm): number => {
        const place = moved?.indexOf(id) ?? -1;
        return place === -1 ? terms.length : place;
    };
    const shown =
        moved === null
            ? terms
            : terms.toSorted((one, other) => placeOf(one) - placeOf(other));
    const found = shown.filter(({ name }) =>
        name.toLocaleLowerCase('nl').includes(sought),
    );

    async function saveOrder(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        const { isSaved } = await save({
            address: '/admin/shop/catalogue-order',
            body: { ids: shown.map(({ id }) => id), subject: kind },
            title: t('terms.order', { kind: t(`terms.kinds.${kind}`) }),
        });
        if (isSaved) {
            letGo();
            setMoved(null);
            toast.success(t('form.saved'));
        }
    }

    if (terms.length === 0) {
        return <Text className="px-6 py-4">{t('terms.none')}</Text>;
    }

    return (
        <form onSubmit={(event) => void saveOrder(event)}>
            <div
                className="flex flex-col gap-y-4 px-6 py-4"
                ref={hideSearchIcon}
            >
                <Input
                    aria-label={t('terms.search')}
                    onChange={({ target }) => setWords(target.value)}
                    placeholder={t('terms.search')}
                    size="small"
                    type="search"
                    value={words}
                />
                {sought === '' ? (
                    <OrderList
                        items={shown}
                        keyOf={({ id }) => id}
                        label={t('terms.order', {
                            kind: t(`terms.kinds.${kind}`),
                        })}
                        nameOf={({ name }) => name}
                        onChange={(items) =>
                            setMoved(items.map(({ id }) => id))
                        }
                    >
                        {(term) => (
                            <TermRow
                                onOpen={() => onOpen(term.id)}
                                term={term}
                            />
                        )}
                    </OrderList>
                ) : (
                    <ul className="flex flex-col gap-y-2">
                        {found.map((term) => (
                            <li key={term.id}>
                                <TermRow
                                    onOpen={() => onOpen(term.id)}
                                    term={term}
                                />
                            </li>
                        ))}
                    </ul>
                )}
                {found.length === 0 && (
                    <Text role="status" size="small">
                        {t('terms.nothingFound')}
                    </Text>
                )}
            </div>
            <SaveBar
                isDirty={moved !== null}
                isSaving={isSaving}
                onReset={() => setMoved(null)}
            />
        </form>
    );
}

function Terms() {
    const [question, setQuestion] = useSearchParams();
    const [openId, setOpenId] = useState<string | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const { t } = useTranslation('catalogue');
    const query = useTerms();
    const { data } = query;
    const kind =
        KINDS.find((one) => one === question.get('soort')) ?? TermKind.Allergen;

    function close(): void {
        setIsAdding(false);
        setOpenId(null);
    }

    return (
        <Container className="divide-y p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div>
                    <Heading>{t('terms.title')}</Heading>
                    <Text className="text-ui-fg-subtle" size="small">
                        {t('terms.explanation')}
                    </Text>
                </div>
                <Button
                    onClick={() => setIsAdding(true)}
                    size="small"
                    variant="secondary"
                >
                    {t('terms.add')}
                </Button>
            </div>
            <Tabs
                onValueChange={(next) =>
                    setQuestion({ soort: next }, { replace: true })
                }
                value={kind}
            >
                <Tabs.List className="flex-wrap px-6 py-4">
                    {KINDS.map((one) => (
                        <Tabs.Trigger key={one} value={one}>
                            {t(`terms.kinds.${one}`)}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>
                {data === undefined ? (
                    <NotRead className="px-6 py-4" query={query} />
                ) : (
                    KINDS.map((one) => (
                        <Tabs.Content
                            className="data-[state=inactive]:hidden"
                            forceMount
                            key={one}
                            value={one}
                        >
                            <TermList
                                kind={one}
                                onOpen={setOpenId}
                                terms={data.filter((term) => term.kind === one)}
                            />
                        </Tabs.Content>
                    ))
                )}
            </Tabs>
            {(isAdding || openId !== null) && (
                <TermDrawer
                    kind={kind}
                    name={data?.find(({ id }) => id === openId)?.name}
                    onClose={close}
                    termId={openId}
                />
            )}
        </Container>
    );
}

export default function TermsPage() {
    const { t } = useTranslation('catalogue');

    return (
        <OwnerOnly
            instead={
                <Container>
                    <Text>{t('terms.ownerOnly')}</Text>
                </Container>
            }
        >
            <Terms />
        </OwnerOnly>
    );
}

export const config = defineRouteConfig({
    label: 'terms.title',
    translationNs: 'catalogue',
});

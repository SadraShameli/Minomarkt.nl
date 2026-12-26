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
import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import type { ListedTerm } from '../../../workflows/catalogue/read/read-terms.ts';
import { askShop } from '../../components/access/ask-shop.ts';
import { OwnerOnly } from '../../components/access/owner-only.tsx';
import {
    CATALOGUE_KEY,
    useTerms,
} from '../../components/catalogue/catalogue-client.ts';
import { OrderList } from '../../components/catalogue/order-list.tsx';
import { SaveBar } from '../../components/catalogue/save-bar.tsx';
import {
    readTerm,
    termAddress,
    TermDrawer,
    wantedOf,
} from '../../components/catalogue/term-form.tsx';

const KINDS = Object.values(TermKind);

async function savePlace(id: string, position: number): Promise<boolean> {
    const term = await readTerm(id);
    const { isDone } = await askShop(termAddress(id), {
        body: { state: term.state, term: { ...wantedOf(term), position } },
    });
    return isDone;
}

async function savePlaces(terms: readonly ListedTerm[]): Promise<boolean> {
    for (const [position, term] of terms.entries()) {
        if (term.position !== position && !(await savePlace(term.id, position))) {
            return false;
        }
    }
    return true;
}

function TermRow({
    onOpen,
    term: { choiceCount, dishCount, name },
}: {
    readonly onOpen: () => void;
    readonly term: ListedTerm;
}) {
    const { t } = useTranslation('catalogue');

    return (
        <button
            className="w-full rounded-md py-1 text-left"
            onClick={onOpen}
            type="button"
        >
            <Text as="span" className="block" size="small" weight="plus">
                {name}
            </Text>
            <Text
                as="span"
                className="block text-ui-fg-subtle"
                size="small"
            >
                {t('terms.usedBy', { choices: choiceCount, dishes: dishCount })}
            </Text>
        </button>
    );
}

interface TermListProps {
    readonly kind: TermKind;
    readonly onOpen: (id: string) => void;
    readonly terms: readonly ListedTerm[];
}

function TermList({ kind, onOpen, terms }: TermListProps) {
    const [moved, setMoved] = useState<readonly string[] | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [words, setWords] = useState('');
    const queryClient = useQueryClient();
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

    async function saveOrder(event: FormEvent): Promise<void> {
        event.preventDefault();
        setIsSaving(true);
        const isSaved = await savePlaces(shown).catch(() => false);
        await queryClient.invalidateQueries({ queryKey: CATALOGUE_KEY });
        setIsSaving(false);
        setMoved(null);
        if (isSaved) {
            toast.success(t('form.saved'));
        } else {
            toast.warning(t('terms.orderFailed'));
        }
    }

    if (terms.length === 0) {
        return <Text className="px-6 py-4">{t('terms.none')}</Text>;
    }

    return (
        <form onSubmit={(event) => void saveOrder(event)}>
            <div className="flex flex-col gap-y-4 px-6 py-4">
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
    const { data, isError } = useTerms();
    const kind =
        KINDS.find((one) => one === question.get('soort')) ??
        TermKind.Allergen;
    const terms = data?.filter((term) => term.kind === kind);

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
                <Tabs.Content value={kind}>
                    {terms === undefined ? (
                        <Text
                            className="px-6 py-4"
                            role={isError ? 'alert' : 'status'}
                        >
                            {t(isError ? 'terms.failed' : 'form.wait')}
                        </Text>
                    ) : (
                        <TermList
                            key={kind}
                            kind={kind}
                            onOpen={setOpenId}
                            terms={terms}
                        />
                    )}
                </Tabs.Content>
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

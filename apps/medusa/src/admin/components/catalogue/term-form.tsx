import {
    Button,
    Container,
    Drawer,
    Heading,
    Label,
    Select,
    Text,
    toast,
    usePrompt,
} from '@medusajs/ui';
import { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { z } from 'zod';

import { AskingWindow } from '~/admin/components/access/asking-window';
import { readFromShop } from '~/admin/components/access/read-shop';
import { LongTextField, TextField } from '~/admin/components/fields';
import { NotRead } from '~/admin/components/not-read';
import type { TermForOwner } from '~/workflows/catalogue/read/read-terms';

import { CATALOGUE_KEY, useCatalogueSave, useTerms } from './catalogue-client';
import { FormSection } from './form-section';
import { LocalAddresses } from './local-addresses';

const TERMS_ADDRESS = '/admin/shop/terms';

const NEW_TERM = {
    address: null,
    description: null,
    name: null,
};

const Term: z.ZodType<TermForOwner> = z.object({
    address: z.string(),
    choices: z.array(NamedPerson.extend({ groupId: z.string() })),
    description: z.string().nullable(),
    dishes: z.array(NamedPerson),
    id: z.string(),
    kind: z.enum(TermKind),
    name: z.string(),
    position: z.number().int(),
    state: z.string(),
});

function termAddress(id: string) {
    return `${TERMS_ADDRESS}/${id}` as const;
}

function readTerm(id: string): Promise<TermForOwner> {
    return readFromShop(termAddress(id), Term);
}

function wantedOf({ address, description, name }: TermForOwner) {
    return { address, description, name };
}

function TermFields() {
    return (
        <>
            <TextField name="name" />
            <TextField name="address" />
            <LongTextField name="description" />
        </>
    );
}

function NewTerm({
    kind,
    onDone,
}: {
    readonly kind: TermKind;
    readonly onDone: () => void;
}) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();

    return (
        <FormSection
            isSaving={isSaving}
            onSave={async (wanted) => {
                const outcome = await save({
                    address: TERMS_ADDRESS,
                    body: { ...wanted, kind },
                    title: t(`terms.create.${kind}`),
                });
                if (outcome.isSaved) {
                    onDone();
                }
                return outcome;
            }}
            title={t('terms.data')}
            values={NEW_TERM}
        >
            <TermFields />
        </FormSection>
    );
}

function TermUse({
    term: { choices, dishes },
}: {
    readonly term: TermForOwner;
}) {
    const { t } = useTranslation('catalogue');

    return (
        <Container className="flex flex-col gap-y-4">
            <Heading level="h2">{t('terms.use')}</Heading>
            {dishes.length === 0 && choices.length === 0 && (
                <Text size="small">{t('terms.usedNowhere')}</Text>
            )}
            {dishes.length > 0 && (
                <div>
                    <Text size="small" weight="plus">
                        {t('terms.dishes')}
                    </Text>
                    <ul>
                        {dishes.map(({ id, name }) => (
                            <li key={id}>
                                <Link
                                    className="txt-small text-ui-fg-interactive"
                                    to={`/products/${id}`}
                                >
                                    {name}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {choices.length > 0 && (
                <div>
                    <Text size="small" weight="plus">
                        {t('terms.choices')}
                    </Text>
                    <ul>
                        {choices.map(({ id, name }) => (
                            <li className="txt-small" key={id}>
                                {name}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </Container>
    );
}

function JoinTerm({ term }: { readonly term: TermForOwner }) {
    const [goneId, setGoneId] = useState('');
    const id = useId();
    const prompt = usePrompt();
    const { t } = useTranslation('catalogue');
    const { data = [] } = useTerms();
    const { isSaving, save } = useCatalogueSave();
    const others = data.filter(
        (other) => other.kind === term.kind && other.id !== term.id,
    );
    const gone = others.find((other) => other.id === goneId);
    if (others.length === 0) {
        return null;
    }

    async function join(other: { id: string; name: string }): Promise<void> {
        const isSure = await prompt({
            cancelText: t('access:confirm.cancel'),
            confirmText: t('terms.join.action'),
            description: t('terms.join.sure', {
                gone: other.name,
                name: term.name,
            }),
            title: t('form.sure'),
            variant: 'confirmation',
        });
        if (!isSure) {
            return;
        }
        const { isSaved } = await save({
            address: `${termAddress(term.id)}/join`,
            body: { other: other.id },
            title: t('terms.join.title'),
        });
        if (isSaved) {
            setGoneId('');
            toast.success(t('terms.join.done'));
        }
    }

    return (
        <Container className="flex flex-col gap-y-4">
            <div>
                <Heading level="h2">{t('terms.join.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('terms.join.explanation', { name: term.name })}
                </Text>
            </div>
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small" weight="plus">
                    {t('fields.other.label')}
                </Label>
                <Select onValueChange={setGoneId} value={gone?.id ?? ''}>
                    <Select.Trigger id={id}>
                        <Select.Value placeholder={t('terms.join.choose')} />
                    </Select.Trigger>
                    <Select.Content>
                        {others.map((other) => (
                            <Select.Item key={other.id} value={other.id}>
                                {other.name}
                            </Select.Item>
                        ))}
                    </Select.Content>
                </Select>
            </div>
            <div>
                <Button
                    disabled={gone === undefined}
                    isLoading={isSaving}
                    onClick={() => gone && void join(gone)}
                    size="small"
                    variant="secondary"
                >
                    {t('terms.join.action')}
                </Button>
            </div>
        </Container>
    );
}

function RemoveTerm({
    onDone,
    term: { id, name },
}: {
    readonly onDone: () => void;
    readonly term: TermForOwner;
}) {
    const prompt = usePrompt();
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();

    async function remove(): Promise<void> {
        const isSure = await prompt({
            cancelText: t('access:confirm.cancel'),
            confirmText: t('terms.remove.action'),
            description: t('terms.remove.sure', { name }),
            title: t('form.sure'),
            variant: 'confirmation',
        });
        if (!isSure) {
            return;
        }
        const { isSaved } = await save({
            address: termAddress(id),
            method: 'DELETE',
            title: t('terms.remove.action'),
        });
        if (isSaved) {
            toast.success(t('terms.remove.done', { name }));
            onDone();
        }
    }

    return (
        <Button
            isLoading={isSaving}
            onClick={() => void remove()}
            size="small"
            variant="secondary"
        >
            {t('terms.remove.action')}
        </Button>
    );
}

function KnownTerm({
    onDone,
    termId,
}: {
    readonly onDone: () => void;
    readonly termId: string;
}) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const known = useQuery({
        queryFn: () => readTerm(termId),
        queryKey: [...CATALOGUE_KEY, 'term', termId],
    });
    const { data: term } = known;
    if (term === undefined) {
        return <NotRead query={known} />;
    }

    return (
        <>
            <FormSection
                isSaving={isSaving}
                onSave={(wanted) =>
                    save({
                        address: termAddress(term.id),
                        body: { state: term.state, term: wanted },
                        title: term.name,
                    })
                }
                title={t('terms.data')}
                values={wantedOf(term)}
            >
                <TermFields />
            </FormSection>
            <LocalAddresses id={term.id} kind={term.kind} />
            <TermUse term={term} />
            <JoinTerm term={term} />
            <div>
                <RemoveTerm onDone={onDone} term={term} />
            </div>
        </>
    );
}

interface TermDrawerProps {
    readonly kind: TermKind;
    readonly name?: string;
    readonly onClose: () => void;
    readonly termId: string | null;
}

export function TermDrawer({ kind, name, onClose, termId }: TermDrawerProps) {
    const { t } = useTranslation('catalogue');

    return (
        <AskingWindow onOpenChange={(isOpen) => !isOpen && onClose()} open>
            <Drawer.Content
                aria-describedby={undefined}
                onInteractOutside={(event) => event.preventDefault()}
            >
                <Drawer.Header>
                    <Drawer.Title>
                        {name ?? t(`terms.create.${kind}`)}
                    </Drawer.Title>
                </Drawer.Header>
                <Drawer.Body className="flex flex-col gap-y-3 overflow-y-auto">
                    {termId === null ? (
                        <NewTerm kind={kind} onDone={onClose} />
                    ) : (
                        <KnownTerm onDone={onClose} termId={termId} />
                    )}
                </Drawer.Body>
            </Drawer.Content>
        </AskingWindow>
    );
}

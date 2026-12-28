import { Button, Container, Heading, Text, usePrompt } from '@medusajs/ui';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { typedForms } from '~/admin/components/access/typed-forms';
import { useCatalogueSave } from '~/admin/components/catalogue/catalogue-client';
import {
    CHOICE_GROUPS,
    CHOICES_PAGE,
    groupAddress,
    NEW_GROUP,
    useChoiceGroup,
} from '~/admin/components/catalogue/choice-group-client';
import { ChoiceGroupForm } from '~/admin/components/catalogue/choice-group-form';
import { NotRead } from '~/admin/components/not-read';
import { OwnerPage } from '~/admin/components/settings/owner-page';
import type { ChoiceGroupForOwner } from '~/workflows/catalogue/read/read-choice-groups';

interface TopProps {
    readonly children?: ReactNode;
    readonly title: string;
}

function Top({ children, title }: TopProps) {
    const { t } = useTranslation('catalogue');
    return (
        <Container className="flex flex-col gap-y-4">
            <Link className="text-ui-fg-interactive" to={CHOICES_PAGE}>
                {t('groups.back')}
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Heading>{title}</Heading>
                {children}
            </div>
        </Container>
    );
}

function DishesOfGroup({ dishes }: Pick<ChoiceGroupForOwner, 'dishes'>) {
    const { t } = useTranslation('catalogue');
    return (
        <Container className="divide-y p-0">
            <Heading className="px-6 py-4" level="h2">
                {t('groups.dishes')}
            </Heading>
            {dishes.length === 0 ? (
                <Text className="px-6 py-4" size="small">
                    {t('groups.noDishes')}
                </Text>
            ) : (
                <ul className="flex flex-col gap-y-2 px-6 py-4">
                    {dishes.map(({ id, name }) => (
                        <li key={id}>
                            <Link
                                className="text-ui-fg-interactive"
                                to={`/products/${encodeURIComponent(id)}`}
                            >
                                {name}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </Container>
    );
}

function KnownGroup({ id }: { readonly id: string }) {
    const [isRemoving, setIsRemoving] = useState(false);
    const { t } = useTranslation('catalogue');
    const query = useChoiceGroup(id, !isRemoving);
    const { data: group } = query;
    const { save } = useCatalogueSave();
    const navigate = useNavigate();
    const prompt = usePrompt();

    async function remove(name: string): Promise<void> {
        const isSure = await prompt({
            cancelText: t('access:confirm.cancel'),
            confirmText: t('groups.remove'),
            description: t('groups.removeText', { name }),
            title: t('form.sure'),
            variant: 'confirmation',
        });
        if (!isSure) {
            return;
        }
        setIsRemoving(true);
        const { isSaved } = await save({
            address: groupAddress(id),
            method: 'DELETE',
            title: t('form.sure'),
        });
        if (isSaved) {
            typedForms.letGoOfAll();
            await navigate(CHOICES_PAGE);
            return;
        }
        setIsRemoving(false);
    }

    if (group === undefined) {
        return (
            <Top title={t('groups.title')}>
                <NotRead query={query} />
            </Top>
        );
    }
    return (
        <>
            <Top title={group.staff_name}>
                <Button
                    isLoading={isRemoving}
                    onClick={() => void remove(group.staff_name)}
                    size="small"
                    type="button"
                    variant="secondary"
                >
                    {t('groups.remove')}
                </Button>
            </Top>
            <ChoiceGroupForm group={group} />
            <DishesOfGroup dishes={group.dishes} />
        </>
    );
}

function NewGroup() {
    const { t } = useTranslation('catalogue');
    const navigate = useNavigate();
    return (
        <>
            <Top title={t('groups.new')} />
            <ChoiceGroupForm
                group={null}
                onSaved={(id) =>
                    void navigate(`${CHOICES_PAGE}/${encodeURIComponent(id)}`, {
                        replace: true,
                    })
                }
            />
        </>
    );
}

export default function ChoiceGroupPage() {
    const { id = '' } = useParams();
    return (
        <OwnerPage address={CHOICE_GROUPS}>
            <div className="flex flex-col gap-y-3">
                {id === NEW_GROUP ? (
                    <NewGroup />
                ) : (
                    <KnownGroup id={id} key={id} />
                )}
            </div>
        </OwnerPage>
    );
}

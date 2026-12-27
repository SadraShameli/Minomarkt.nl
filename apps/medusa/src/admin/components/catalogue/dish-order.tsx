import { Button, FocusModal, Tabs, Text, toast } from '@medusajs/ui';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AskingWindow } from '~/admin/components/access/asking-window';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import { NotRead } from '~/admin/components/not-read';

import { useCatalogueSave, useDishes } from './catalogue-client';
import { OrderList } from './order-list';
import { usePackages } from './package-client';

interface Listed {
    readonly id: string;
    readonly name: string;
}

interface OrderTabProps {
    readonly query: {
        readonly data: readonly Listed[] | undefined;
        readonly isError: boolean;
        readonly refetch: () => unknown;
    };
    readonly subject: VersionSubject;
}

function OrderTab({ query, subject }: OrderTabProps) {
    const [moved, setMoved] = useState<readonly Listed[] | null>(null);
    useLeaveQuestion(moved !== null);
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const items = moved ?? query.data;

    async function saveOrder(): Promise<void> {
        const outcome = await save({
            address: '/admin/shop/catalogue-order',
            body: { ids: items?.map(({ id }) => id), subject },
            title: t('listOrder.title'),
        });
        if (outcome.isSaved) {
            setMoved(null);
            toast.success(t('form.saved'));
        }
    }

    if (items === undefined) {
        return <NotRead query={query} />;
    }
    return items.length === 0 ? (
        <Text>{t('listOrder.empty')}</Text>
    ) : (
        <div className="flex flex-col gap-y-6">
            <OrderList
                items={items}
                keyOf={({ id }) => id}
                label={t(`listOrder.${subject}`)}
                nameOf={({ name }) => name}
                onChange={setMoved}
            />
            <div className="bg-ui-bg-base sticky -bottom-10 flex gap-x-2 py-3">
                <Button
                    disabled={moved === null}
                    isLoading={isSaving}
                    onClick={() => void saveOrder()}
                    size="small"
                    type="button"
                >
                    {t('form.save')}
                </Button>
                <Button
                    disabled={moved === null || isSaving}
                    onClick={() => setMoved(null)}
                    size="small"
                    type="button"
                    variant="secondary"
                >
                    {t('form.reset')}
                </Button>
            </div>
        </div>
    );
}

function OrderTabs() {
    const { t } = useTranslation('catalogue');
    const dishes = useDishes();
    const packages = usePackages();
    const tabs = [
        { asked: dishes, subject: VersionSubject.Dish },
        { asked: packages, subject: VersionSubject.Package },
    ] as const;
    return (
        <Tabs className="w-full max-w-2xl" defaultValue={VersionSubject.Dish}>
            <Tabs.List>
                {tabs.map(({ subject }) => (
                    <Tabs.Trigger key={subject} value={subject}>
                        {t(`listOrder.${subject}`)}
                    </Tabs.Trigger>
                ))}
            </Tabs.List>
            {tabs.map(({ asked, subject }) => (
                <Tabs.Content
                    className="pt-6 data-[state=inactive]:hidden"
                    forceMount
                    key={subject}
                    value={subject}
                >
                    <OrderTab query={asked} subject={subject} />
                </Tabs.Content>
            ))}
        </Tabs>
    );
}

export function DishOrder() {
    const [isOpen, setIsOpen] = useState(false);
    const { t } = useTranslation('catalogue');
    return (
        <AskingWindow as={FocusModal} onOpenChange={setIsOpen} open={isOpen}>
            <FocusModal.Trigger asChild>
                <Button size="small" type="button" variant="secondary">
                    {t('listOrder.title')}
                </Button>
            </FocusModal.Trigger>
            <FocusModal.Content aria-describedby={undefined}>
                <FocusModal.Header>
                    <FocusModal.Title>{t('listOrder.title')}</FocusModal.Title>
                </FocusModal.Header>
                <FocusModal.Body className="flex justify-center overflow-y-auto px-6 py-10">
                    <OrderTabs />
                </FocusModal.Body>
            </FocusModal.Content>
        </AskingWindow>
    );
}

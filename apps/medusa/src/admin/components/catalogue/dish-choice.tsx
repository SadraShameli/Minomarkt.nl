import { Combobox } from '@medusajs/dashboard/components';
import { Text } from '@medusajs/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { NotRead } from '~/admin/components/not-read';
import { hasFailed } from '~/admin/lib/fresh';

import { useDishes } from './catalogue-client';
import { OrderList } from './order-list';

interface DishChoiceProps {
    readonly children?: (dishId: string) => ReactNode;
    readonly dishIds: readonly string[];
    readonly label: string;
    readonly onChange: (dishIds: string[]) => void;
    readonly withoutId?: string;
}

export function DishChoice({
    children,
    dishIds,
    label,
    onChange,
    withoutId,
}: DishChoiceProps) {
    const { t } = useTranslation('catalogue');
    const dishes = useDishes();
    const { data = [] } = dishes;
    const nameOf = (id: string): string =>
        data.find((dish) => dish.id === id)?.name ?? t('dishes.gone');
    return (
        <div className="flex flex-col gap-y-3">
            {hasFailed(dishes) && <NotRead query={dishes} />}
            <OrderList
                items={dishIds}
                keyOf={(id) => id}
                label={label}
                mayRemove
                nameOf={nameOf}
                onChange={onChange}
            >
                {children === undefined
                    ? undefined
                    : (id) => (
                          <div className="flex flex-wrap items-center gap-2">
                              <Text className="flex-1" size="small">
                                  {nameOf(id)}
                              </Text>
                              {children(id)}
                          </div>
                      )}
            </OrderList>
            <Combobox
                aria-label={t('dishes.add')}
                onChange={(id?: string) => {
                    if (id) {
                        onChange([...dishIds, id]);
                    }
                }}
                options={data
                    .filter(
                        ({ id }) => id !== withoutId && !dishIds.includes(id),
                    )
                    .map(({ id, name }) => ({ label: name, value: id }))}
                placeholder={t('dishes.add')}
                value=""
            />
        </div>
    );
}

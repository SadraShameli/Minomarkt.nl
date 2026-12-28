import { toast } from '@medusajs/ui';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { type OrderRefusal, refusalOf } from './api';
import { ORDER_KEYS } from './use-order';

export function useOrderAnswer() {
    const client = useQueryClient();
    const { t } = useTranslation('orders');

    function refresh(): void {
        void client.invalidateQueries({ queryKey: ORDER_KEYS.all });
    }

    function take(order: OrderForStaff): void {
        client.setQueryData(ORDER_KEYS.order(order.id), order);
        refresh();
    }

    function show({ key, problem, values }: OrderRefusal): void {
        const text = t(key, values);
        if (problem?.code === ProblemCode.AlreadyDone) {
            toast.info(text);
        } else {
            toast.warning(text);
        }
        refresh();
    }

    return {
        refresh,
        refuse: (problem: ShopProblem | null, isUnanswered = false) =>
            show(refusalOf(problem, isUnanswered)),
        show,
        take,
        takeAnswer: (answer: unknown): OrderForStaff => {
            const order = OrderForStaff.parse(answer);
            take(order);
            return order;
        },
    };
}

'use client';

import { submitWithdrawal, withdrawWithoutScripts } from './actions';
import {
    OrderQuestion,
    type OrderQuestionButtonProps,
} from './order-question';

export function WithdrawOrder(props: OrderQuestionButtonProps) {
    return (
        <OrderQuestion
            description="We krijgen dan je verzoek om deze bestelling te herroepen, en nemen contact met je op."
            submit={submitWithdrawal}
            submitWithoutScripts={withdrawWithoutScripts}
            title="Bestelling herroepen?"
            yes="Verzoek versturen"
            {...props}
        />
    );
}

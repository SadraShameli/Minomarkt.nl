'use client';

import { submitCancel } from './actions';
import {
    OrderQuestion,
    type OrderQuestionButtonProps,
} from './order-question';

export function CancelOrder(props: OrderQuestionButtonProps) {
    return (
        <OrderQuestion
            description="We maken je bestelling dan niet klaar en je afhaalmoment komt vrij."
            submit={submitCancel}
            title="Bestelling annuleren?"
            yes="Bestelling annuleren"
            {...props}
        />
    );
}

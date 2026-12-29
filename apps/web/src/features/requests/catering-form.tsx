'use client';

import { DateField } from './date-field';
import { RequestForm, type RequestFormProps } from './request-form';

export function CateringForm(props: Omit<RequestFormProps, 'dateField'>) {
    return <RequestForm {...props} dateField={DateField} />;
}

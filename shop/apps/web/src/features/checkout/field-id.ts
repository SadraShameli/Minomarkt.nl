import type { CheckoutField } from '~/components/problem-text/checkout';

export function fieldId(field: CheckoutField): string {
    return `afrekenen-${field}`;
}

export function faultId(field: CheckoutField): string {
    return `${fieldId(field)}-fout`;
}

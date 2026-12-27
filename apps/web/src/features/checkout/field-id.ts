import type { CheckoutField } from '~/components/problem-text/checkout';

export function fieldId(field: CheckoutField): string {
    return `afrekenen-${field}`;
}

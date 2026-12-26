export const ANOTHER_CUSTOMER = { isAnotherCustomer: true } as const;
export type AnotherCustomer = typeof ANOTHER_CUSTOMER;

export const ANOTHER_CUSTOMER_TEXT =
    'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.';

export function isAnotherCustomer(answer: object): answer is AnotherCustomer {
    return 'isAnotherCustomer' in answer;
}

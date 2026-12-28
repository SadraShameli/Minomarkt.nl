import { CookieTable } from '~/features/consent';
import { readCartDays } from '~/server/cart-days';

export async function CookieList() {
    return <CookieTable cartDays={await readCartDays()} />;
}

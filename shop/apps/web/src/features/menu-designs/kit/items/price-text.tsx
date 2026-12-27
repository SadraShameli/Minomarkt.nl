import type { MenuPrice } from '~/features/menu-designs/menu/menu-item';

export function PriceText({
    price: { deposit, now, was },
}: {
    readonly price: MenuPrice;
}) {
    return (
        <>
            {was !== '' && (
                <>
                    <del>{was}</del>{' '}
                </>
            )}
            {now}
            {deposit !== '' && <small> {deposit}</small>}
        </>
    );
}

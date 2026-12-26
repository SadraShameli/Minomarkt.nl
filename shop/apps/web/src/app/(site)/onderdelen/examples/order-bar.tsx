import { OrderBar } from '~/components/frame/order-bar';

export function OrderBarExample() {
    return (
        <>
            <p>
                De bestelbalk staat onderaan het scherm. Hij gaat weg bij een
                formulier, een knop en onderaan de pagina.
            </p>
            <OrderBar
                deliveryUrl="https://delivery.example.test/"
                isOrderingOn
            />
        </>
    );
}

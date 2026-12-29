import type {
    OrderActions,
    OrderActionsSource,
} from '~/features/menu/order-actions';

export function stillActions(actions: OrderActions): OrderActionsSource {
    return {
        first: actions,
        read: () => actions,
        watch: () => () => undefined,
    };
}

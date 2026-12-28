import { ViewName } from './pick-view';
import { OrderScreen } from './screen/order-screen';
import type { Views } from './types';

export const ORDER_VIEWS: Views = { [ViewName.Screen]: OrderScreen };

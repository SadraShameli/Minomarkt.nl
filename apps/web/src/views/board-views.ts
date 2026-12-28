import { ViewName } from './pick-view';
import { BoardScreen } from './screen/board-screen';
import type { Views } from './types';

export const BOARD_VIEWS: Views = { [ViewName.Screen]: BoardScreen };

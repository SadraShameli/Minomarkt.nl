import { reportErrors, tellMove } from '~/features/error-reports/early-errors';

void reportErrors();

export const onRouterTransitionStart = tellMove;

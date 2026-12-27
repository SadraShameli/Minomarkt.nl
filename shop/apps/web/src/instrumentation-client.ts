import { reportErrors } from '~/features/error-reports/early-errors';

void reportErrors();

export { tellMove as onRouterTransitionStart } from '~/features/error-reports/early-errors';

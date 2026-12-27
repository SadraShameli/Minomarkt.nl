import { startBrowserReports } from '~/features/error-reports/browser-reports';

void startBrowserReports();

export { followRouterTransition as onRouterTransitionStart } from '~/features/error-reports/browser-reports';

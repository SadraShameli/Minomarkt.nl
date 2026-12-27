import { startBrowserReports } from '~/features/error-reports/browser-reports';
import { watchBack } from '~/lib/use-back-closes';

watchBack();
void startBrowserReports();

export { followRouterTransition as onRouterTransitionStart } from '~/features/error-reports/browser-reports';

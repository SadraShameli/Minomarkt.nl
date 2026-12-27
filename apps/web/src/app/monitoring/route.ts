import { passOnReport } from '~/features/error-reports/pass-on-report';

export function POST(request: Request): Promise<Response> {
    return passOnReport(request);
}

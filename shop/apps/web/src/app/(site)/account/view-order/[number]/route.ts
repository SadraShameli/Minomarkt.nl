import { sendToOrder } from '~/features/account/frame/old-addresses';

interface OldAddress {
    readonly params: Promise<{ readonly number: string }>;
}

export async function GET(
    _request: Request,
    { params }: OldAddress,
): Promise<Response> {
    return sendToOrder((await params).number);
}

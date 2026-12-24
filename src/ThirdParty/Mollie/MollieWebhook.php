<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

final class MollieWebhook
{
    public const string ROUTE = '/mollie/v1/webhook';

    private const string PAYMENT_FIELD = 'id';

    public static function paymentId(\WP_REST_Request $request): string
    {
        $id = $request->get_route() === self::ROUTE ? $request->get_param(self::PAYMENT_FIELD) : null;

        return is_string($id) ? $id : '';
    }

    public static function deliver(string $paymentId): void
    {
        $request = new \WP_REST_Request(\WP_REST_Server::CREATABLE, self::ROUTE);
        $request->set_param(self::PAYMENT_FIELD, $paymentId);
        $response = rest_do_request($request);
        if ($response->is_error()) {
            error_log(sprintf('[Mino Mollie] Payment %s was not processed on return: HTTP %d', $paymentId, $response->get_status()));
        }
    }
}

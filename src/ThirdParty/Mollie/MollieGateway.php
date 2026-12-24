<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

final class MollieGateway
{
    private const string ID_PREFIX = 'mollie_wc_gateway_';

    public static function handles(\WC_Order $order): bool
    {
        return self::isId((string) $order->get_payment_method());
    }

    public static function creating(\WC_Order $order): ?\WC_Payment_Gateway
    {
        $id = $order->get_meta(MollieOrderMeta::CreatingGateway->value);
        $gateway = is_string($id) && self::isId($id) ? (WC()->payment_gateways()->payment_gateways()[$id] ?? null) : null;

        return $gateway instanceof \WC_Payment_Gateway ? $gateway : null;
    }

    private static function isId(string $gatewayId): bool
    {
        return str_starts_with($gatewayId, self::ID_PREFIX);
    }
}

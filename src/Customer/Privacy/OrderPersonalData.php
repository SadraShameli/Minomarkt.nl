<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

final class OrderPersonalData extends \WC_Privacy_Exporters
{
    private const string GROUP = 'minomarkt-order';

    public static function of(\WC_Order $order): PersonalDataItem
    {
        return new PersonalDataItem(
            self::GROUP,
            sprintf(__('Bestelling %s', 'minomarkt'), $order->get_order_number()),
            self::GROUP . '-' . $order->get_id(),
            array_values(array_map(
                static fn (array $field): PersonalDataField => new PersonalDataField((string) $field['name'], html_entity_decode(wp_strip_all_tags((string) $field['value']), ENT_QUOTES | ENT_HTML5, 'UTF-8')),
                self::get_order_personal_data($order),
            )),
        );
    }
}

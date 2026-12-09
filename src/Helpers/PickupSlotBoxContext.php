<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Order\Order;
use App\ThirdParty\Pickup\PickupSlotMetaBox;
use App\ThirdParty\Pickup\SlotEngine;
use App\ThirdParty\Printing\PrintAdminPage;

final class PickupSlotBoxContext
{
    /**
     * @return array{
     *     currentLabel: string,
     *     dateValue: string,
     *     timeOptions: list<array{value: string, label: string}>,
     *     selectedTime: string,
     *     nonceField: string,
     *     printUrl: string,
     *     fields: array{date: string, time: string, force: string},
     *     i18n: array<string, string>
     * }
     */
    public static function build(\WC_Order $wcOrder): array
    {
        $order = Order::from($wcOrder);
        $start = $order->slotStart();

        $timeOptions = [];
        foreach (self::timeOptions($order, new SlotEngine(OptionsRepository::instance())) as $value => $label) {
            $timeOptions[] = ['value' => $value, 'label' => $label];
        }

        return [
            'currentLabel' => $order->slotLabel(),
            'dateValue' => $start?->format('Y-m-d') ?? '',
            'timeOptions' => $timeOptions,
            'selectedTime' => $start?->format('H:i') ?? '',
            'nonceField' => (string) wp_nonce_field(
                PickupSlotMetaBox::nonceAction($order->id()),
                PickupSlotMetaBox::NONCE_FIELD,
                false,
                false,
            ),
            'printUrl' => self::printUrl($order->id()),
            'fields' => [
                'date' => PickupSlotMetaBox::FIELD_DATE,
                'time' => PickupSlotMetaBox::FIELD_TIME,
                'force' => PickupSlotMetaBox::FIELD_FORCE,
            ],
            'i18n' => [
                'currentHeading' => __('Huidig afhaalmoment', 'minomarkt'),
                'noSlot' => __('Nog geen afhaalmoment gekozen.', 'minomarkt'),
                'dateLabel' => __('Datum', 'minomarkt'),
                'timeLabel' => __('Tijd', 'minomarkt'),
                'timePlaceholder' => __('Kies een tijd', 'minomarkt'),
                'forceLabel' => __('Toch inplannen (vol)', 'minomarkt'),
                'description' => __('Wijzigen werkt de bestelkaart in de chat bij; de klant krijgt geen bericht.', 'minomarkt'),
                'printButton' => __('Print bon', 'minomarkt'),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function timeOptions(Order $order, SlotEngine $engine): array
    {
        $times = $engine->getTemplateSlotTimes();

        $start = $order->slotStart();
        if ($start === null) {
            return $times;
        }

        $current = $start->format('H:i');
        if (!array_key_exists($current, $times)) {
            $times[$current] = $order->slotShortLabel();
            ksort($times, SORT_STRING);
        }

        return $times;
    }

    private static function printUrl(int $orderId): string
    {
        if (!current_user_can('manage_woocommerce')) {
            return '';
        }

        $url = add_query_arg(
            [
                'action' => PrintAdminPage::REQUEUE_ACTION,
                PrintAdminPage::REQUEUE_ORDER_ARG => $orderId,
            ],
            admin_url('admin-post.php'),
        );

        return esc_url(wp_nonce_url($url, PrintAdminPage::requeueNonceAction($orderId)));
    }
}

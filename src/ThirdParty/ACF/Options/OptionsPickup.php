<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class OptionsPickup extends BaseOptions
{
    public static string $pageTitle = 'Pickup Settings';

    public static string $menuTitle = 'Pickup';

    public static string $menuSlug = 'pickup';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addGroup('pickup', ['label' => 'Afhaal-instellingen'])
            ->addFields(ReusableFields::tabContent())
            ->addNumber('slot_duration_minutes', [
                'label' => 'Slot-duur (minuten)',
                'default_value' => 30,
                'min' => 5,
                'max' => 240,
                'step' => 5,
            ])
            ->addNumber('max_orders_per_slot', [
                'label' => 'Max bestellingen per slot',
                'default_value' => 5,
                'min' => 1,
                'max' => 50,
            ])
            ->addNumber('lead_time_minutes', [
                'label' => 'Minimum voorbereidingstijd (minuten)',
                'default_value' => 60,
                'min' => 0,
            ])
            ->addNumber('unpaid_hold_minutes', [
                'label' => 'Onbetaalde bestelling houdt slot vast (minuten)',
                'default_value' => 30,
                'min' => 5,
                'max' => 1440,
            ])
            ->addNumber('advance_days_visible', [
                'label' => 'Hoeveel dagen vooruit tonen',
                'default_value' => 7,
                'min' => 1,
                'max' => 30,
            ])
            ->addRepeater('exceptions', [
                'label' => 'Uitzonderingsdagen (feestdagen, vakanties)',
                'layout' => 'block',
                'button_label' => 'Voeg dag toe',
            ])
                ->addDatePicker('date', [
                    'label' => 'Datum',
                    'display_format' => 'd-m-Y',
                    'return_format' => 'Y-m-d',
                ])
                ->addTrueFalse('closed', [
                    'label' => 'Gesloten',
                    'default_value' => 1,
                    'ui' => 1,
                ])
                ->addTimePicker('custom_open', [
                    'label' => 'Open (indien afwijkend)',
                    'display_format' => 'H:i',
                    'return_format' => 'H:i',
                    'conditional_logic' => [[['field' => 'closed', 'operator' => '!=', 'value' => '1']]],
                ])
                ->addTimePicker('custom_close', [
                    'label' => 'Sluit (indien afwijkend)',
                    'display_format' => 'H:i',
                    'return_format' => 'H:i',
                    'conditional_logic' => [[['field' => 'closed', 'operator' => '!=', 'value' => '1']]],
                ])
            ->endRepeater()
            ->addTab('order_limits', ['label' => 'Bestellimieten'])
            ->addNumber('max_total_items', ['label' => 'Max artikelen per bestelling', 'default_value' => 100, 'min' => 1])
            ->addNumber('max_total_weight_kg', ['label' => 'Max gewicht per bestelling (kg)', 'default_value' => 50, 'min' => 1])
            ->addNumber('max_items_per_product', ['label' => 'Max per product', 'default_value' => 20, 'min' => 1])
            ->addTab('checkout', ['label' => 'Afrekenen'])
            ->addTrueFalse('show_saved_addresses', [
                'label' => 'Opgeslagen adressen tonen bij afrekenen',
                'default_value' => 0,
                'ui' => 1,
            ])
            ->endGroup();
    }
}

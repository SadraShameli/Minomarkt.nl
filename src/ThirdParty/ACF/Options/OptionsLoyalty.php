<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\ThirdParty\ACF\Base\BaseOptions;

final class OptionsLoyalty extends BaseOptions
{
    public static string $pageTitle = 'Loyaliteitsprogramma';

    public static string $menuTitle = 'Loyaliteit';

    public static string $menuSlug = 'loyalty';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addTab('general', ['label' => 'Algemeen', 'placement' => 'left'])
            ->addTrueFalse('loyalty_enabled', [
                'label' => 'Programma inschakelen',
                'instructions' => 'Klanten sparen punten op afgehaalde bestellingen.',
                'ui' => 1,
                'default_value' => 0,
            ])

            ->addTab('earning', ['label' => 'Punten verdienen', 'placement' => 'left'])
            ->addNumber('loyalty_earn_rate', [
                'label' => 'Verdien-rate (punten per €)',
                'instructions' => 'Bijv. 1 = 1 punt per bestede euro.',
                'default_value' => 1,
                'min' => 0,
                'step' => 0.1,
            ])
            ->addSelect('loyalty_rounding', [
                'label' => 'Afronding',
                'choices' => [
                    'floor' => 'Naar beneden',
                    'round' => 'Rekenkundig',
                ],
                'default_value' => 'floor',
                'allow_null' => 0,
                'return_format' => 'value',
            ])

            ->addTab('redemption', ['label' => 'Punten inwisselen', 'placement' => 'left'])
            ->addNumber('loyalty_point_value', [
                'label' => 'Waarde per punt (€)',
                'instructions' => 'Bijv. 0,05 = 100 punten is €5 korting.',
                'default_value' => 0.05,
                'min' => 0,
                'step' => 0.01,
            ])
            ->addNumber('loyalty_min_redeem_points', [
                'label' => 'Minimum punten om in te wisselen',
                'default_value' => 100,
                'min' => 0,
            ])
            ->addSelect('loyalty_max_redeem_mode', [
                'label' => 'Maximale korting per bestelling',
                'choices' => [
                    'none' => 'Geen limiet',
                    'percent' => 'Percentage van bestelling',
                    'fixed' => 'Vast bedrag (€)',
                ],
                'default_value' => 'none',
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->addNumber('loyalty_max_redeem_value', [
                'label' => 'Maximum (percentage of vast bedrag)',
                'default_value' => 0,
                'min' => 0,
                'conditional_logic' => [[
                    ['field' => 'loyalty_max_redeem_mode', 'operator' => '!=', 'value' => 'none'],
                ]],
            ])

            ->addTab('expiry', ['label' => 'Vervaldatum', 'placement' => 'left'])
            ->addSelect('loyalty_expiry_mode', [
                'label' => 'Vervalmodus',
                'choices' => [
                    'never' => 'Punten vervallen nooit',
                    'rolling' => 'X dagen na verdienen',
                    'inactivity' => 'X dagen zonder activiteit',
                ],
                'default_value' => 'never',
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->addNumber('loyalty_expiry_days', [
                'label' => 'Aantal dagen',
                'default_value' => 365,
                'min' => 1,
                'conditional_logic' => [[
                    ['field' => 'loyalty_expiry_mode', 'operator' => '!=', 'value' => 'never'],
                ]],
            ])
            ->addTrueFalse('loyalty_reverse_on_cancel', [
                'label' => 'Punten terugdraaien bij annulering of terugbetaling',
                'ui' => 1,
                'default_value' => 1,
            ]);
    }
}

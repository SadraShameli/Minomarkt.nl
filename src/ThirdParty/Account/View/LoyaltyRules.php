<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Core\Config\Section\LoyaltyOptions;
use App\ThirdParty\Loyalty\ExpiryMode;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyExpiry;

final readonly class LoyaltyRules
{
    /**
     * @param list<LoyaltyStep> $steps
     */
    private function __construct(
        public string $earning,
        public array $steps,
        public string $conditions,
    ) {
    }

    public static function of(LoyaltyOptions $options, LoyaltyAccount $account): self
    {
        $earning = self::earning($options);
        $steps = [
            new LoyaltyStep(
                __('Spaar bij elke bestelling', 'minomarkt'),
                self::sentences($earning, __('Statiegeld telt niet mee.', 'minomarkt')),
                LoyaltyDrawing::Coin,
            ),
            new LoyaltyStep(
                __('Haal je bestelling op', 'minomarkt'),
                __('Je punten worden bijgeschreven na afhalen.', 'minomarkt'),
                LoyaltyDrawing::Bag,
            ),
        ];

        if (LoyaltyGoal::isRedeemable($options)) {
            $steps[] = new LoyaltyStep(
                __('Wissel ze in', 'minomarkt'),
                self::redeeming($options),
                LoyaltyDrawing::Phone,
            );
        }

        return new self($earning, $steps, self::sentences(self::expiry($options, $account), self::reversal($options)));
    }

    private static function earning(LoyaltyOptions $options): string
    {
        $rate = wc_format_localized_decimal((string) $options->earnRate());

        return sprintf(
            $rate === '1' ? __('Je spaart %s punt per €1.', 'minomarkt') : __('Je spaart %s punten per €1.', 'minomarkt'),
            $rate,
        );
    }

    private static function redeeming(LoyaltyOptions $options): string
    {
        $target = $options->minRedeemPoints();
        $reward = LoyaltyGoal::reward($options);

        return self::sentences(
            match (true) {
                $target === 0 => '',
                $reward !== '' => sprintf(_n('Vanaf %1$d punt krijg je %2$s korting.', 'Vanaf %1$d punten krijg je %2$s korting.', $target, 'minomarkt'), $target, $reward),
                default => sprintf(_n('Vanaf %d punt krijg je korting.', 'Vanaf %d punten krijg je korting.', $target, 'minomarkt'), $target),
            },
            sprintf(__('Elk punt is %s waard.', 'minomarkt'), LoyaltyAmount::exactMoney($options->pointValue())),
            __('Je wisselt ze in bij het afrekenen.', 'minomarkt'),
        );
    }

    private static function expiry(LoyaltyOptions $options, LoyaltyAccount $account): string
    {
        $days = $options->expiryDays();
        $rule = match ($options->expiryMode()) {
            ExpiryMode::Never => __('Je punten vervallen niet.', 'minomarkt'),
            ExpiryMode::Rolling => sprintf(_n('Je punten vervallen %d dag nadat je ze hebt gespaard.', 'Je punten vervallen %d dagen nadat je ze hebt gespaard.', $days, 'minomarkt'), $days),
            ExpiryMode::Inactivity => sprintf(_n('Je punten vervallen na %d dag zonder nieuwe punten of korting.', 'Je punten vervallen na %d dagen zonder nieuwe punten of korting.', $days, 'minomarkt'), $days),
        };
        $next = LoyaltyExpiry::preview($account, $options);

        return $next === null ? $rule : self::sentences($rule, sprintf(
            _n('%1$d punt vervalt op %2$s.', '%1$d punten vervallen op %2$s.', $next->points, 'minomarkt'),
            $next->points,
            (string) wp_date('j F Y', $next->at->getTimestamp()),
        ));
    }

    private static function reversal(LoyaltyOptions $options): string
    {
        return $options->reverseOnCancel()
            ? __('Wordt een bestelling geannuleerd of terugbetaald, dan draaien we de punten terug.', 'minomarkt')
            : '';
    }

    private static function sentences(string ...$sentences): string
    {
        return implode(' ', array_filter($sentences, static fn (string $sentence): bool => $sentence !== ''));
    }
}

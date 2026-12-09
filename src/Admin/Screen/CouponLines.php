<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\Coupon\CouponCreateInput;
use App\ThirdParty\Woo\CouponSummary;
use App\ThirdParty\Woo\CouponType;

final class CouponLines
{
    private const SEPARATOR = ' · ';

    public static function discount(?CouponType $type, float $amount): string
    {
        return match ($type) {
            CouponType::Percentage => rtrim(rtrim(number_format($amount, 2, ',', ''), '0'), ',') . '%',
            CouponType::Fixed => PlainText::price($amount),
            null => PlainText::price($amount) . ' ' . __('(ander type)', 'minomarkt'),
        };
    }

    public static function usage(?int $limit, ?int $used = null): string
    {
        if ($used !== null) {
            return $limit !== null
                ? sprintf(__('%1$d van %2$d× gebruikt', 'minomarkt'), $used, $limit)
                : sprintf(__('%d× gebruikt', 'minomarkt'), $used);
        }

        return $limit !== null ? sprintf(__('Maximaal %d keer te gebruiken', 'minomarkt'), $limit) : __('onbeperkt te gebruiken', 'minomarkt');
    }

    public static function validity(?\DateTimeImmutable $until): string
    {
        return $until !== null
            ? sprintf(__('Geldig tot en met %s', 'minomarkt'), wp_date('D j M Y', $until->getTimestamp()))
            : __('geen einddatum', 'minomarkt');
    }

    public static function minimum(?float $minimum): string
    {
        return $minimum !== null
            ? sprintf(__('Minimale besteding %s', 'minomarkt'), PlainText::price($minimum))
            : __('Geen minimale besteding', 'minomarkt');
    }

    public static function forInput(CouponCreateInput $input): string
    {
        return implode(self::SEPARATOR, [
            self::discount($input->type, $input->amount),
            self::usage($input->usageLimit),
            self::validity($input->validUntil),
            self::minimum($input->minimumSpend),
        ]);
    }

    public static function forSummary(CouponSummary $coupon, \DateTimeImmutable $now): ScreenLine
    {
        $parts = [
            self::discount($coupon->type, $coupon->amount),
            self::usage($coupon->usageLimit, $coupon->usageCount),
        ];

        if ($coupon->createdAt !== null) {
            $parts[] = sprintf(__('Aangemaakt op %s', 'minomarkt'), PlainText::date($coupon->createdAt));
        }

        if ($coupon->expiresAt !== null) {
            $parts[] = self::validity($coupon->expiresAt);
        }

        if ($coupon->minimumSpend !== null) {
            $parts[] = self::minimum($coupon->minimumSpend);
        }

        $parts[] = match (true) {
            !$coupon->published => __('Uitgeschakeld', 'minomarkt'),
            $coupon->isExpired($now) => __('Verlopen', 'minomarkt'),
            $coupon->isUsedUp() => __('Gebruikslimiet bereikt', 'minomarkt'),
            default => __('Actief', 'minomarkt'),
        };

        return new ScreenLine(
            [TextSpan::code($coupon->code), new TextSpan(self::SEPARATOR . implode(self::SEPARATOR, $parts))],
            $coupon->isActive($now) ? Icon::Coupon : Icon::Off,
        );
    }
}

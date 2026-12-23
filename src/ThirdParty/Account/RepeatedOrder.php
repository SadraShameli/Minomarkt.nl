<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Feedback\SessionNotices;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;

final class RepeatedOrder
{
    public int $added = 0;

    /** @var list<string> */
    private array $remarks = [];

    /** @var list<string> */
    private array $unavailable = [];

    public function unavailable(string $dish): void
    {
        $this->unavailable[] = esc_html($dish);
    }

    public function refused(\WC_Order_Item_Product $item, string $reason): void
    {
        $product = $item->get_product();
        $name = $product instanceof \WC_Product && $product->is_visible()
            ? self::link((string) $product->get_permalink(), $item->get_name())
            : esc_html($item->get_name());

        $this->remarks[] = sprintf(
            /* translators: 1: dish, 2: reason */
            __('%1$s is niet toegevoegd. %2$s', 'minomarkt'),
            $name,
            esc_html($reason),
        );
    }

    public function packageRefused(string $title, int $missing, int $ordered, string $reason): void
    {
        $this->remarks[] = sprintf(
            /* translators: 1: package, 2: reason */
            __('%1$s is niet toegevoegd. %2$s', 'minomarkt'),
            esc_html($ordered > 1 ? $missing . '× ' . $title : $title),
            esc_html($reason),
        );
    }

    public function packageLoose(string $title, ?Bundle $bundle, ?string $reason = null): void
    {
        $this->remarks[] = implode(' ', array_filter([
            $reason === null ? '' : sprintf(
                /* translators: 1: package, 2: reason */
                __('%1$s kan niet als pakket worden toegevoegd. %2$s', 'minomarkt'),
                esc_html($title),
                esc_html($reason),
            ),
            sprintf(
                /* translators: %s: package */
                __('De gerechten uit %s staan los in je winkelmandje, zonder pakketkorting.', 'minomarkt'),
                esc_html($title),
            ),
            $bundle !== null
                ? self::link((string) get_permalink($bundle->id), __('Bekijk het pakket', 'minomarkt'))
                : self::link(BundleHub::url(), __('Bekijk alle pakketten', 'minomarkt')),
        ]));
    }

    public function announce(): void
    {
        foreach ($this->remarks as $remark) {
            wc_add_notice($remark, $this->added > 0 ? 'notice' : 'error', SessionNotices::staying());
        }
        if ($this->added === 0) {
            wc_add_notice(__('Geen producten uit deze bestelling konden opnieuw worden toegevoegd.', 'minomarkt'), 'error');

            return;
        }
        if ($this->unavailable !== []) {
            wc_add_notice(
                sprintf(
                    /* translators: %s: comma-separated product names */
                    __('Sommige producten zijn niet beschikbaar en zijn overgeslagen: %s', 'minomarkt'),
                    implode(', ', $this->unavailable),
                ),
                'notice',
                SessionNotices::staying(),
            );
        }

        wc_add_notice(
            sprintf(
                /* translators: %d: count */
                _n('%d product opnieuw toegevoegd.', '%d producten opnieuw toegevoegd.', $this->added, 'minomarkt'),
                $this->added,
            ),
            'success',
        );
    }

    private static function link(string $url, string $label): string
    {
        return sprintf('<a href="%s">%s</a>', esc_url($url), esc_html($label));
    }
}

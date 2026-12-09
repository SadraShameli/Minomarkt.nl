<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ServiceArea\ShopFacts;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;

final class BundleSingleContext
{
    /**
     * @return array<string, mixed>
     */
    public static function build(Bundle $bundle): array
    {
        $detail = BundleContext::build($bundle);

        return [
            'bundle' => $detail,
            'configuration' => $detail['requiresConfiguration'] ? BundleContext::configure($bundle) : null,
            'facts' => self::facts(),
            'hubButton' => BundleHub::button(),
            'steps' => PickupSteps::block(),
            'more' => self::more($bundle),
        ];
    }

    /**
     * @return list<IconFact>
     */
    private static function facts(): array
    {
        return [
            new IconFact(SvgIcon::Clock, __('Jij kiest het afhaalmoment', 'minomarkt'), __('Warm en vers klaar op het tijdstip dat jou uitkomt.', 'minomarkt')),
            new IconFact(SvgIcon::Check, __('100% halal', 'minomarkt'), __('Al ons vlees is halal en wordt elke dag vers bereid.', 'minomarkt')),
            new IconFact(SvgIcon::MapPin, sprintf(__('Afhalen in %s', 'minomarkt'), ShopFacts::locality()), ShopFacts::address()),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function more(Bundle $current): array
    {
        $bundles = [];
        foreach (Bundle::published() as $bundle) {
            if ($bundle->id !== $current->id) {
                $bundles[] = BundleContext::build($bundle);
            }
        }

        return [
            'fields' => ['title' => __('Meer pakketten', 'minomarkt')],
            'display' => 'slider',
            'bundles' => $bundles,
            'hubButton' => BundleHub::button(),
            'blockLayout' => BlockSpacing::VERTICAL,
        ];
    }
}

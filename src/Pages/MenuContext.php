<?php

declare(strict_types=1);

namespace App\Pages;

final class MenuContext
{
    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks, \WP_Post $page): array
    {
        $hero = $blocks->first('shop-hero');
        $menu = $blocks->first('menu-book');
        $order = $blocks->first('split-content');
        $facts = $blocks->first('split-icon');

        return [
            'opening' => PageOpening::of($hero, $page),
            'openingPhotos' => MenuPhotos::Opening->of($hero),
            'menu' => $menu,
            'order' => MenuOrder::of($order),
            'factsTitle' => $facts?->text('title'),
            'facts' => MenuFact::listOf($facts),
            'rest' => $blocks->except($hero, $menu, $order, $facts),
        ];
    }
}

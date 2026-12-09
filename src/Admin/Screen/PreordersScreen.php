<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Product\PreorderCatalog;
use App\Product\PreorderWindow;

final class PreordersScreen extends AbstractMenuScreen
{
    private const SEPARATOR = ' · ';

    private const MAX_NAME_LENGTH = 40;

    public function __construct(private readonly PreorderCatalog $catalog)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Preorders;
    }

    public function build(ScreenRequest $request): Screen
    {
        $windows = $this->catalog->upcoming(self::now(), includePurchased: true);
        $navigation = $this->refreshRow($request, ScreenRoute::Pickup);

        if ($windows === []) {
            return $this->menu(Icon::Preorder, __('Voorbestellingen', 'minomarkt'), [new ScreenSection(null, [
                self::emptyLine(__('Er staan geen afhaalmomenten voor voorbestelproducten gepland.', 'minomarkt')),
                new ScreenLine([TextSpan::italic(__('Je kunt voorbestellen per product instellen op het tabblad Voorbestelling in wp-admin.', 'minomarkt'))]),
            ])], [], $navigation);
        }

        $slice = PageSlice::of($windows, $request->page);
        $grouped = [];
        foreach ($slice->items as $window) {
            $grouped[$window->preorder->pickupDateKey()][] = $window;
        }

        $sections = [];
        foreach ($grouped as $group) {
            $sections[] = new ScreenSection(
                sprintf(__('Afhalen %s', 'minomarkt'), PlainText::date($group[0]->preorder->pickupDate)),
                array_map(self::line(...), $group),
            );
        }

        return $this->menu(
            Icon::Preorder,
            sprintf(__('Voorbestellingen · %d', 'minomarkt'), count($windows)),
            $sections,
            [],
            $navigation,
            $slice->pagination(ScreenRoute::Preorders, ''),
        );
    }

    private static function line(PreorderWindow $window): ScreenLine
    {
        $details = [
            sprintf(_n('%d stuk besteld', '%d stuks besteld', $window->purchased, 'minomarkt'), $window->purchased),
            sprintf(_n('%d stuk te bereiden', '%d stuks te bereiden', $window->toPrepare, 'minomarkt'), $window->toPrepare),
            match (true) {
                !$window->isOpen => __('Je kunt niet meer bestellen', 'minomarkt'),
                !$window->inStock => __('Uitverkocht', 'minomarkt'),
                default => sprintf(__('Te bestellen tot %s', 'minomarkt'), PlainText::dateTime($window->preorder->orderUntil)),
            },
        ];

        if ($window->remaining !== null) {
            $details[] = sprintf(__('Nog %d beschikbaar', 'minomarkt'), $window->remaining);
        }

        return new ScreenLine([
            TextSpan::bold(PlainText::truncate($window->name, self::MAX_NAME_LENGTH)),
            new TextSpan(self::SEPARATOR . implode(self::SEPARATOR, $details)),
        ], $window->isOrderable() ? Icon::On : Icon::Locked);
    }
}

<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

final readonly class MenuPanel
{
    /** @var non-empty-list<array{MenuPanelTone, positive-int}> */
    private const array RHYTHM = [
        [MenuPanelTone::Sand, 1],
        [MenuPanelTone::White, 2],
        [MenuPanelTone::Dark, 4],
        [MenuPanelTone::Light, 2],
        [MenuPanelTone::Terra, 2],
        [MenuPanelTone::Sand, 1],
        [MenuPanelTone::White, 1],
        [MenuPanelTone::Dark, 1],
        [MenuPanelTone::Light, 3],
    ];

    private const MenuPanelTone TONE_AFTER_MENU = MenuPanelTone::Terra;

    /**
     * @param non-empty-list<MenuCategory> $categories
     */
    private function __construct(
        public MenuPanelTone $tone,
        public array $categories,
    ) {
    }

    /**
     * @param list<MenuCategory> $categories
     * @return list<self>
     */
    public static function listOf(array $categories): array
    {
        $panels = [];
        for ($step = 0; $categories !== []; $step++) {
            [$tone, $size] = self::RHYTHM[$step % count(self::RHYTHM)];
            $group = array_splice($categories, 0, $size);
            $isLast = $categories === [];
            $panels[] = new self($isLast && $tone === self::TONE_AFTER_MENU ? MenuPanelTone::White : $tone, $group);
        }

        return $panels;
    }
}

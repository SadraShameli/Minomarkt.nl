<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Deployment\ContentUpgrade\Texts\CategoryTexts;
use App\Deployment\ContentUpgrade\Texts\DishTexts;
use App\Deployment\ContentUpgrade\Texts\MenuTexts;
use App\Deployment\ContentUpgrade\Texts\PackageTexts;
use App\Deployment\ContentUpgrade\Texts\PageTexts;
use App\Deployment\ContentUpgrade\Texts\ReviewTexts;
use App\Deployment\ContentUpgrade\Texts\TextChange;

final readonly class ShopTextsStep implements ContentUpgradeStep
{
    public function name(): string
    {
        return 'shop-texts';
    }

    public function pending(): array
    {
        return array_map(
            static fn (TextChange $change): string => $change->describe(),
            array_values(array_filter(self::changes(), static fn (TextChange $change): bool => $change->isPending())),
        );
    }

    public function run(): void
    {
        foreach (self::changes() as $change) {
            $change->run();
        }
    }

    /**
     * @return list<TextChange>
     */
    private static function changes(): array
    {
        return [
            ...DishTexts::changes(),
            ...CategoryTexts::changes(),
            ...PackageTexts::changes(),
            ...MenuTexts::changes(),
            ...ReviewTexts::changes(),
            ...PageTexts::changes(),
        ];
    }
}

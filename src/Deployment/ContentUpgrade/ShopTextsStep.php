<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Deployment\ContentUpgrade\Texts\CategoryTexts;
use App\Deployment\ContentUpgrade\Texts\DishTexts;
use App\Deployment\ContentUpgrade\Texts\MenuTexts;
use App\Deployment\ContentUpgrade\Texts\PackageTexts;
use App\Deployment\ContentUpgrade\Texts\PageTexts;
use App\Deployment\ContentUpgrade\Texts\ReviewTexts;
use App\Deployment\ContentUpgrade\Texts\TextChanges;

final readonly class ShopTextsStep implements ContentUpgradeStep, SkipsWhatIsMissing
{
    public function name(): string
    {
        return 'shop-texts';
    }

    public function pending(): array
    {
        return self::texts()->pending();
    }

    public function skipped(): array
    {
        return self::texts()->skipped();
    }

    public function run(): void
    {
        self::texts()->run();
    }

    private static function texts(): TextChanges
    {
        return new TextChanges(
            ...DishTexts::changes(),
            ...CategoryTexts::changes(),
            ...PackageTexts::changes(),
            ...MenuTexts::changes(),
            ...ReviewTexts::changes(),
            ...PageTexts::changes(),
        );
    }
}

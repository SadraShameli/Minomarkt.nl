<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Deployment\ContentUpgrade\Texts\ArticleTexts;
use App\Deployment\ContentUpgrade\Texts\LegalPageTexts;
use App\Deployment\ContentUpgrade\Texts\SitePageTexts;
use App\Deployment\ContentUpgrade\Texts\TextChanges;

final readonly class PageTextsStep implements ContentUpgradeStep
{
    public function name(): string
    {
        return 'page-texts';
    }

    public function pending(): array
    {
        return self::texts()->pending();
    }

    public function run(): void
    {
        self::texts()->run();
    }

    private static function texts(): TextChanges
    {
        return new TextChanges(...SitePageTexts::changes(), ...ArticleTexts::changes(), ...LegalPageTexts::changes());
    }
}

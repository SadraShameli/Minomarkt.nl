<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

final readonly class PageTextsStep implements ContentUpgradeStep
{
    public function name(): string
    {
        return 'page-texts';
    }

    public function pending(): array
    {
        return array_merge(...array_map(static fn (PostTexts $texts): array => $texts->pending(), self::texts()));
    }

    public function run(): void
    {
        foreach (self::texts() as $texts) {
            $texts->run();
        }
    }

    /**
     * @return list<PostTexts>
     */
    private static function texts(): array
    {
        return [...SitePageTexts::all(), ...ArticleTexts::all(), ...LegalPageTexts::all()];
    }
}

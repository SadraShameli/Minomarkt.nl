<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Consent\ConsentKind;
use App\ThirdParty\ACF\Base\BaseBlock;
use Timber\Timber;

final class BlockConsentSwitches extends BaseBlock
{
    public const string ANCHOR = 'toestemming';

    public static string $blockName = 'consent-switches';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Consent Switches';

    public static string $blockIcon = 'yes-alt';

    public static string $blockMessage = 'Hier past een bezoeker de keuze voor cookies aan';

    /** @var array<string> */
    public static array $blockKeywords = ['cookies', 'toestemming'];

    /**
     * @param array<string, mixed> $context
     * @param array<string, mixed> $fields
     * @param array<string, mixed> $block
     */
    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        Timber::render('blocks/consent-switches.twig', ['anchor' => self::ANCHOR, 'kinds' => ConsentKind::cases()]);
    }

    protected function addFieldsContent(): void
    {
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}

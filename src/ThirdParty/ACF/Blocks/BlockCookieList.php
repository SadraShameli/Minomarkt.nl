<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Consent\ConsentService;
use App\ThirdParty\ACF\Base\BaseBlock;
use Timber\Timber;

final class BlockCookieList extends BaseBlock
{
    public static string $blockName = 'cookie-list';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Cookie List';

    public static string $blockIcon = 'list-view';

    public static string $blockMessage = 'Toont alle cookies uit de vaste lijst van de site';

    /** @var array<string> */
    public static array $blockKeywords = ['cookies', 'cookiebeleid'];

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
        Timber::render('blocks/cookie-list.twig', ['services' => ConsentService::cases()]);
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

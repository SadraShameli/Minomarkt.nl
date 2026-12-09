<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockAccountDashboard extends BaseBlock
{
    public static string $blockName = 'account_dashboard';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Account Dashboard';

    public static string $blockIcon = 'admin-users';

    /** @var array<string> */
    public static array $blockKeywords = ['account', 'mijn account', 'dashboard', 'profiel', 'profile'];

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
        if ($is_preview || is_admin() || (defined('REST_REQUEST') && REST_REQUEST)) {
            echo '<div class="mino-account-preview"><strong>Account Dashboard</strong><br/><small>Wordt op de live pagina vervangen door het account-overzicht.</small></div>';
            return;
        }

        echo '<section class="mino-account-page"><div class="container">';
        echo do_shortcode('[woocommerce_my_account]');
        echo '</div></section>';
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('heading', [
                'label' => 'Heading',
            ])
            ->addTextarea('intro', [
                'label' => 'Intro tekst',
                'rows' => 2,
            ]);
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}

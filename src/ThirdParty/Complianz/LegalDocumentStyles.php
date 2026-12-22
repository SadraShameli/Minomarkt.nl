<?php

declare(strict_types=1);

namespace App\ThirdParty\Complianz;

use App\Core\Bootable;
use App\Core\StorefrontPage;

final class LegalDocumentStyles implements Bootable
{
    private const string PLUGIN_STYLE = 'cmplz-document';

    private const int AFTER_PLUGIN = 20;

    public function boot(): void
    {
        add_action('wp_enqueue_scripts', [$this, 'replacePluginStyle'], self::AFTER_PLUGIN);
    }

    public function replacePluginStyle(): void
    {
        if (StorefrontPage::Legal->isPresent()) {
            wp_dequeue_style(self::PLUGIN_STYLE);
        }
    }
}

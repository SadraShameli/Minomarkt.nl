<?php

declare(strict_types=1);

namespace App\Core;

final class EarlyClicks implements Bootable
{
    private const string SCRIPT = __DIR__ . '/early-clicks.js';

    public function boot(): void
    {
        add_action('wp_head', $this->print(...), 1);
    }

    private function print(): void
    {
        if (wp_script_is(Enqueues::APP_SCRIPT_HANDLE, 'enqueued')) {
            wp_print_inline_script_tag((string) file_get_contents(self::SCRIPT), ['data-no-optimize' => '1']);
        }
    }
}

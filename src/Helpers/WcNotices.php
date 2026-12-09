<?php

declare(strict_types=1);

namespace App\Helpers;

final class WcNotices
{
    public static function render(): string
    {
        if (!function_exists('woocommerce_output_all_notices')) {
            return '';
        }

        ob_start();
        woocommerce_output_all_notices();

        return (string) ob_get_clean();
    }
}

<?php

declare(strict_types=1);

namespace App\Core\Feedback;

use App\Core\Bootable;
use App\Helpers\HtmlText;
use App\Helpers\Toast;
use App\Helpers\ToastSource;
use App\Helpers\ToastType;

final class SessionNotices implements Bootable
{
    private const string SOURCE = 'source';

    private const string STAYS = 'stays';

    private const string PAY_FORM = 'before_woocommerce_pay_form';

    private const string PRINTED_CLASS = 'mino-notice';

    private const array PRINTING_HOOKS = [
        'woocommerce_cart_is_empty' => 5,
        'woocommerce_shortcode_before_product_cat_loop' => 10,
        'woocommerce_before_shop_loop' => 10,
        'woocommerce_before_single_product' => 10,
        'woocommerce_before_cart' => 10,
        'woocommerce_before_checkout_form_cart_notices' => 10,
        'woocommerce_before_checkout_form' => 10,
        'woocommerce_account_content' => 5,
        'woocommerce_before_customer_login_form' => 10,
        'woocommerce_before_lost_password_form' => 10,
        'before_woocommerce_pay' => 10,
        'woocommerce_before_reset_password_form' => 10,
    ];

    private const array ALLOWED_HTML = [
        'a' => ['href' => true, 'rel' => true, 'target' => true],
        'b' => [],
        'br' => [],
        'em' => [],
        'strong' => [],
    ];

    public function boot(): void
    {
        add_action('init', $this->stopPrinting(...), PHP_INT_MAX);
        add_action('template_redirect', $this->keepOutOfCache(...), PHP_INT_MAX);
        add_action(self::PAY_FORM, $this->startCollecting(...), PHP_INT_MIN);
        add_action(self::PAY_FORM, $this->collectPrinted(...), PHP_INT_MAX);
    }

    /**
     * @return array{stays: true}
     */
    public static function staying(): array
    {
        return [self::STAYS => true];
    }

    /**
     * @param \Closure(): void $check
     */
    public static function from(ToastSource $source, \Closure $check): void
    {
        $earlier = wc_get_notices();
        wc_clear_notices();
        $check();
        $merged = $earlier;
        foreach (wc_get_notices() as $type => $notices) {
            foreach (is_array($notices) ? $notices : [] as $notice) {
                $data = is_array($notice['data'] ?? null) ? $notice['data'] : [];
                $merged[$type][] = [...$notice, 'data' => [...$data, self::SOURCE => $source->value]];
            }
        }
        wc_set_notices($merged);
    }

    /**
     * @return list<Toast>
     */
    public static function take(): array
    {
        if (self::isEmpty()) {
            return [];
        }

        $notices = wc_get_notices();
        wc_clear_notices();
        $toasts = [];
        foreach (['success' => ToastType::Success, 'notice' => ToastType::Info, 'error' => ToastType::Error] as $name => $type) {
            $collected = is_array($notices[$name] ?? null) ? $notices[$name] : [];
            foreach (ToastSource::cases() as $source) {
                $toast = self::toast($type, $source, array_filter($collected, static fn (mixed $notice): bool => self::sourceOf($notice) === $source));
                if ($toast !== null) {
                    $toasts[] = $toast;
                }
            }
        }

        return $toasts;
    }

    /**
     * @param array<array-key, mixed> $notices
     */
    private static function toast(ToastType $type, ToastSource $source, array $notices): ?Toast
    {
        $lines = [];
        $stays = false;
        foreach ($notices as $notice) {
            $text = is_array($notice) ? $notice['notice'] ?? '' : $notice;
            $line = is_string($text) ? trim(wp_kses($text, self::ALLOWED_HTML)) : '';
            if ($line === '') {
                continue;
            }
            $lines[] = $line;
            $stays = $stays || str_contains($line, '<a ') || (is_array($notice) && ($notice['data'][self::STAYS] ?? false) === true);
        }
        if ($lines === []) {
            return null;
        }

        $lines = array_values(array_unique($lines));

        return new Toast(
            $type,
            implode(' ', array_map(HtmlText::plain(...), $lines)),
            lines: $lines,
            stays: $stays,
            source: $source,
        );
    }

    private static function sourceOf(mixed $notice): ToastSource
    {
        $source = is_array($notice) && is_array($notice['data'] ?? null) ? $notice['data'][self::SOURCE] ?? '' : '';

        return ToastSource::tryFrom(is_string($source) ? $source : '') ?? ToastSource::Page;
    }

    private static function isEmpty(): bool
    {
        return did_action('woocommerce_init') === 0 || !WC()->session instanceof \WC_Session || wc_notice_count() === 0;
    }

    private function stopPrinting(): void
    {
        foreach (self::PRINTING_HOOKS as $hook => $priority) {
            remove_action($hook, 'woocommerce_output_all_notices', $priority);
        }
    }

    private function keepOutOfCache(): void
    {
        if (self::isEmpty()) {
            return;
        }

        nocache_headers();
        do_action('litespeed_control_set_nocache', 'mino message for one visitor');
        if (isset($_SERVER[ToastQueue::FETCH_PURPOSE])) {
            status_header(503);
            exit;
        }
    }

    private function startCollecting(): void
    {
        ob_start();
    }

    private function collectPrinted(): void
    {
        $printed = (string) ob_get_clean();
        if (!str_contains($printed, self::PRINTED_CLASS)) {
            echo $printed;

            return;
        }

        wc_add_notice(trim(wp_kses($printed, self::ALLOWED_HTML)), 'error');
    }
}

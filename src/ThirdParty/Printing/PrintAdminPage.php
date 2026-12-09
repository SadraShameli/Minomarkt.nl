<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

use App\Core\Bootable;
use Timber\Timber;

final class PrintAdminPage implements Bootable
{
    public const string PAGE_SLUG = 'mino-print';

    public const string RECEIPT_ACTION = 'mino_print_receipt';

    public const string REQUEUE_ACTION = 'mino_print_requeue';

    public const string REQUEUE_ORDER_ARG = 'order_id';

    public function __construct(
        private readonly ReceiptRenderer $renderer,
    ) {
    }

    public function boot(): void
    {
        add_action('admin_menu', [$this, 'register']);
        add_action('admin_post_' . self::RECEIPT_ACTION, [$this, 'serveReceipt']);
        add_action('admin_post_' . self::REQUEUE_ACTION, [$this, 'requeueReceipt']);
    }

    public static function requeueNonceAction(int $orderId): string
    {
        return self::REQUEUE_ACTION . '_' . $orderId;
    }

    public function register(): void
    {
        $hook = add_submenu_page(
            'woocommerce',
            __('Bonprinter', 'minomarkt'),
            __('Bonprinter', 'minomarkt'),
            'manage_woocommerce',
            self::PAGE_SLUG,
            [$this, 'render'],
        );
        if (is_string($hook)) {
            add_action('load-' . $hook, [$this, 'enqueuePrintDependencies']);
        }
    }

    public function enqueuePrintDependencies(): void
    {
        wp_enqueue_script('wp-api-fetch');
    }

    public function render(): void
    {
        if (!current_user_can('manage_woocommerce') && !current_user_can('manage_options')) {
            wp_die(esc_html__('Geen toegang.', 'minomarkt'), '', ['response' => 403]);
        }
        $json = wp_json_encode(['restRoot' => rest_url('mino/v1/'), 'testReceiptUrl' => add_query_arg(['action' => self::RECEIPT_ACTION, 'id' => 0], admin_url('admin-post.php')), 'timeZone' => wp_timezone_string(), 'labels' => PrintConsoleLabels::all()], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
        if (!is_string($json)) {
            throw new \App\ThirdParty\Printing\Jobs\PrintStorageUnavailable();
        }
        echo (string) Timber::compile('admin/print/dashboard.twig', ['configJson' => $json]);
    }

    public function serveReceipt(): void
    {
        if (!current_user_can('manage_woocommerce') && !current_user_can('manage_options')) {
            wp_die(esc_html__('Geen toegang.', 'minomarkt'), '', ['response' => 403]);
        }

        $rawLayout = $_GET['layout'] ?? '';
        $layout = ReceiptLayout::fromValue(is_string($rawLayout) ? sanitize_text_field(wp_unslash($rawLayout)) : '');

        nocache_headers();
        header('Content-Type: text/html; charset=utf-8');
        header('X-Robots-Tag: noindex, nofollow');

        $id = filter_var($_GET['id'] ?? 0, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
        if (!is_int($id)) {
            wp_die(esc_html__('Ongeldig bestelnummer.', 'minomarkt'), '', ['response' => 400]);
        }
        if ($id === 0) {
            echo $this->renderer->renderTest($layout, autoPrint: ($_GET['preview'] ?? '') !== '1');
            exit;
        }

        $order = wc_get_order($id);
        if (!$order instanceof \WC_Order) {
            status_header(404);
            exit;
        }

        echo $this->renderer->render($order, $layout, autoPrint: ($_GET['preview'] ?? '') !== '1');
        exit;
    }

    public function requeueReceipt(): void
    {
        if (!current_user_can('manage_woocommerce') && !current_user_can('manage_options')) {
            wp_die(esc_html__('Geen toegang.', 'minomarkt'), '', ['response' => 403]);
        }

        $rawId = $_GET[self::REQUEUE_ORDER_ARG] ?? '';
        $orderId = is_string($rawId) ? absint($rawId) : 0;

        check_admin_referer(self::requeueNonceAction($orderId));

        $order = $orderId > 0 ? wc_get_order($orderId) : false;
        if (!$order instanceof \WC_Order) {
            wp_die(esc_html__('Bestelling niet gevonden.', 'minomarkt'), '', ['response' => 404]);
        }

        try {
            PrintQueue::requeue($order);
        } catch (\App\ThirdParty\Printing\Jobs\PrintJobConflict|\App\ThirdParty\Printing\Jobs\PrintStorageUnavailable $exception) {
            wp_die(esc_html($exception->getMessage()), '', ['response' => 409]);
        }
        $order->add_order_note(__('Bon opnieuw in de wachtrij gezet', 'minomarkt'), 0, true);

        wp_safe_redirect($order->get_edit_order_url());
        exit;
    }

}

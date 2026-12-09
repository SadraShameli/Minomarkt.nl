<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;
use App\Customer\BillingAddress;
use App\Customer\Customer;
use App\Helpers\CartContext;
use App\Helpers\AccountLoginContext;
use App\Helpers\AccountPasswordContext;
use App\Helpers\CheckoutContext;
use App\Helpers\DashboardContext;
use App\Helpers\OrderPayContext;
use App\Helpers\PaymentContext;
use App\Helpers\PasswordFormContext;
use App\Helpers\ToastType;
use App\Helpers\WcNotices;
use App\ThirdParty\ACF\Blocks\BlockCart;
use App\ThirdParty\Notifications\Emails\EmailBrand;
use App\ThirdParty\Account\View\PasswordFormMode;
use Timber\Timber;

final class WoocommerceTimber implements Bootable
{
    private const SHIM_DIRECTORY = 'mino-wc-timber';
    private const SHIM_FILE = 'render.php';
    private const SHIM_SOURCE = "<?php\n\ndeclare(strict_types=1);\n\necho \\" . self::class . "::takeRendered();\n";
    private const DIRECTORY_MODE = 0700;
    private const LOG_FORMAT = '[Mino WC Timber] %s is not private and writable, falling back to the WooCommerce template';

    /** @var list<string> */
    private static array $rendered = [];

    /** @var array<string, string> */
    private array $templateMap = [];

    /** @var array<string, callable(array<string, mixed>):array<string, mixed>> */
    private array $contextEnrichers = [];

    private ?string $shim = null;

    private bool $shimResolved = false;

    public function boot(): void
    {
        add_filter('wc_get_template', [$this, 'maybeRouteToTimber'], 10, 5);
        add_filter('woocommerce_kses_notice_allowed_tags', [$this, 'allowNoticeIconMarkup']);

        $this->map('cart/cart.php', 'blocks/cart.twig');
        $this->map('cart/cart-empty.php', 'blocks/cart.twig');
        $this->map('checkout/form-checkout.php', 'blocks/checkout.twig');
        $this->map('checkout/payment.php', 'woocommerce/checkout/payment.twig');
        $this->map('checkout/form-pay.php', 'woocommerce/checkout/form-pay.twig');
        $this->map('checkout/form-verify-email.php', 'woocommerce/checkout/form-verify-email.twig');
        $this->map('myaccount/dashboard.php', 'blocks/account-dashboard.twig');
        $this->map('myaccount/form-login.php', 'blocks/account-dashboard.twig');
        $this->map('myaccount/form-edit-account.php', 'woocommerce/myaccount/edit-account.twig');
        foreach (PasswordFormMode::cases() as $mode) {
            $template = $mode->templatePath();
            $this->map($template, 'woocommerce/myaccount/lost-password.twig');
            $this->enrich($template, static fn (array $args): array => array_merge($args, PasswordFormContext::build(
                $mode,
                is_string($args['key'] ?? null) ? $args['key'] : '',
                is_string($args['login'] ?? null) ? $args['login'] : '',
            )));
        }
        $this->map('myaccount/navigation.php', 'woocommerce/myaccount/navigation.twig');
        $this->map('notices/error.php', 'woocommerce/notices/notice.twig');
        $this->map('notices/success.php', 'woocommerce/notices/notice.twig');
        $this->map('notices/info.php', 'woocommerce/notices/notice.twig');
        $this->map('notices/notice.php', 'woocommerce/notices/notice.twig');
        $this->map('emails/admin-new-order.php', 'emails/admin-new-order.twig');
        $this->map('emails/admin-cancelled-order.php', 'emails/admin-cancelled-order.twig');
        $this->map('emails/admin-failed-order.php', 'emails/admin-failed-order.twig');
        $this->map('emails/customer-completed-order.php', 'emails/customer-completed-order.twig');
        $this->map('emails/customer-failed-order.php', 'emails/customer-failed-order.twig');
        $this->map('emails/customer-invoice.php', 'emails/customer-invoice.twig');
        $this->map('emails/customer-note.php', 'emails/customer-note.twig');
        $this->map('emails/customer-on-hold-order.php', 'emails/customer-on-hold-order.twig');
        $this->map('emails/customer-refunded-order.php', 'emails/customer-refunded-order.twig');
        $this->map('emails/customer-cancelled-order.php', 'emails/customer-cancelled-order.twig');
        $this->map('emails/customer-processing-order.php', 'emails/customer-processing-order.twig');
        $this->map('emails/customer-new-account.php', 'emails/customer-new-account.twig');
        $this->map('emails/customer-reset-password.php', 'emails/customer-reset-password.twig');
        $this->map('emails/customer-verify-email.php', 'emails/customer-verify-email.twig');
        $this->map('emails/admin-payment-gateway-enabled.php', 'emails/admin-payment-gateway-enabled.twig');

        $this->enrich('notices/error.php', static fn (array $args): array => array_merge($args, [
            'type' => ToastType::Error->value,
            'iconName' => 'cross',
        ]));
        $this->enrich('notices/success.php', static fn (array $args): array => array_merge($args, [
            'type' => ToastType::Success->value,
            'iconName' => 'check',
        ]));
        $this->enrich('notices/info.php', static fn (array $args): array => array_merge($args, [
            'type' => ToastType::Info->value,
            'iconName' => 'info',
        ]));
        $this->enrich('notices/notice.php', static fn (array $args): array => array_merge($args, [
            'type' => ToastType::Info->value,
            'iconName' => 'info',
        ]));

        $this->enrich('cart/cart.php', static fn (array $args): array => array_merge($args, [
            'heading' => __('Winkelmandje', 'minomarkt'),
            'showTrustBadges' => true,
            'showCrossSells' => true,
            'continueShoppingUrl' => BlockCart::resolveContinueShoppingUrl(),
            'mino_cart' => CartContext::build(),
            'noticesHtml' => WcNotices::render(),
        ]));
        $this->enrich('cart/cart-empty.php', static fn (array $args): array => array_merge($args, [
            'heading' => __('Winkelmandje', 'minomarkt'),
            'showTrustBadges' => true,
            'showCrossSells' => false,
            'continueShoppingUrl' => BlockCart::resolveContinueShoppingUrl(),
            'mino_cart' => CartContext::build(),
            'noticesHtml' => WcNotices::render(),
        ]));
        $this->enrich('checkout/form-checkout.php', static fn (array $args): array => array_merge($args, [
            'heading' => __('Afrekenen', 'minomarkt'),
            'showTrustBadges' => true,
            'continueShoppingUrl' => BlockCart::resolveContinueShoppingUrl(),
            'checkout' => CheckoutContext::build(),
        ]));
        $this->enrich('checkout/payment.php', static fn (array $args): array => array_merge($args, [
            'payment' => PaymentContext::build((string) ($args['order_button_text'] ?? '')),
        ]));
        $this->enrich('checkout/form-pay.php', static function (array $args): array {
            $order = $args['order'] ?? null;
            if (!$order instanceof \WC_Order) {
                return $args;
            }

            $rawGateways = $args['available_gateways'] ?? [];
            $gateways = [];
            foreach (is_array($rawGateways) ? $rawGateways : [] as $gatewayId => $gateway) {
                if ($gateway instanceof \WC_Payment_Gateway) {
                    $gateways[(string) $gatewayId] = $gateway;
                }
            }

            return array_merge($args, [
                'pay' => OrderPayContext::build(
                    $order,
                    $gateways,
                    (string) ($args['order_button_text'] ?? ''),
                ),
            ]);
        });
        $this->enrich('checkout/form-verify-email.php', static fn (array $args): array => array_merge($args, [
            'nonceField' => (string) wp_nonce_field('wc_verify_email', 'check_submission', true, false),
            'loginUrl' => (string) wc_get_page_permalink('myaccount'),
        ]));
        $this->enrich('myaccount/dashboard.php', static fn (array $args): array => array_merge($args, [
            'account' => DashboardContext::build(),
            'heading' => '',
            'intro' => '',
            'loginUrl' => (string) wc_get_page_permalink('myaccount'),
        ]));
        $this->enrich('myaccount/form-login.php', static fn (array $args): array => array_merge($args, AccountLoginContext::build()));
        $this->enrich('myaccount/form-edit-account.php', static function (array $args): array {
            $current = wp_get_current_user();
            $billing = Customer::current()?->billingAddress() ?? BillingAddress::empty();
            return array_merge($args, [
                'user' => [
                    'firstName' => (string) $current->first_name,
                    'lastName' => (string) $current->last_name,
                    'displayName' => (string) $current->display_name,
                    'email' => (string) $current->user_email,
                ],
                'address' => [
                    'company' => $billing->company,
                    'address_1' => $billing->address1,
                    'address_2' => $billing->address2,
                    'city' => $billing->city,
                    'postcode' => $billing->postcode,
                    'phone' => $billing->phone,
                ],
                'formAction' => '',
                'password' => AccountPasswordContext::build($current->ID),
                'nonceField' => (string) wp_nonce_field('save_account_details', 'save-account-details-nonce', true, false),
            ]);
        });

        foreach ([
            'emails/admin-new-order.php',
            'emails/admin-cancelled-order.php',
            'emails/admin-failed-order.php',
            'emails/customer-completed-order.php',
            'emails/customer-failed-order.php',
            'emails/customer-invoice.php',
            'emails/customer-note.php',
            'emails/customer-on-hold-order.php',
            'emails/customer-refunded-order.php',
            'emails/customer-cancelled-order.php',
            'emails/customer-processing-order.php',
        ] as $orderEmailTemplate) {
            $this->enrich($orderEmailTemplate, static fn (array $args): array => array_merge(
                $args,
                self::orderEmailContext($args['order'] ?? null, $args['sent_to_admin'] ?? false, $args['plain_text'] ?? false, $args['email'] ?? null),
            ));
        }

        $this->enrich('emails/customer-new-account.php', static fn (array $args): array => array_merge($args, EmailBrand::context(), [
            'myaccount_url' => (string) wc_get_page_permalink('myaccount'),
        ]));
        $this->enrich('emails/customer-reset-password.php', static fn (array $args): array => array_merge($args, EmailBrand::context(), [
            'reset_url' => add_query_arg(
                [
                    'key' => (string) ($args['reset_key'] ?? ''),
                    'id' => (int) ($args['user_id'] ?? 0),
                    'login' => rawurlencode((string) ($args['user_login'] ?? '')),
                ],
                wc_get_endpoint_url('lost-password', '', (string) wc_get_page_permalink('myaccount')),
            ),
        ]));
        $this->enrich('emails/customer-verify-email.php', static fn (array $args): array => array_merge($args, EmailBrand::context()));
        $this->enrich('emails/admin-payment-gateway-enabled.php', static fn (array $args): array => array_merge($args, EmailBrand::context()));
    }

    /**
     * @return array<string, mixed>
     */
    private static function orderEmailContext(mixed $order, mixed $sentToAdmin, mixed $plainText, mixed $email): array
    {
        if (!$order instanceof \WC_Order) {
            return EmailBrand::context();
        }

        $createdAt = $order->get_date_created();

        return array_merge(EmailBrand::context(), [
            'first_name' => $order->get_billing_first_name(),
            'order_number' => (string) $order->get_order_number(),
            'customer_name' => $order->get_formatted_billing_full_name(),
            'pay_url' => $order->get_checkout_payment_url(),
            'needs_payment' => $order->needs_payment(),
            'order_date' => $createdAt instanceof \WC_DateTime ? wc_format_datetime($createdAt) : '',
            'order_details' => self::captureHook('woocommerce_email_order_details', $order, $sentToAdmin, $plainText, $email),
            'order_meta' => self::captureHook('woocommerce_email_order_meta', $order, $sentToAdmin, $plainText, $email),
            'customer_details' => self::captureHook('woocommerce_email_customer_details', $order, $sentToAdmin, $plainText, $email),
        ]);
    }

    /**
     * @param non-empty-string $action
     */
    private static function captureHook(string $action, mixed ...$args): string
    {
        ob_start();
        do_action($action, ...$args);

        return (string) ob_get_clean();
    }

    public function map(string $wcTemplate, string $twigPartial): void
    {
        $this->templateMap[$wcTemplate] = $twigPartial;
    }

    /**
     * @param callable(array<string, mixed>):array<string, mixed> $enricher
     */
    public function enrich(string $wcTemplate, callable $enricher): void
    {
        $this->contextEnrichers[$wcTemplate] = $enricher;
    }

    /**
     * @param array<string, mixed> $args
     */
    public function maybeRouteToTimber(
        string $located,
        string $templateName,
        array $args,
        string $templatePath,
        string $defaultPath,
    ): string {
        if (!isset($this->templateMap[$templateName])) {
            return $located;
        }

        $shim = $this->shim();
        if ($shim === null) {
            return $located;
        }

        $twigPartial = $this->templateMap[$templateName];
        $context = $args + ['wc_template' => $templateName];
        if (isset($this->contextEnrichers[$templateName])) {
            $context = ($this->contextEnrichers[$templateName])($context);
        }
        $html = Timber::compile($twigPartial, $context);
        self::$rendered[] = (string) $html;

        return $shim;
    }

    public static function takeRendered(): string
    {
        return array_pop(self::$rendered) ?? '';
    }

    /**
     * @param array<string, mixed> $allowedTags
     * @return array<string, mixed>
     */
    public function allowNoticeIconMarkup(array $allowedTags): array
    {
        return array_replace_recursive($allowedTags, [
            'svg' => ['fill' => true],
            'path' => ['fill' => true, 'fill-rule' => true, 'clip-rule' => true],
        ]);
    }

    private function shim(): ?string
    {
        if (!$this->shimResolved) {
            $this->shim = $this->resolveShim();
            $this->shimResolved = true;
        }

        return $this->shim;
    }

    private function resolveShim(): ?string
    {
        $dir = trailingslashit(get_temp_dir()) . self::SHIM_DIRECTORY;
        $shim = $dir . '/' . self::SHIM_FILE;

        if (!$this->claimPrivateDirectory($dir)) {
            error_log(sprintf(self::LOG_FORMAT, $dir));
            return null;
        }

        $this->purgeRenderedPages($dir, $shim);

        if (!$this->isTrustedShim($shim) && !$this->writeShim($dir, $shim)) {
            error_log(sprintf(self::LOG_FORMAT, $shim));
            return null;
        }

        return $shim;
    }

    private function claimPrivateDirectory(string $dir): bool
    {
        if (is_link($dir)) {
            return false;
        }

        if (!is_dir($dir) && !mkdir($dir, self::DIRECTORY_MODE) && !is_dir($dir)) {
            return false;
        }

        if (!$this->ownedByProcess($dir)) {
            return false;
        }

        if ($this->mode($dir) !== self::DIRECTORY_MODE) {
            chmod($dir, self::DIRECTORY_MODE);
        }

        return $this->mode($dir) === self::DIRECTORY_MODE && is_writable($dir);
    }

    private function mode(string $path): int
    {
        return (int) fileperms($path) & 07777;
    }

    private function ownedByProcess(string $path): bool
    {
        $entry = lstat($path);
        $owner = function_exists('posix_geteuid') ? posix_geteuid() : getmyuid();

        return $entry !== false && $entry['uid'] === $owner;
    }

    private function purgeRenderedPages(string $dir, string $shim): void
    {
        foreach (glob($dir . '/*.php') ?: [] as $file) {
            if ($file !== $shim) {
                wp_delete_file($file);
            }
        }
    }

    private function isTrustedShim(string $shim): bool
    {
        return is_file($shim)
            && !is_link($shim)
            && $this->ownedByProcess($shim)
            && file_get_contents($shim) === self::SHIM_SOURCE;
    }

    private function writeShim(string $dir, string $shim): bool
    {
        $staging = tempnam($dir, 'shim');
        if ($staging === false) {
            return false;
        }

        if (file_put_contents($staging, self::SHIM_SOURCE) === strlen(self::SHIM_SOURCE) && rename($staging, $shim)) {
            return true;
        }

        wp_delete_file($staging);

        return false;
    }
}

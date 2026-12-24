<?php

declare(strict_types=1);

namespace Minomarkt\E2e;

enum RecordKind: string
{
    case Google = 'google';
    case Mail = 'mail';
    case Refused = 'refused';
    case Scheduled = 'scheduled';
}

final class MissingTestRun extends \RuntimeException
{
}

final readonly class TestRun
{
    public const string MARK = '_mino_e2e';

    private const string VARIABLE = 'E2E_RUN';

    private const string PATTERN = '/^[a-z0-9]{8}$/D';

    private function __construct(public string $id)
    {
    }

    public static function current(): self
    {
        $id = getenv(self::VARIABLE);
        if (!is_string($id) || preg_match(self::PATTERN, $id) !== 1) {
            throw new MissingTestRun('This server only runs for the end-to-end tests.');
        }

        return new self($id);
    }
}

final readonly class Visitor
{
    public const string COOKIE = 'mino_e2e_visitor';

    public const int MOST = 4096;

    private const string NETWORK = '198.18.%d.%d';

    public static function address(int $number): string
    {
        return sprintf(self::NETWORK, intdiv($number, 256), $number % 256);
    }

    public static function takePlace(): void
    {
        $number = $_COOKIE[self::COOKIE] ?? null;
        if (is_string($number) && ctype_digit($number) && (int) $number < self::MOST) {
            $_SERVER['REMOTE_ADDR'] = self::address((int) $number);
        }
    }
}

final readonly class Records
{
    private const string FILE = '/records/server.jsonl';

    /** @param array<string, mixed> $details */
    public static function add(RecordKind $kind, array $details): void
    {
        $line = json_encode(['kind' => $kind->value, ...$details], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
        file_put_contents(self::FILE, $line . "\n", FILE_APPEND | LOCK_EX);
    }
}

final readonly class OutsideWorld
{
    private const string PAYMENTS = 'api.mollie.com';

    private const string TEST_KEY = 'Bearer test_';

    private const string GOOGLE = '/(?:^|\.)(?:google|googleapis|google-analytics|googletagmanager|doubleclick)\.[a-z]+$/D';

    /**
     * @param array<string, mixed> $request
     * @return false|array<string, mixed>|\WP_Error
     */
    public static function answer(mixed $answer, array $request, string $url): false|array|\WP_Error
    {
        $host = (string) parse_url($url, PHP_URL_HOST);
        if ($host === self::PAYMENTS && self::hasTestKey($request)) {
            return false;
        }

        if (preg_match(self::GOOGLE, $host) === 1) {
            $body = $request['body'] ?? null;
            Records::add(RecordKind::Google, ['host' => $host, 'path' => parse_url($url, PHP_URL_PATH), 'body' => is_string($body) ? json_decode($body, true) : null]);

            return ['headers' => [], 'body' => '', 'response' => ['code' => 204, 'message' => 'No Content'], 'cookies' => [], 'filename' => null];
        }

        Records::add(RecordKind::Refused, ['host' => $host]);

        return new \WP_Error('mino_e2e_refused', 'The end-to-end tests keep every request on this computer.');
    }

    /** @param array<string, mixed> $request */
    private static function hasTestKey(array $request): bool
    {
        $headers = is_array($request['headers'] ?? null) ? array_change_key_case($request['headers']) : [];
        $key = $headers['authorization'] ?? null;

        return is_string($key) && str_starts_with($key, self::TEST_KEY);
    }

    public static function keepMail(): bool
    {
        Records::add(RecordKind::Mail, []);

        return true;
    }

    public static function keepAction(mixed $answer, mixed ...$details): int
    {
        Records::add(RecordKind::Scheduled, ['hook' => array_find($details, static fn (mixed $detail): bool => is_string($detail))]);

        return 0;
    }

    public static function keepEvent(mixed $answer, object $event): bool
    {
        Records::add(RecordKind::Scheduled, ['hook' => $event->hook ?? null]);

        return true;
    }

    /**
     * @param array<string, mixed> $payment
     * @return array<string, mixed>
     */
    public static function withoutWebhook(array $payment): array
    {
        unset($payment['webhookUrl']);
        if (is_array($payment['payment'] ?? null)) {
            unset($payment['payment']['webhookUrl']);
        }

        return $payment;
    }
}

final readonly class Tags
{
    private const string PLUGIN = 'duracelltomi-google-tag-manager/duracelltomi-google-tag-manager-for-wordpress.php';

    /**
     * @param list<string> $plugins
     * @return list<string>
     */
    public static function asOnLive(array $plugins): array
    {
        return array_values(array_unique([...$plugins, self::PLUGIN]));
    }
}

final readonly class Marks
{
    private const string SESSION_KEY = 'mino_e2e';

    public static function order(\WC_Order $order): void
    {
        if ($order->get_id() === 0) {
            $order->update_meta_data(TestRun::MARK, TestRun::current()->id);
        }
    }

    public static function session(): void
    {
        $session = function_exists('WC') ? WC()->session : null;
        if ($session instanceof \WC_Session_Handler && $session->has_session()) {
            $session->set(self::SESSION_KEY, TestRun::current()->id);
        }
    }

    public static function sessionPattern(): string
    {
        return sprintf('s:%d:"%s";', strlen(self::SESSION_KEY), self::SESSION_KEY);
    }
}

final readonly class Guard
{
    private const int LAST = 1_000_000;

    private const int BEFORE_SESSION_IS_SAVED = 5;

    private const array CONSTANTS = [
        'MINO_GA4_MEASUREMENT_ID' => 'G-E2ETEST000',
        'MINO_GA4_API_SECRET' => 'e2e',
        'WP_SENTRY_PHP_DSN' => '',
        'WP_SENTRY_BROWSER_DSN' => '',
    ];

    private const array SCHEDULERS = [
        'pre_as_enqueue_async_action',
        'pre_as_schedule_cron_action',
        'pre_as_schedule_recurring_action',
        'pre_as_schedule_single_action',
    ];

    private const array GATEWAYS = ['creditcard', 'ideal'];

    public static function stand(): void
    {
        TestRun::current();
        foreach (self::CONSTANTS as $name => $value) {
            define($name, $value);
        }
        Visitor::takePlace();

        self::on('pre_http_request', OutsideWorld::answer(...), 3);
        self::on('pre_wp_mail', OutsideWorld::keepMail(...), 0);
        self::on('pre_schedule_event', OutsideWorld::keepEvent(...), 2);
        foreach (self::SCHEDULERS as $scheduler) {
            self::on($scheduler, OutsideWorld::keepAction(...), 6);
        }
        self::on('option_active_plugins', Tags::asOnLive(...), 1);
        self::on('action_scheduler_allow_async_request_runner', static fn (): bool => false, 0);
        self::on('pre_option_mollie-payments-for-woocommerce_test_mode_enabled', static fn (): string => 'yes', 0);
        self::on('pre_option_mollie-payments-for-woocommerce_live_api_key', static fn (): string => '', 0);
        foreach (self::GATEWAYS as $gateway) {
            self::on('woocommerce_mollie_wc_gateway_' . $gateway . '_args', OutsideWorld::withoutWebhook(...), 1);
        }
        self::on('woocommerce_before_order_object_save', Marks::order(...), 1);
        self::on('shutdown', Marks::session(...), 0, self::BEFORE_SESSION_IS_SAVED);
    }

    private static function on(string $hook, \Closure $callback, int $arguments, int $priority = self::LAST): void
    {
        $GLOBALS['wp_filter'][$hook][$priority][] = ['function' => $callback, 'accepted_args' => $arguments];
    }
}

Guard::stand();

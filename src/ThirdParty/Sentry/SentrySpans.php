<?php

declare(strict_types=1);

namespace App\ThirdParty\Sentry;

use App\Core\Bootable;
use App\Profiling\AddressLabel;
use App\Profiling\RequestKind;
use App\Profiling\RestRoute;
use Sentry\Event;
use Sentry\SentrySdk;
use Sentry\Tracing\DynamicSamplingContext;
use Sentry\Tracing\Span;

final class SentrySpans implements Bootable
{
    private const string OUTSIDE_CALL = 'http.client';

    private const string SAMPLING = 'dynamic_sampling_context';

    private const int BEFORE_THE_PLUGIN = 9;

    private readonly RestRoute $route;

    private int $twigDepth = 0;

    private ?Span $twig = null;

    private ?Span $totals = null;

    private int $queries = 0;

    private float $databaseSeconds = 0.0;

    public function __construct()
    {
        $this->route = new RestRoute();
    }

    public function boot(): void
    {
        if (!SentryTrace::isRecording()) {
            return;
        }

        $this->route->watch();
        add_filter('wp_sentry_options', [$this, 'applyOptions']);
        add_action('timber/calling_php_file', [$this, 'openTwig'], PHP_INT_MIN, 0);
        add_action('timber/compile/done', [$this, 'closeTwig'], PHP_INT_MAX, 0);
        add_action('woocommerce_before_calculate_totals', [$this, 'openTotals'], PHP_INT_MIN, 0);
        add_action('woocommerce_after_calculate_totals', [$this, 'closeTotals'], PHP_INT_MAX, 0);
        add_filter('log_query_custom_data', [$this, 'countQuery'], PHP_INT_MAX, 3);
        add_action('shutdown', [$this, 'reportDatabase'], self::BEFORE_THE_PLUGIN, 0);
        if (!defined('SAVEQUERIES')) {
            define('SAVEQUERIES', true);
        }
    }

    public function applyOptions(object $options): object
    {
        if (method_exists($options, 'setBeforeSendTransactionCallback')) {
            $options->setBeforeSendTransactionCallback($this->withoutPersonalData(...));
        }

        return $options;
    }

    public function openTwig(): void
    {
        if ($this->twigDepth++ === 0) {
            $this->twig = SentryTrace::open(SentryOperation::Twig);
        }
    }

    public function closeTwig(): void
    {
        if (--$this->twigDepth === 0) {
            $this->twig?->finish();
            $this->twig = null;
        }
    }

    public function openTotals(): void
    {
        $this->totals ??= SentryTrace::open(SentryOperation::CartTotals);
    }

    public function closeTotals(): void
    {
        $this->totals?->finish();
        $this->totals = null;
    }

    /**
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public function countQuery(array $data, string $query, float $seconds): array
    {
        $this->queries++;
        $this->databaseSeconds += $seconds;

        return $data;
    }

    public function reportDatabase(): void
    {
        SentrySdk::getCurrentHub()->getTransaction()?->setData([
            'db.queries' => $this->queries,
            'db.total_ms' => round($this->databaseSeconds * 1000, 1),
        ]);
    }

    private function withoutPersonalData(Event $event): Event
    {
        $address = (new AddressLabel($this->route))->of(RequestKind::detect());
        $event->setTransaction($address);
        $sampling = $event->getSdkMetadata(self::SAMPLING);
        if ($sampling instanceof DynamicSamplingContext) {
            $sampling->set('transaction', $address, true);
        }
        $event->setRequest([]);
        $event->setUser(null);
        $event->setBreadcrumb([]);

        $trace = $event->getContexts()['trace'] ?? [];
        if (isset($trace['data']) && is_array($trace['data'])) {
            $trace['data'] = ['url' => $address, ...array_diff_key($trace['data'], ['url' => true])];
            $event->setContext('trace', $trace);
        }

        foreach ($event->getSpans() as $span) {
            if ($span->getOp() === self::OUTSIDE_CALL) {
                $url = $span->getData('url');
                $host = is_string($url) ? (string) wp_parse_url($url, PHP_URL_HOST) : '';
                $span->setDescription($host);
                $span->setData(['url' => $host, 'http.query' => '', 'http.fragment' => '']);
            }
        }

        return $event;
    }
}

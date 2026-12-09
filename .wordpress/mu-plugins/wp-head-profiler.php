<?php

if (! defined('ABSPATH')) {
    exit;
}

const WP_HEAD_PROFILER_TOKEN = 'exp';

if (($_GET['wp_head_profile'] ?? '') !== WP_HEAD_PROFILER_TOKEN) {
    return;
}

const WP_HEAD_PROFILER_WRAPPED_HOOKS = ['wp_head', 'wp_footer', 'shutdown'];
const WP_HEAD_PROFILER_PHASE_HOOKS = ['muplugins_loaded', 'plugins_loaded', 'init', 'wp_loaded', 'template_redirect'];

$GLOBALS['wp_head_profiler_results'] = [];
$GLOBALS['wp_head_profiler_phases'] = [];
$GLOBALS['wp_head_profiler_http_log'] = [];
$GLOBALS['wp_head_profiler_http_pending'] = [];
$GLOBALS['wp_head_profiler_current_phase'] = null;

function wp_head_profiler_label_for($original, $id)
{
    if (is_array($original)) {
        return (is_object($original[0]) ? get_class($original[0]) : $original[0]) . '::' . $original[1];
    }

    if (is_string($original)) {
        return $original;
    }

    if ($original instanceof Closure) {
        try {
            $ref = new ReflectionFunction($original);
            $file = $ref->getFileName();

            if ($file) {
                return basename(dirname($file)) . '/' . basename($file) . ':' . $ref->getStartLine();
            }
        } catch (Throwable $e) {
        }
    }

    return is_string($id) ? $id : 'closure';
}

function wp_head_profiler_query_time_between($before, $after)
{
    global $wpdb;

    if (! defined('SAVEQUERIES') || ! SAVEQUERIES || empty($wpdb->queries)) {
        return null;
    }

    $sum = 0.0;
    for ($i = $before; $i < $after; $i++) {
        $sum += $wpdb->queries[$i][1] ?? 0;
    }

    return $sum;
}

function wp_head_profiler_wrap_hook_callbacks($hook_name)
{
    global $wp_filter;

    if (! isset($wp_filter[$hook_name])) {
        return;
    }

    $hook = $wp_filter[$hook_name];

    foreach ($hook->callbacks as $priority => $callbacks) {
        foreach ($callbacks as $id => $cb) {
            $original = $cb['function'];

            if (is_string($original) && str_starts_with($original, 'wp_head_profiler_')) {
                continue;
            }

            $label = wp_head_profiler_label_for($original, $id);

            $hook->callbacks[$priority][$id]['function'] = function (...$args) use ($original, $priority, $hook_name, $label) {
                global $wpdb;

                $previous_phase = $GLOBALS['wp_head_profiler_current_phase'];
                $GLOBALS['wp_head_profiler_current_phase'] = "$hook_name: $label";

                $db_before = $wpdb->num_queries;
                $mem_before = memory_get_usage();
                $start = microtime(true);

                $result = call_user_func_array($original, $args);

                $elapsed = microtime(true) - $start;
                $db_after = $wpdb->num_queries;

                $GLOBALS['wp_head_profiler_results'][] = [
                    'hook' => $hook_name,
                    'priority' => $priority,
                    'callback' => $label,
                    'elapsed' => $elapsed,
                    'db_queries' => $db_after - $db_before,
                    'db_time' => wp_head_profiler_query_time_between($db_before, $db_after),
                    'memory' => memory_get_usage() - $mem_before,
                ];

                $GLOBALS['wp_head_profiler_current_phase'] = $previous_phase;

                return $result;
            };
        }
    }
}

function wp_head_profiler_mark_phase($label)
{
    global $wpdb;

    $GLOBALS['wp_head_profiler_phases'][] = [
        'label' => $label,
        'time' => microtime(true) - $_SERVER['REQUEST_TIME_FLOAT'],
        'queries' => $wpdb->num_queries ?? 0,
    ];
}

function wp_head_profiler_install_wp_head_wraps()
{
    wp_head_profiler_mark_phase('wp_head: start');
    wp_head_profiler_wrap_hook_callbacks('wp_head');
}

function wp_head_profiler_install_wp_footer_wraps()
{
    wp_head_profiler_mark_phase('wp_head: end / main render: start');
    wp_head_profiler_wrap_hook_callbacks('wp_footer');
}

function wp_head_profiler_install_shutdown_wraps()
{
    wp_head_profiler_mark_phase('wp_footer: end');
    wp_head_profiler_wrap_hook_callbacks('shutdown');
}

foreach (WP_HEAD_PROFILER_PHASE_HOOKS as $hook_name) {
    add_action($hook_name, function () use ($hook_name) {
        wp_head_profiler_mark_phase($hook_name);
    }, PHP_INT_MAX);
}

add_action('wp_head', 'wp_head_profiler_install_wp_head_wraps', PHP_INT_MIN);
add_action('wp_footer', 'wp_head_profiler_install_wp_footer_wraps', PHP_INT_MIN);
add_action('shutdown', 'wp_head_profiler_install_shutdown_wraps', PHP_INT_MIN);

add_filter('pre_http_request', function ($preempt, $args, $url) {
    if ($preempt !== false) {
        $GLOBALS['wp_head_profiler_http_log'][] = [
            'url' => $url,
            'host' => parse_url($url, PHP_URL_HOST) ?: $url,
            'elapsed' => 0.0,
            'phase' => $GLOBALS['wp_head_profiler_current_phase'] ?? '(main render / untracked)',
            'blocked' => true,
        ];

        return $preempt;
    }

    $GLOBALS['wp_head_profiler_http_pending'][$url][] = microtime(true);

    return $preempt;
}, PHP_INT_MAX, 3);

add_action('http_api_debug', function ($response, $context, $class, $args, $url) {
    if (empty($GLOBALS['wp_head_profiler_http_pending'][$url])) {
        return;
    }

    $start = array_shift($GLOBALS['wp_head_profiler_http_pending'][$url]);

    $GLOBALS['wp_head_profiler_http_log'][] = [
        'url' => $url,
        'host' => parse_url($url, PHP_URL_HOST) ?: $url,
        'elapsed' => microtime(true) - $start,
        'phase' => $GLOBALS['wp_head_profiler_current_phase'] ?? '(main render / untracked)',
        'blocked' => false,
    ];
}, PHP_INT_MAX, 5);

function wp_head_profiler_color_for_elapsed($seconds)
{
    if ($seconds >= 0.05) {
        return '#f55';
    }

    if ($seconds >= 0.01) {
        return '#ff5';
    }

    return '#0f0';
}

function wp_head_profiler_render_overlay()
{
    global $wpdb;

    wp_head_profiler_mark_phase('shutdown');

    $results = $GLOBALS['wp_head_profiler_results'];
    usort($results, static fn($a, $b) => $b['elapsed'] <=> $a['elapsed']);

    $http_log = $GLOBALS['wp_head_profiler_http_log'];
    usort($http_log, static fn($a, $b) => $b['elapsed'] <=> $a['elapsed']);

    $total_time = microtime(true) - $_SERVER['REQUEST_TIME_FLOAT'];
    $total_db_time = wp_head_profiler_query_time_between(0, $wpdb->num_queries);
    $http_real = array_filter($http_log, static fn($row) => ! $row['blocked']);
    $http_blocked = array_filter($http_log, static fn($row) => $row['blocked']);
    $http_total_time = array_sum(array_column($http_real, 'elapsed'));

    echo '<pre style="position:fixed;inset:0;z-index:2147483647;overflow:auto;margin:0;padding:16px;background:#111;color:#0f0;font:12px/1.5 monospace;white-space:pre;">';

    echo "wp-head-profiler\n";
    echo "================\n";
    printf("Total request time : %.4fs\n", $total_time);
    printf(
        "Database           : %d queries%s\n",
        $wpdb->num_queries,
        $total_db_time !== null ? sprintf(' / %.4fs', $total_db_time) : ' (query timing unavailable this request)'
    );
    printf(
        "External HTTP calls: %d completed / %.4fs, %d blocked by theme filter\n",
        count($http_real),
        $http_total_time,
        count($http_blocked)
    );
    printf("Peak memory         : %s\n", size_format(memory_get_peak_usage()));

    echo "\nPhase timeline (time since request start)\n";
    echo "==========================================\n";
    foreach ($GLOBALS['wp_head_profiler_phases'] as $phase) {
        printf(
            "%8.4fs  queries=%-5d %s\n",
            $phase['time'],
            $phase['queries'],
            htmlspecialchars($phase['label'])
        );
    }

    echo "\nHook callback timings (slowest first)\n";
    echo "======================================\n";
    foreach ($results as $row) {
        printf(
            "<span style=\"color:%s\">%8.4fs</span>  hook=%-10s priority=%-6s db=%-3s%s mem=%-10s %s\n",
            wp_head_profiler_color_for_elapsed($row['elapsed']),
            $row['elapsed'],
            $row['hook'],
            $row['priority'],
            $row['db_queries'],
            $row['db_time'] !== null ? sprintf('(%.4fs)', $row['db_time']) : '',
            size_format($row['memory']),
            htmlspecialchars($row['callback'])
        );
    }

    echo "\nExternal HTTP requests (slowest first)\n";
    echo "=======================================\n";
    foreach ($http_log as $row) {
        if ($row['blocked']) {
            printf(
                "   BLOCKED  %s  %s\n",
                htmlspecialchars($row['host']),
                htmlspecialchars($row['phase'])
            );
            continue;
        }

        printf(
            "<span style=\"color:%s\">%8.4fs</span>  %s  %s\n",
            wp_head_profiler_color_for_elapsed($row['elapsed']),
            htmlspecialchars($row['host']),
            htmlspecialchars($row['phase'])
        );
    }

    echo '</pre>';
}

add_action('shutdown', 'wp_head_profiler_render_overlay', PHP_INT_MAX);

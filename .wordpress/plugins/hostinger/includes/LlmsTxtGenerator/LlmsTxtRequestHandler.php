<?php

namespace Hostinger\LlmsTxtGenerator;

use Hostinger\Admin\PluginSettings;
use WP;

defined( 'ABSPATH' ) || exit;

class LlmsTxtRequestHandler {

    public const CACHE_MAX_AGE = 10 * MINUTE_IN_SECONDS;

    protected PluginSettings $plugin_settings;
    protected LlmsTxtFileHelper $file_helper;

    public function __construct( PluginSettings $plugin_settings, LlmsTxtFileHelper $llmstxt_file_helper ) {
        $this->plugin_settings = $plugin_settings;
        $this->file_helper     = $llmstxt_file_helper;
    }

    public function serve( WP $wp ): void {
        if ( ! $this->is_llms_txt_request( $wp ) ) {
            return;
        }

        if ( ! $this->can_serve() ) {
            return;
        }

        $content = $this->file_helper->get_content();

        do_action( 'litespeed_control_set_nocache', 'Hostinger Tools serves llms.txt dynamically' );

        $this->send_headers();

        echo $content; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- plain text file served as text/plain.

        $this->end_request();
    }

    public function get_headers(): array {
        return array(
            'Content-Type'           => 'text/plain; charset=UTF-8',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control'          => 'public, max-age=' . self::CACHE_MAX_AGE,
        );
    }

    protected function is_llms_txt_request( WP $wp ): bool {
        return $wp->request === LlmsTxtFileHelper::HOSTINGER_LLMSTXT_FILENAME;
    }

    protected function can_serve(): bool {
        $settings = $this->plugin_settings->get_plugin_settings();

        if ( ! $settings->get_enable_llms_txt() || $settings->get_maintenance_mode() ) {
            return false;
        }

        return $this->file_helper->llmstxt_file_exists();
    }

    protected function send_headers(): void {
        if ( headers_sent() ) {
            return;
        }

        status_header( 200 );

        foreach ( $this->get_headers() as $name => $value ) {
            header( $name . ': ' . $value );
        }
    }

    protected function end_request(): void {
        exit;
    }
}

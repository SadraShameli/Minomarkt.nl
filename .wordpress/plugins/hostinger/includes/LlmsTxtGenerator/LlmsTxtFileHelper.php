<?php

namespace Hostinger\LlmsTxtGenerator;

defined( 'ABSPATH' ) || exit;

/**
 * The generated llms.txt is stored in the uploads directory and served by LlmsTxtRequestHandler,
 * so it is sent with a UTF-8 charset and each multisite site has its own file.
 *
 * A physical llms.txt in the site root is served by the web server before WordPress loads,
 * so one made by someone else is kept and takes precedence, and one left by an older
 * plugin version is removed so the stored file can be served instead.
 */
class LlmsTxtFileHelper {

    public const HOSTINGER_LLMSTXT_FILENAME  = 'llms.txt';
    public const HOSTINGER_LLMSTXT_DIRECTORY = 'hostinger';

    public function is_user_generated_file(): bool {
        if ( ! $this->root_file_exists() ) {
            return false;
        }

        return ! $this->has_signature( $this->get_root_file_path() );
    }

    public function get_content(): string {
        if ( ! $this->llmstxt_file_exists() ) {
            return '';
        }

        global $wp_filesystem;
        $this->init_wp_filesystem();
        $content = $wp_filesystem->get_contents( $this->get_llmstxt_file_path() );

        return is_string( $content ) ? $content : '';
    }

    public function create( string $content ): void {
        global $wp_filesystem;
        $this->init_wp_filesystem();
        wp_mkdir_p( dirname( $this->get_llmstxt_file_path() ) );
        $wp_filesystem->put_contents( $this->get_llmstxt_file_path(), $content );
    }

    public function delete(): void {
        $this->delete_generated_root_file();

        if ( ! $this->llmstxt_file_exists() ) {
            return;
        }

        global $wp_filesystem;
        $this->init_wp_filesystem();
        $wp_filesystem->delete( $this->get_llmstxt_file_path() );
    }

    public function delete_root_file(): void {
        if ( ! $this->root_file_exists() ) {
            return;
        }

        global $wp_filesystem;
        $this->init_wp_filesystem();
        $wp_filesystem->delete( $this->get_root_file_path() );
    }

    public function delete_generated_root_file(): void {
        if ( $this->is_user_generated_file() ) {
            return;
        }

        $this->delete_root_file();
    }

    public function get_llmstxt_file_path(): string {
        $upload_dir = wp_upload_dir( null, false );

        return trailingslashit( $upload_dir['basedir'] ) . self::HOSTINGER_LLMSTXT_DIRECTORY . '/' . self::HOSTINGER_LLMSTXT_FILENAME;
    }

    public function get_root_file_path(): string {
        return ABSPATH . self::HOSTINGER_LLMSTXT_FILENAME;
    }

    public function get_llmstxt_file_url(): string {
        return home_url( self::HOSTINGER_LLMSTXT_FILENAME );
    }

    public function llmstxt_file_exists(): bool {
        return file_exists( $this->get_llmstxt_file_path() );
    }

    public function root_file_exists(): bool {
        return file_exists( $this->get_root_file_path() );
    }

    protected function has_signature( string $file_path ): bool {
        global $wp_filesystem;
        $this->init_wp_filesystem();
        $content = $wp_filesystem->get_contents( $file_path );

        return is_string( $content ) && str_contains( $content, LlmsTxtGenerator::HOSTINGER_LLMSTXT_SIGNATURE );
    }

    protected function init_wp_filesystem(): void {
        require_once ABSPATH . '/wp-admin/includes/file.php';
        WP_Filesystem();
    }
}

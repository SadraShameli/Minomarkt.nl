<?php

namespace Hostinger;

defined( 'ABSPATH' ) || exit;

class HostingPlatform {

    public const OPTION_NAME = 'hostinger_platform_detected';

    private string $sapi;

    public function __construct( string $sapi = PHP_SAPI ) {
        $this->sapi = $sapi;
    }

    public function is_hostinger(): bool {
        if ( $this->request_has_marker() ) {
            return true;
        }

        if ( ! $this->is_cli() ) {
            return false;
        }

        return $this->remembered() === '1';
    }

    public function remember(): void {
        if ( $this->is_cli() ) {
            return;
        }

        $detected = $this->request_has_marker() ? '1' : '0';

        if ( $this->remembered() === $detected ) {
            return;
        }

        update_option( self::OPTION_NAME, $detected, true );
    }

    private function remembered(): string {
        return (string) get_option( self::OPTION_NAME, '0' );
    }

    private function request_has_marker(): bool {
        return ! empty( $_SERVER['H_PLATFORM'] );
    }

    private function is_cli(): bool {
        return $this->sapi === 'cli';
    }
}

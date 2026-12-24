<?php

namespace Hostinger\Admin;

use Hostinger\HostingPlatform;
use Hostinger\WpHelper\Config;
use Hostinger\WpHelper\Requests\Client;
use Hostinger\WpHelper\Utils;
use WP_Error;

defined( 'ABSPATH' ) || exit;

class Proxy {

    public const HOSTINGER_FREE_SUBDOMAIN_URL     = 'hostingersite.com';
    public const HOSTINGER_DEV_FREE_SUBDOMAIN_URL = 'hostingersite.dev';


    private Client $client;
    private Utils $utils;
    private HostingPlatform $hosting_platform;
    private string $rest_base;

    public function __construct( Client $client, Utils $utils, HostingPlatform $hosting_platform ) {
        $this->client           = $client;
        $this->utils            = $utils;
        $this->hosting_platform = $hosting_platform;
        $this->rest_base        = '/api/v1/events/trigger';
    }

    public function trigger_event( string $event, array $params = array() ): array|WP_Error {
        $host = $this->host();

        if ( $host === '' || $this->is_free_subdomain( $host ) || ! $this->hosting_platform->is_hostinger() ) {
            return new WP_Error( 'domain-not_allowed', 'This domain is not eligible for triggering Hostinger events' );
        }

        $args = array(
            'domain' => $this->remove_www( $host ),
            'event'  => array(
                'name'   => $event,
                'params' => $params,
            ),
        );

        return $this->client->post( $this->rest_base, $args, array( Config::DOMAIN_HEADER => $host ) );
    }

    private function host(): string {
        $host = $this->utils->getHostInfo();

        if ( $host !== '' ) {
            return $host;
        }

        return (string) wp_parse_url( 'https://' . $this->utils->getSiteUrlFromDb(), PHP_URL_HOST );
    }

    private function is_free_subdomain( string $host ): bool {
        return str_contains( $host, self::HOSTINGER_FREE_SUBDOMAIN_URL ) ||
                str_contains( $host, self::HOSTINGER_DEV_FREE_SUBDOMAIN_URL );
    }

    private function remove_www( string $url ): string {
        if ( str_starts_with( $url, 'www.' ) ) {
            return substr( $url, 4 );
        }

        return $url;
    }
}

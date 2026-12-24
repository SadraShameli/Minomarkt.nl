<?php

namespace Hostinger;

use Hostinger\WpHelper\Config;
use TypeError;

defined( 'ABSPATH' ) || exit;

class ProxyHost {
    private const PRODUCTION_HOST = 'wh-wordpress-proxy-api.hostinger.io';
    private const STAGING_HOST    = 'wh-wordpress-proxy-api.hostinger.dev';
    private const CONFIG_KEY      = 'base_proxy_rest_uri';

    /**
     * The order token is sent to this host, so the config only selects between the two known hosts.
     */
    public static function from_site_config(): string {
        try {
            $proxy_url = ( new Config() )->getConfigValue( self::CONFIG_KEY, '' );
        } catch ( TypeError $e ) {
            return self::PRODUCTION_HOST;
        }

        return $proxy_url === 'https://' . self::STAGING_HOST ? self::STAGING_HOST : self::PRODUCTION_HOST;
    }
}

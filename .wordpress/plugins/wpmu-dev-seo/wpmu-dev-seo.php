<?php
/**
 * Plugin Name: SmartCrawl Pro
 * Plugin URI: https://wpmudev.com/project/smartcrawl-wordpress-seo/
 * Description: Every SEO option that a site requires, in one easy bundle.
 * Version: 3.17.2
 * Network: true
 * Requires at least: 6.4
 * Tested up to: 7.1
 * Requires PHP: 7.4
 * Text Domain: wds
 * Author: WPMU DEV
 * Author URI: https://wpmudev.com
 * WDP ID: 167
 *
 * Copyright 2010-2011 Incsub (http://incsub.com/)
 * Author - Ulrich Sossou (Incsub)
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 * You should have received a copy of the GNU General Public License
 * along with this program; if not, write to the Free Software
 * Foundation, Inc., 59 Temple Place, Suite 330, Boston, MA 02111-1307 USA
 *
 * @package SmartCrawl
 */

namespace SmartCrawl;

use SmartCrawl\Admin\Settings;
use SmartCrawl\Modules\Advanced\Redirects\Controller;

register_activation_hook(
	__FILE__,
	static function ( $network_wide = false ) {
		if ( ! function_exists( '\is_plugin_active' ) ) {
			include_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		$counterpart = ( static function () {
			return defined( '\SmartCrawl\SmartCrawl::FREE_PLUGIN_FILE' )
				? SmartCrawl::FREE_PLUGIN_FILE
				: 'smartcrawl-seo/wpmu-dev-seo.php';
			} )();

		if (
			\is_plugin_active( $counterpart )
			|| ( is_multisite() && \is_plugin_active_for_network( $counterpart ) )
		) {
			$deactivate_network_wide = $network_wide
				|| ( is_multisite() && \is_plugin_active_for_network( $counterpart ) );

			\deactivate_plugins( $counterpart, true, $deactivate_network_wide );
		}

		// Full setup only when this edition defined the class.
		if ( ! empty( $GLOBALS['smartcrawl_edition_bootstrapped'] ) ) {
			SmartCrawl::activate();
		}
	}
);

if ( ! class_exists( '\SmartCrawl\SmartCrawl' ) ) {
	$GLOBALS['smartcrawl_edition_bootstrapped'] = true;
	/**
	 * Class SmartCrawl
	 */
	class SmartCrawl {

		const LAST_VERSION_OPTION_ID = 'wds_last_version';

		const VERSION_OPTION_ID = 'wds_version';

		const FREE_PLUGIN_FILE = 'smartcrawl-seo/wpmu-dev-seo.php';

		const PRO_PLUGIN_FILE = 'wpmu-dev-seo/wpmu-dev-seo.php';

		/**
		 * Construct the Plugin object
		 */
		public function __construct() {
		}

		/**
		 * Init Plugin
		 */
		public function plugin_init() {
			require_once plugin_dir_path( __FILE__ ) . 'constants.php';

			// Init plugin.
			new Init();

			add_action( 'init', array( $this, 'set_version_options' ) );
		}

		/**
		 * Activate the plugin
		 *
		 * @return void
		 */
		public static function activate() {
			require_once plugin_dir_path( __FILE__ ) . 'constants.php';
			require_once SMARTCRAWL_PLUGIN_DIR . 'core/core.php';

			Settings\Dashboard::get()->defaults();
			Settings\Health::get()->defaults();
			Settings\Onpage::get()->defaults();
			Settings\Schema::get()->defaults();
			Settings\Social::get()->defaults();
			Settings\Sitemap::get()->defaults();
			Settings\Settings::get()->defaults();

			self::save_installation_timestamp();
		}

		/**
		 * Save timestamp on Install.
		 *
		 * @return void
		 */
		private static function save_installation_timestamp() {
			$option_name  = 'wds-pro-install-date';
			$install_date = get_site_option( $option_name );
			if ( empty( $install_date ) ) {
				update_site_option( $option_name, current_time( 'timestamp' ) ); // phpcs:ignore
			}
		}

		/**
		 * Set plugin version details.
		 *
		 * @return void
		 */
		public function set_version_options() {
			$version = get_option( self::VERSION_OPTION_ID, false );
			if ( ! $version || version_compare( $version, SMARTCRAWL_VERSION, '!=' ) ) {
				Controller::get()->maybe_create_table();
				update_option( self::LAST_VERSION_OPTION_ID, $version );
				update_option( self::VERSION_OPTION_ID, SMARTCRAWL_VERSION );

				do_action( 'wds_plugin_update', SMARTCRAWL_VERSION, $version );
			}
		}

		/**
		 * Deactivate the plugin
		 *
		 * @return void
		 */
		public static function deactivate() {
			Sitemaps\Troubleshooting::get()->stop();
			Modules\Advanced\Seomoz\Cron::get()->stop();
			Integration\Maxmind\Controller::get()->stop();
			Integration\Maxmind\Cron::get()->stop();
		}

		/**
		 * Get the last version number.
		 *
		 * @return false|mixed|void
		 */
		public static function get_last_version() {
			return get_option( self::LAST_VERSION_OPTION_ID, false );
		}

		/**
		 * Gets the version number string
		 *
		 * @return string Version number info
		 */
		public static function get_version() {
			static $version;
			if ( empty( $version ) ) {
				$version = defined( 'SMARTCRAWL_VERSION' ) && SMARTCRAWL_VERSION ? SMARTCRAWL_VERSION : null;
			}

			return $version;
		}
	}

	require_once __DIR__ . '/vendor/autoload.php';
	require_once __DIR__ . '/deprecated-aliases.php';

	if ( ! defined( '\SMARTCRAWL_PLUGIN_BASENAME' ) ) {
		define( 'SMARTCRAWL_PLUGIN_BASENAME', plugin_basename( __FILE__ ) );
	}
	register_deactivation_hook( __FILE__, array( '\SmartCrawl\SmartCrawl', 'deactivate' ) );

	// Init plugin on WP init.
	add_action( 'init', array( new SmartCrawl(), 'plugin_init' ), 1 );
}

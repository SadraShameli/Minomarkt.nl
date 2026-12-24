<?php
/**
 * Loads the WPMU DEV Black Friday campaign sub module for the free version.
 *
 * @package SmartCrawl
 */

namespace SmartCrawl\Controllers;

use SmartCrawl\Services\Service;
use SmartCrawl\Singleton;

/**
 * Black_Friday Controller.
 *
 * @since 3.17.2
 */
class Black_Friday extends Controller {

	use Singleton;

	/**
	 * Initializes the controller.
	 *
	 * @since 3.17.2
	 *
	 * @return void
	 */
	protected function init() {
		// Must run on a hook that also fires during admin-ajax requests (banner dismissals).
		add_action( 'init', array( $this, 'load_campaign' ) );
	}

	/**
	 * Load the Black Friday campaign module.
	 *
	 * Dates, locations, dismissals, multisite, user roles and plugin priority
	 * are all handled by the sub module itself.
	 *
	 * @since 3.17.2
	 *
	 * @return void
	 */
	public function load_campaign() {
		// Free version only. The sub module is also excluded from the Pro build in gulpfile.js.
		if ( \smartcrawl_is_build_type_full() ) {
			return;
		}

		// Do not show when the site is connected to a WPMU DEV account.
		if ( Service::get( Service::SERVICE_SITE )->has_dashboard() ) {
			return;
		}

		// Another WPMU DEV plugin may have already loaded the module.
		if ( class_exists( '\WPMUDEV\Modules\BlackFriday\Campaign' ) ) {
			return;
		}

		$black_friday_path = SMARTCRAWL_PLUGIN_DIR . 'external/wpmudev-black-friday/campaign.php';
		if ( ! file_exists( $black_friday_path ) ) {
			return;
		}

		require_once $black_friday_path;
		new \WPMUDEV\Modules\BlackFriday\Campaign();
	}
}

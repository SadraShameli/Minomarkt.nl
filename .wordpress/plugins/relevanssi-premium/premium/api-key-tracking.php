<?php
/**
 * /premium/api-key-tracking.php
 *
 * Relevanssi Premium API key tracking.
 *
 * @package Relevanssi_Premium
 * @author  Mikko Saari
 * @license https://wordpress.org/about/gpl/ GNU General Public License
 * @see     https://www.relevanssi.com/
 */

/** API key tracking implementation version. */
const RELEVANSSI_API_KEY_TRACKING_VERSION = '1';

/** API key tracking endpoint. */
const RELEVANSSI_API_KEY_TRACKING_ENDPOINT = 'https://www.relevanssi.com/wp-json/relevanssi/v1/installation-registration';

/** Cron hook used for individual API key tracking requests. */
const RELEVANSSI_API_KEY_TRACKING_CRON_HOOK = 'relevanssi_premium_track_api_key';

/** Cron hook used to enqueue all sites in a network after a network key change. */
const RELEVANSSI_API_KEY_TRACKING_NETWORK_CRON_HOOK = 'relevanssi_premium_track_network_api_keys';

/**
 * Returns the allowed API key tracking triggers.
 *
 * @return array API key tracking triggers.
 */
function relevanssi_premium_api_key_tracking_triggers(): array {
	return array(
		'api_key_saved',
		'plugin_update',
		'pdf_indexing',
		'support_form',
		'scheduled_checkin',
	);
}

/**
 * Returns a randomized delay for tracking a completed plugin update.
 *
 * Spreading update reports across a full day prevents WordPress automatic
 * updates from causing a traffic spike on the API key tracking endpoint.
 *
 * @return int Delay in seconds.
 */
function relevanssi_premium_api_key_tracking_plugin_update_delay(): int {
	$delay = wp_rand( HOUR_IN_SECONDS, DAY_IN_SECONDS );

	/**
	 * Filters the randomized plugin update tracking delay.
	 *
	 * @param int $delay Delay in seconds, clamped between one hour and one day.
	 */
	$delay = (int) apply_filters( 'relevanssi_api_key_tracking_plugin_update_delay', $delay );

	return max( HOUR_IN_SECONDS, min( DAY_IN_SECONDS, $delay ) );
}

/**
 * Returns the effective API key without persisting it in API key tracking state.
 *
 * The constant takes priority over the network option, which takes priority
 * over the current site's option.
 *
 * @return string A valid API key, or an empty string.
 */
function relevanssi_premium_api_key_tracking_key(): string {
	if ( defined( 'RELEVANSSI_API_KEY' ) ) {
		$api_key = RELEVANSSI_API_KEY;
	} else {
		$api_key = get_network_option( null, 'relevanssi_api_key' );
		if ( ! $api_key ) {
			$api_key = get_option( 'relevanssi_api_key' );
		}
	}

	if ( ! is_scalar( $api_key ) ) {
		return '';
	}

	$api_key = trim( (string) $api_key );
	if ( '' === $api_key || strlen( $api_key ) > 191 || preg_match( '/[\x00-\x1F\x7F]/', $api_key ) ) {
		return '';
	}

	return $api_key;
}

/**
 * Checks whether a multisite network API key overrides the site option.
 *
 * @return bool Whether a network API key exists.
 */
function relevanssi_premium_api_key_tracking_has_network_key(): bool {
	return is_multisite() && (bool) get_network_option( null, 'relevanssi_api_key' );
}

/**
 * Normalizes an installation URL while preserving its subdirectory identity.
 *
 * HTTP and HTTPS and www and non-www hosts intentionally remain distinct.
 *
 * @param string $url URL to normalize.
 * @return string Normalized URL, or an empty string when invalid.
 */
function relevanssi_premium_normalize_tracking_url( string $url ): string {
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
		return '';
	}

	$scheme = strtolower( $parts['scheme'] );
	if ( ! in_array( $scheme, array( 'http', 'https' ), true ) ) {
		return '';
	}

	$host = strtolower( $parts['host'] );
	if ( false !== strpos( $host, ':' ) && '[' !== substr( $host, 0, 1 ) ) {
		$host = '[' . $host . ']';
	}

	$port = '';
	if ( isset( $parts['port'] ) ) {
		$is_default_port = ( 'http' === $scheme && 80 === $parts['port'] )
			|| ( 'https' === $scheme && 443 === $parts['port'] );
		if ( ! $is_default_port ) {
			$port = ':' . absint( $parts['port'] );
		}
	}

	$path = isset( $parts['path'] ) ? '/' . ltrim( $parts['path'], '/' ) : '/';
	$path = trailingslashit( $path );

	return $scheme . '://' . $host . $port . $path;
}

/**
 * Returns the WordPress environment type in the accepted vocabulary.
 *
 * @return string WordPress environment type.
 */
function relevanssi_premium_api_key_tracking_environment(): string {
	$environment = function_exists( 'wp_get_environment_type' ) ? wp_get_environment_type() : 'unknown';
	if ( ! in_array( $environment, array( 'production', 'staging', 'development', 'local' ), true ) ) {
		$environment = 'unknown';
	}
	return $environment;
}

/**
 * Builds the exact API key tracking payload accepted by the server.
 *
 * @param string $trigger API key tracking trigger.
 * @return array API key tracking payload, or an empty array when it cannot be built.
 */
function relevanssi_premium_api_key_tracking_payload( string $trigger ): array {
	if ( ! in_array( $trigger, relevanssi_premium_api_key_tracking_triggers(), true ) ) {
		return array();
	}

	$api_key  = relevanssi_premium_api_key_tracking_key();
	$site_url = relevanssi_premium_normalize_tracking_url( home_url( '/' ) );
	if ( '' === $api_key || '' === $site_url ) {
		return array();
	}

	global $wp_version, $relevanssi_variables;

	return array(
		'api_key'            => $api_key,
		'site_url'           => $site_url,
		'relevanssi_version' => isset( $relevanssi_variables['plugin_version'] ) ? (string) $relevanssi_variables['plugin_version'] : '',
		'wordpress_version'  => (string) $wp_version,
		'environment_type'   => relevanssi_premium_api_key_tracking_environment(),
		'trigger'            => $trigger,
	);
}

/**
 * Checks whether Relevanssi Premium is active for the current network.
 *
 * @return bool Whether the plugin is network active.
 */
function relevanssi_premium_api_key_tracking_is_network_active(): bool {
	if ( ! is_multisite() ) {
		return false;
	}

	global $relevanssi_variables;
	$plugin_basename = isset( $relevanssi_variables['plugin_basename'] ) ? $relevanssi_variables['plugin_basename'] : '';
	$network_active  = get_site_option( 'active_sitewide_plugins', array() );

	return $plugin_basename && isset( $network_active[ $plugin_basename ] );
}

/**
 * Returns the site ID used for API key tracking Cron events.
 *
 * Network-active installations use the main site so inactive subsites do not
 * need traffic to execute their jobs. A plugin active on one subsite keeps its
 * jobs on that site, where the Cron callback is available.
 *
 * @param int|null $blog_id Target site ID for a site-activated plugin.
 * @return int Cron site ID.
 */
function relevanssi_premium_api_key_tracking_cron_site_id( $blog_id = null ): int {
	if ( relevanssi_premium_api_key_tracking_is_network_active() && function_exists( 'get_main_site_id' ) ) {
		return (int) get_main_site_id();
	}
	return null === $blog_id ? get_current_blog_id() : absint( $blog_id );
}

/**
 * Runs a callback in the network main site's context.
 *
 * @param callable $callback Callback to execute.
 * @param int|null $blog_id  Target site ID when the plugin is site activated.
 * @return mixed Callback return value.
 */
function relevanssi_premium_api_key_tracking_on_cron_site( $callback, $blog_id = null ) {
	$cron_site_id = relevanssi_premium_api_key_tracking_cron_site_id( $blog_id );
	$switched     = is_multisite() && get_current_blog_id() !== $cron_site_id;
	if ( $switched ) {
		switch_to_blog( $cron_site_id );
	}
	$result = call_user_func( $callback );
	if ( $switched ) {
		restore_current_blog();
	}
	return $result;
}

/**
 * Finds the next queued API key tracking for a site, regardless of trigger.
 *
 * @param int $blog_id Site ID.
 * @return int|false Event timestamp or false.
 */
function relevanssi_premium_next_api_key_tracking( int $blog_id ) {
	return relevanssi_premium_api_key_tracking_on_cron_site(
		function () use ( $blog_id ) {
			$next = false;
			foreach ( relevanssi_premium_api_key_tracking_triggers() as $trigger ) {
				$timestamp = wp_next_scheduled( RELEVANSSI_API_KEY_TRACKING_CRON_HOOK, array( $trigger, $blog_id ) );
				if ( $timestamp && ( false === $next || $timestamp < $next ) ) {
					$next = $timestamp;
				}
			}
			return $next;
		},
		$blog_id
	);
}

/**
 * Clears all queued API key tracking events for a site.
 *
 * @param int $blog_id Site ID.
 */
function relevanssi_premium_clear_api_key_tracking_events( int $blog_id ) {
	relevanssi_premium_api_key_tracking_on_cron_site(
		function () use ( $blog_id ) {
			foreach ( relevanssi_premium_api_key_tracking_triggers() as $trigger ) {
				wp_clear_scheduled_hook( RELEVANSSI_API_KEY_TRACKING_CRON_HOOK, array( $trigger, $blog_id ) );
			}
		},
		$blog_id
	);
}

/**
 * Queues a background API key tracking without putting the API key in Cron args.
 *
 * @param string   $trigger   API key tracking trigger.
 * @param int      $delay     Delay in seconds.
 * @param int|null $blog_id   Site ID. Defaults to the current site.
 * @param bool     $replace   Whether this event should replace queued events.
 * @return bool Whether an event was scheduled or already existed.
 */
function relevanssi_premium_schedule_api_key_tracking( string $trigger, int $delay = 0, $blog_id = null, bool $replace = false ): bool {
	if ( ! in_array( $trigger, relevanssi_premium_api_key_tracking_triggers(), true ) ) {
		return false;
	}

	$blog_id  = null === $blog_id ? get_current_blog_id() : absint( $blog_id );
	$switched = is_multisite() && get_current_blog_id() !== $blog_id;
	if ( $switched ) {
		switch_to_blog( $blog_id );
	}

	$allowed      = 'on' !== get_option( 'relevanssi_do_not_call_home' )
		&& '' !== relevanssi_premium_api_key_tracking_key();
	$last_success = (int) get_option( 'relevanssi_api_key_tracking_last_success', 0 );

	if ( $switched ) {
		restore_current_blog();
	}
	if ( ! $allowed ) {
		return false;
	}

	$timestamp = time() + max( 0, $delay );
	if ( 'api_key_saved' !== $trigger && $last_success + DAY_IN_SECONDS > $timestamp ) {
		$timestamp = $last_success + DAY_IN_SECONDS;
	}

	$next = relevanssi_premium_next_api_key_tracking( $blog_id );
	if ( $replace || ( $next && $next > $timestamp ) ) {
		relevanssi_premium_clear_api_key_tracking_events( $blog_id );
	} elseif ( $next ) {
		return true;
	}

	return (bool) relevanssi_premium_api_key_tracking_on_cron_site(
		function () use ( $timestamp, $trigger, $blog_id ) {
			$arguments = array( $trigger, $blog_id );
			$scheduled = wp_schedule_single_event( $timestamp, RELEVANSSI_API_KEY_TRACKING_CRON_HOOK, $arguments, true );

			// Older WordPress versions return no value after scheduling successfully.
			if ( null === $scheduled ) {
				return $timestamp === wp_next_scheduled( RELEVANSSI_API_KEY_TRACKING_CRON_HOOK, $arguments );
			}
			return true === $scheduled;
		},
		$blog_id
	);
}

/**
 * Schedules API key tracking for every site after a network API key change.
 *
 * @param string $trigger API key tracking trigger.
 */
function relevanssi_premium_schedule_network_api_key_tracking( string $trigger = 'api_key_saved' ) {
	relevanssi_premium_api_key_tracking_on_cron_site(
		function () use ( $trigger ) {
			if ( 'api_key_saved' === $trigger ) {
				wp_clear_scheduled_hook( RELEVANSSI_API_KEY_TRACKING_NETWORK_CRON_HOOK );
			}
			if ( ! wp_next_scheduled( RELEVANSSI_API_KEY_TRACKING_NETWORK_CRON_HOOK, array( $trigger ) ) ) {
				wp_schedule_single_event( time(), RELEVANSSI_API_KEY_TRACKING_NETWORK_CRON_HOOK, array( $trigger ), true );
			}
		}
	);
}

/**
 * Enqueues each multisite subsite separately from a background Cron job.
 *
 * @param string $trigger API key tracking trigger.
 */
function relevanssi_premium_track_network_api_keys( string $trigger = 'api_key_saved' ) {
	global $relevanssi_variables;

	$network_active  = relevanssi_premium_api_key_tracking_is_network_active();
	$plugin_basename = isset( $relevanssi_variables['plugin_basename'] ) ? $relevanssi_variables['plugin_basename'] : '';
	$site_ids        = is_multisite()
		? get_sites(
			array(
				'fields' => 'ids',
				'number' => 0,
			)
		)
		: array( get_current_blog_id() );
	foreach ( $site_ids as $site_id ) {
		if ( is_multisite() && ! $network_active ) {
			switch_to_blog( $site_id );
			$site_active = in_array( $plugin_basename, get_option( 'active_plugins', array() ), true );
			restore_current_blog();
			if ( ! $site_active ) {
				continue;
			}
		}
		if ( 'api_key_saved' === $trigger ) {
			relevanssi_premium_reset_api_key_tracking_state( (int) $site_id );
		}
		$delay = 'plugin_update' === $trigger
			? relevanssi_premium_api_key_tracking_plugin_update_delay()
			: 0;
		relevanssi_premium_schedule_api_key_tracking( $trigger, $delay, (int) $site_id, true );
	}
	if ( 'plugin_update' === $trigger ) {
		update_site_option( 'relevanssi_api_key_tracking_network_plugin_version', $relevanssi_variables['plugin_version'] );
	}
}

/**
 * Resets non-secret local state after the effective key changes.
 *
 * @param int|null $blog_id Site ID. Defaults to current site.
 */
function relevanssi_premium_reset_api_key_tracking_state( $blog_id = null ) {
	$blog_id  = null === $blog_id ? get_current_blog_id() : absint( $blog_id );
	$switched = is_multisite() && get_current_blog_id() !== $blog_id;
	if ( $switched ) {
		switch_to_blog( $blog_id );
	}
	delete_option( 'relevanssi_api_key_tracking_last_success' );
	delete_option( 'relevanssi_api_key_tracking_retry' );
	delete_transient( 'relevanssi_api_key_tracking_lock' );
	if ( $switched ) {
		restore_current_blog();
	}
}

/**
 * Handles a site API key being added.
 */
function relevanssi_premium_api_key_tracking_key_added() {
	if ( ! defined( 'RELEVANSSI_API_KEY' ) && ! relevanssi_premium_api_key_tracking_has_network_key() && relevanssi_premium_api_key_tracking_key() ) {
		relevanssi_premium_reset_api_key_tracking_state();
		relevanssi_premium_schedule_api_key_tracking( 'api_key_saved', 0, null, true );
	}
}

/**
 * Handles a site API key changing.
 *
 * @param mixed $old_value Old value.
 * @param mixed $new_value New value.
 */
function relevanssi_premium_api_key_tracking_key_updated( $old_value, $new_value ) {
	if ( $new_value !== $old_value && ! defined( 'RELEVANSSI_API_KEY' ) && ! relevanssi_premium_api_key_tracking_has_network_key() ) {
		relevanssi_premium_reset_api_key_tracking_state();
		if ( relevanssi_premium_api_key_tracking_key() ) {
			relevanssi_premium_schedule_api_key_tracking( 'api_key_saved', 0, null, true );
		}
	}
}

/**
 * Handles a network API key being added or changed.
 */
function relevanssi_premium_api_key_tracking_network_key_changed() {
	if ( ! defined( 'RELEVANSSI_API_KEY' ) ) {
		relevanssi_premium_schedule_network_api_key_tracking();
	}
}

/**
 * Clears stale local state and events after a site key is deleted.
 */
function relevanssi_premium_api_key_tracking_key_deleted() {
	if ( ! defined( 'RELEVANSSI_API_KEY' ) && ! relevanssi_premium_api_key_tracking_has_network_key() ) {
		relevanssi_premium_reset_api_key_tracking_state();
		relevanssi_premium_clear_api_key_tracking_events( get_current_blog_id() );
	}
}

/**
 * Re-evaluates every site after a network key is deleted.
 */
function relevanssi_premium_api_key_tracking_network_key_deleted() {
	if ( ! defined( 'RELEVANSSI_API_KEY' ) ) {
		relevanssi_premium_schedule_network_api_key_tracking();
	}
}

/**
 * Initializes migration and check-in events for the current site.
 */
function relevanssi_premium_api_key_tracking_init() {
	global $relevanssi_variables;

	$plugin_version = (string) $relevanssi_variables['plugin_version'];
	if (
		relevanssi_premium_api_key_tracking_is_network_active()
		&& get_current_blog_id() === relevanssi_premium_api_key_tracking_cron_site_id()
		&& get_site_option( 'relevanssi_api_key_tracking_network_plugin_version' ) !== $plugin_version
	) {
		relevanssi_premium_schedule_network_api_key_tracking( 'plugin_update' );
	}

	if ( 'on' === get_option( 'relevanssi_do_not_call_home' ) || '' === relevanssi_premium_api_key_tracking_key() ) {
		return;
	}

	if (
		! relevanssi_premium_api_key_tracking_is_network_active()
		&& get_option( 'relevanssi_api_key_tracking_plugin_version' ) !== $plugin_version
	) {
		$scheduled = relevanssi_premium_schedule_api_key_tracking(
			'plugin_update',
			relevanssi_premium_api_key_tracking_plugin_update_delay(),
			null,
			true
		);
		if ( $scheduled ) {
			update_option( 'relevanssi_api_key_tracking_plugin_version', $plugin_version, false );
		}
	}

	if ( ! relevanssi_premium_next_api_key_tracking( get_current_blog_id() ) ) {
		$last_success = (int) get_option( 'relevanssi_api_key_tracking_last_success', 0 );
		$delay        = max( HOUR_IN_SECONDS, $last_success + 30 * DAY_IN_SECONDS - time() );
		relevanssi_premium_schedule_api_key_tracking( 'scheduled_checkin', $delay );
	}
}

/**
 * Schedules API key tracking after Relevanssi Premium is updated.
 *
 * @param WP_Upgrader $upgrader   WordPress upgrader instance.
 * @param array       $hook_extra Upgrader action details.
 */
function relevanssi_premium_api_key_tracking_plugin_updated( $upgrader, array $hook_extra ) {
	unset( $upgrader );
	if ( 'update' !== ( $hook_extra['action'] ?? '' ) || 'plugin' !== ( $hook_extra['type'] ?? '' ) ) {
		return;
	}

	global $relevanssi_variables;
	$updated_plugins = isset( $hook_extra['plugins'] ) && is_array( $hook_extra['plugins'] )
		? $hook_extra['plugins']
		: array( $hook_extra['plugin'] ?? '' );
	if ( ! in_array( $relevanssi_variables['plugin_basename'], $updated_plugins, true ) ) {
		return;
	}

	if ( relevanssi_premium_api_key_tracking_is_network_active() ) {
		relevanssi_premium_schedule_network_api_key_tracking( 'plugin_update' );
	} else {
		relevanssi_premium_schedule_api_key_tracking(
			'plugin_update',
			relevanssi_premium_api_key_tracking_plugin_update_delay()
		);
	}
}

/**
 * Returns the delay for the next retry attempt.
 *
 * @param int $attempt Zero-based retry attempt.
 * @return int Retry delay in seconds.
 */
function relevanssi_premium_api_key_tracking_retry_delay( int $attempt ): int {
	$delays = array(
		HOUR_IN_SECONDS,
		6 * HOUR_IN_SECONDS,
		DAY_IN_SECONDS,
		3 * DAY_IN_SECONDS,
	);
	return isset( $delays[ $attempt ] ) ? $delays[ $attempt ] : WEEK_IN_SECONDS;
}

/**
 * Parses a Retry-After header as seconds, supporting both valid formats.
 *
 * @param string $retry_after Retry-After response header.
 * @return int Delay in seconds.
 */
function relevanssi_premium_api_key_tracking_retry_after( string $retry_after ): int {
	$retry_after = trim( $retry_after );
	if ( ctype_digit( $retry_after ) ) {
		return max( 1, (int) $retry_after );
	}
	$timestamp = strtotime( $retry_after );
	return false === $timestamp ? 0 : max( 1, $timestamp - time() );
}

/**
 * Stores key-free retry state and schedules the next background attempt.
 *
 * @param string $trigger API key tracking trigger.
 * @param int    $blog_id Site ID.
 * @param int    $minimum Minimum delay imposed by the server or response class.
 */
function relevanssi_premium_api_key_tracking_retry( string $trigger, int $blog_id, int $minimum = 0 ) {
	$retry   = get_option( 'relevanssi_api_key_tracking_retry', array() );
	$attempt = isset( $retry['attempt'] ) ? absint( $retry['attempt'] ) : 0;
	$delay   = max( relevanssi_premium_api_key_tracking_retry_delay( $attempt ), $minimum );

	update_option(
		'relevanssi_api_key_tracking_retry',
		array(
			'attempt' => $attempt + 1,
			'trigger' => $trigger,
		),
		false
	);
	relevanssi_premium_schedule_api_key_tracking( $trigger, $delay, $blog_id, true );
}

/**
 * Executes an API key tracking request from WP-Cron.
 *
 * @param string $trigger API key tracking trigger.
 * @param int    $blog_id Site ID.
 */
function relevanssi_premium_track_api_key( string $trigger, int $blog_id ) {
	$switched = is_multisite() && get_current_blog_id() !== $blog_id;
	if ( $switched ) {
		switch_to_blog( $blog_id );
	}

	if ( 'on' === get_option( 'relevanssi_do_not_call_home' ) ) {
		if ( $switched ) {
			restore_current_blog();
		}
		return;
	}

	$last_success = (int) get_option( 'relevanssi_api_key_tracking_last_success', 0 );
	if ( $last_success + DAY_IN_SECONDS > time() ) {
		$delay = $last_success + DAY_IN_SECONDS - time();
		if ( $switched ) {
			restore_current_blog();
		}
		relevanssi_premium_schedule_api_key_tracking( $trigger, $delay, $blog_id, true );
		return;
	}

	if ( get_transient( 'relevanssi_api_key_tracking_lock' ) ) {
		if ( $switched ) {
			restore_current_blog();
		}
		relevanssi_premium_schedule_api_key_tracking( $trigger, 5 * MINUTE_IN_SECONDS, $blog_id, true );
		return;
	}
	set_transient( 'relevanssi_api_key_tracking_lock', true, 5 * MINUTE_IN_SECONDS );

	$payload = relevanssi_premium_api_key_tracking_payload( $trigger );
	if ( empty( $payload ) ) {
		delete_transient( 'relevanssi_api_key_tracking_lock' );
		if ( $switched ) {
			restore_current_blog();
		}
		return;
	}

	$endpoint = apply_filters( 'relevanssi_api_key_tracking_endpoint', RELEVANSSI_API_KEY_TRACKING_ENDPOINT );
	if ( 'https' !== wp_parse_url( $endpoint, PHP_URL_SCHEME ) ) {
		delete_transient( 'relevanssi_api_key_tracking_lock' );
		if ( $switched ) {
			restore_current_blog();
		}
		return;
	}

	$response = wp_safe_remote_post(
		$endpoint,
		array(
			'body'        => wp_json_encode( $payload ),
			'headers'     => array(
				'Accept'       => 'application/json',
				'Content-Type' => 'application/json',
			),
			'timeout'     => 10,
			'data_format' => 'body',
		)
	);
	delete_transient( 'relevanssi_api_key_tracking_lock' );

	if ( is_wp_error( $response ) ) {
		relevanssi_premium_api_key_tracking_retry( $trigger, $blog_id );
	} else {
		$status = (int) wp_remote_retrieve_response_code( $response );
		$body   = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( 200 === $status && is_array( $body ) && ! empty( $body['success'] ) && 'registered' === ( $body['status'] ?? '' ) ) {
			update_option( 'relevanssi_api_key_tracking_last_success', time(), false );
			update_option( 'relevanssi_api_key_tracking_version', RELEVANSSI_API_KEY_TRACKING_VERSION, false );
			delete_option( 'relevanssi_api_key_tracking_retry' );
			relevanssi_premium_schedule_api_key_tracking( 'scheduled_checkin', 30 * DAY_IN_SECONDS, $blog_id, true );
		} elseif ( 429 === $status ) {
			$retry_after = relevanssi_premium_api_key_tracking_retry_after( (string) wp_remote_retrieve_header( $response, 'retry-after' ) );
			relevanssi_premium_api_key_tracking_retry( $trigger, $blog_id, $retry_after );
		} elseif ( in_array( $status, array( 500, 503 ), true ) ) {
			relevanssi_premium_api_key_tracking_retry( $trigger, $blog_id );
		} else {
			// Invalid payloads and keys are retried no more than weekly.
			relevanssi_premium_api_key_tracking_retry( $trigger, $blog_id, WEEK_IN_SECONDS );
		}
	}

	if ( $switched ) {
		restore_current_blog();
	}
}

add_action( 'init', 'relevanssi_premium_api_key_tracking_init', 20 );
add_action( 'upgrader_process_complete', 'relevanssi_premium_api_key_tracking_plugin_updated', 10, 2 );
add_action( RELEVANSSI_API_KEY_TRACKING_CRON_HOOK, 'relevanssi_premium_track_api_key', 10, 2 );
add_action( RELEVANSSI_API_KEY_TRACKING_NETWORK_CRON_HOOK, 'relevanssi_premium_track_network_api_keys', 10, 1 );

add_action( 'add_option_relevanssi_api_key', 'relevanssi_premium_api_key_tracking_key_added', 10, 0 );
add_action( 'update_option_relevanssi_api_key', 'relevanssi_premium_api_key_tracking_key_updated', 10, 2 );
add_action( 'delete_option_relevanssi_api_key', 'relevanssi_premium_api_key_tracking_key_deleted' );
add_action( 'add_site_option_relevanssi_api_key', 'relevanssi_premium_api_key_tracking_network_key_changed', 10, 0 );
add_action( 'update_site_option_relevanssi_api_key', 'relevanssi_premium_api_key_tracking_network_key_changed', 10, 0 );
add_action( 'delete_site_option_relevanssi_api_key', 'relevanssi_premium_api_key_tracking_network_key_deleted', 10, 0 );

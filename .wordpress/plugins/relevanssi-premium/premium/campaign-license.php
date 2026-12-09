<?php
/**
 * Cached Premium licence eligibility for the locally configured campaign.
 *
 * @package Relevanssi_Premium
 */

add_action( 'admin_init', 'relevanssi_premium_schedule_campaign_license_check', 10, 0 );
add_action( 'relevanssi_premium_refresh_campaign_license', 'relevanssi_premium_refresh_campaign_license' );

/**
 * Returns the cache key without storing the API key in the transient name.
 *
 * @param string $api_key Effective API key.
 * @return string Transient name.
 */
function relevanssi_premium_campaign_license_cache_key( string $api_key ): string {
	return 'relevanssi_campaign_license_' . hash( 'sha256', $api_key );
}

/**
 * Reads cached validation without contacting the licensing service.
 *
 * @return string Missing, valid, invalid or unknown.
 */
function relevanssi_premium_campaign_license_status(): string {
	$api_key = relevanssi_premium_api_key_tracking_key();
	if ( '' === $api_key ) {
		return 'missing';
	}
	$status = get_site_transient( relevanssi_premium_campaign_license_cache_key( $api_key ) );
	return in_array( $status, array( 'valid', 'invalid' ), true ) ? $status : 'unknown';
}

/**
 * Records only definitive licence responses; failures never imply expiry.
 *
 * @param string         $api_key Effective API key used for this request.
 * @param array|WP_Error $response WordPress HTTP response.
 */
function relevanssi_premium_record_campaign_license_result( string $api_key, $response ) {
	$status = 'unknown';
	if ( ! is_wp_error( $response ) && 200 === wp_remote_retrieve_response_code( $response ) ) {
		$body = trim( wp_remote_retrieve_body( $response ) );
		if ( 'false' === $body ) {
			$status = 'invalid';
		} elseif ( is_email( $body ) ) {
			$status = 'valid';
		}
	}
	$duration = 'unknown' === $status ? 15 * MINUTE_IN_SECONDS : DAY_IN_SECONDS;
	set_site_transient( relevanssi_premium_campaign_license_cache_key( $api_key ), $status, $duration );
}

/**
 * Limits background checks to preparation and the campaign itself.
 *
 * @param int|null $instant Unix timestamp; defaults to the current instant.
 * @return bool Whether licence checks are currently relevant.
 */
function relevanssi_premium_campaign_license_check_window( ?int $instant = null ): bool {
	$campaign = relevanssi_black_friday_campaign();
	$timezone = new DateTimeZone( $campaign['timezone'] );
	$start    = new DateTimeImmutable( $campaign['start'], $timezone );
	$end      = new DateTimeImmutable( $campaign['end'], $timezone );
	$instant  = $instant ?? time();
	return $instant >= $start->modify( '-14 days' )->getTimestamp() && $instant < $end->getTimestamp();
}

/**
 * Respects both site and network restrictions on outside connections.
 *
 * @return bool Whether the user permits background licence checks.
 */
function relevanssi_premium_campaign_license_connections_allowed(): bool {
	return 'on' !== get_option( 'relevanssi_do_not_call_home' ) && 'on' !== get_network_option( null, 'relevanssi_do_not_call_home' );
}

/**
 * Defers a cache miss to WP-Cron; admin rendering never makes the request.
 *
 * @param int|null $instant Unix timestamp; defaults to the current instant.
 */
function relevanssi_premium_schedule_campaign_license_check( ?int $instant = null ) {
	if ( ! current_user_can( 'manage_options' ) || ! relevanssi_premium_campaign_license_check_window( $instant ) || ! relevanssi_premium_campaign_license_connections_allowed() ) {
		return;
	}
	$api_key = relevanssi_premium_api_key_tracking_key();
	if ( '' === $api_key || false !== get_site_transient( relevanssi_premium_campaign_license_cache_key( $api_key ) ) ) {
		return;
	}
	$arguments = array( hash( 'sha256', $api_key ) );
	if ( ! wp_next_scheduled( 'relevanssi_premium_refresh_campaign_license', $arguments ) ) {
		wp_schedule_single_event( time() + MINUTE_IN_SECONDS, 'relevanssi_premium_refresh_campaign_license', $arguments );
	}
}

/**
 * Reuses normal licence validation in the background, with no campaign tracking.
 *
 * @param string   $fingerprint Fingerprint of the key when the job was scheduled.
 * @param int|null $instant     Unix timestamp; defaults to the current instant.
 */
function relevanssi_premium_refresh_campaign_license( string $fingerprint, ?int $instant = null ) {
	global $relevanssi_variables;

	if ( ! relevanssi_premium_campaign_license_check_window( $instant ) || ! relevanssi_premium_campaign_license_connections_allowed() ) {
		return;
	}
	$api_key = relevanssi_premium_api_key_tracking_key();
	if ( '' === $api_key || ! hash_equals( hash( 'sha256', $api_key ), $fingerprint ) || false !== get_site_transient( relevanssi_premium_campaign_license_cache_key( $api_key ) ) ) {
		return;
	}
	$updater = $relevanssi_variables['autoupdate'] ?? null;
	if ( $updater instanceof Relevanssi_WP_Auto_Update ) {
		$updater->get_remote_license();
	}
}

<?php
/**
 * /premium/woocommerce.php
 *
 * Premium WooCommerce behavior.
 *
 * @package Relevanssi Premium
 */

/**
 * Increases the weight for matches in the _sku custom field.
 *
 * @param object $match_object The match object.
 * @return object The match object.
 */
function relevanssi_sku_boost( $match_object ) {
	$custom_field_detail = json_decode( $match_object->customfield_detail );
	if ( null !== $custom_field_detail && isset( $custom_field_detail->_sku ) ) {
		/**
		 * Filters the SKU boost value.
		 *
		 * @param float $boost The boost multiplier, default 2.
		 */
		$match_object->weight *= apply_filters( 'relevanssi_sku_boost', 2 );
	}
	return $match_object;
}

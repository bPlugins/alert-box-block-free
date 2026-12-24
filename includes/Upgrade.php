<?php
/**
 * One-time steps for sites that update from a version before 2.2.3.
 *
 * Page caches: since 2.2.3 each alert's settings are printed in a <script type="application/json">
 * inside the alert, and the front-end script reads only that. A page cache made with an older
 * version still holds the old markup, so those alerts would stay empty until the cache is cleared.
 * The first request after the update clears the page caches of the common cache plugins, once,
 * and only when the site has Alert Box content.
 *
 * Google fonts: up to 2.2.1 an alert's Google font loaded by itself. Since 2.2.3 it loads only
 * after an administrator turns on "Allow Google Fonts". When an alert uses a Google font, the
 * administrators see the note from AlertBoxBlock_GoogleFonts saying so. The setting stays off.
 */

if ( ! defined( 'ABSPATH' ) ) { exit; }

class AlertBoxBlock_Upgrade {
	const VERSION_OPTION = 'alertboxblock_version';

	// The version that changed how alerts are printed (see above).
	const MARKUP_CHANGED = '2.2.3';

	// Enough to know whether a Google font is used; a site rarely has more alerts than this.
	const SCAN_LIMIT = 500;

	public function __construct() {
		// Late on init: cache plugins have loaded their purge functions by then.
		add_action( 'init', [ $this, 'maybeUpgrade' ], 99 );
	}

	public function maybeUpgrade() {
		$stored = (string) get_option( self::VERSION_OPTION, '' );
		if ( ALERTBOXBLOCK_VERSION === $stored ) {
			return;
		}
		// Saved first, so a request that arrives meanwhile does not repeat the steps.
		update_option( self::VERSION_OPTION, ALERTBOXBLOCK_VERSION );

		// No stored version: a new install, or an update from a version that did not store one.
		if ( '' !== $stored && version_compare( $stored, self::MARKUP_CHANGED, '>=' ) ) {
			return;
		}

		$found = self::findAlerts();
		if ( $found['googleFont'] && ! AlertBoxBlock_GoogleFonts::enabled() ) {
			update_option( AlertBoxBlock_GoogleFonts::NOTICE_OPTION, 1, false );
		}
		if ( $found['any'] ) {
			self::purgePageCaches();
		}
	}

	/**
	 * Whether the site has Alert Box blocks (posts, pages, reusable blocks, templates, the
	 * plugin's shortcode alerts, block widgets), and whether one of them uses a Google font.
	 */
	private static function findAlerts() {
		global $wpdb;

		$contents = [];
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- runs once, after an update.
		$rows = $wpdb->get_col( $wpdb->prepare(
			"SELECT post_content FROM {$wpdb->posts} WHERE post_content LIKE %s AND post_type <> 'revision' AND post_status NOT IN ( 'trash', 'auto-draft' ) LIMIT %d",
			'%' . $wpdb->esc_like( '<!-- wp:abb/alert-box' ) . '%',
			self::SCAN_LIMIT
		) );
		foreach ( (array) $rows as $content ) {
			$contents[] = (string) $content;
		}
		foreach ( (array) get_option( 'widget_block', [] ) as $widget ) {
			if ( is_array( $widget ) && isset( $widget['content'] ) && false !== strpos( (string) $widget['content'], '<!-- wp:abb/alert-box' ) ) {
				$contents[] = (string) $widget['content'];
			}
		}

		$found = [ 'any' => ! empty( $contents ), 'googleFont' => false ];
		foreach ( $contents as $content ) {
			// Only content that names a font family needs parsing.
			if ( false !== strpos( $content, '"fontFamily"' ) && self::usesGoogleFont( parse_blocks( $content ) ) ) {
				$found['googleFont'] = true;
				break;
			}
		}
		return $found;
	}

	/**
	 * Whether an Alert Box block in the list, at any depth, uses a Google font: the same rule the
	 * front end uses (a font family other than "Default").
	 */
	private static function usesGoogleFont( $blocks ) {
		foreach ( $blocks as $block ) {
			if ( 'abb/alert-box' === $block['blockName'] ) {
				$typo   = isset( $block['attrs']['typography'] ) && is_array( $block['attrs']['typography'] ) ? $block['attrs']['typography'] : [];
				$family = isset( $typo['fontFamily'] ) && is_string( $typo['fontFamily'] ) ? trim( $typo['fontFamily'] ) : '';
				if ( '' !== $family && 'Default' !== $family ) {
					return true;
				}
			}
			if ( ! empty( $block['innerBlocks'] ) && self::usesGoogleFont( $block['innerBlocks'] ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Clears the page cache of the cache plugins that are active. Each call is skipped when its
	 * plugin is not installed. Nothing else is changed. Also used when "Allow Google Fonts" changes.
	 */
	public static function purgePageCaches() {
		if ( function_exists( 'rocket_clean_domain' ) ) {
			rocket_clean_domain(); // WP Rocket.
		}
		if ( function_exists( 'rocket_clean_minify' ) ) {
			rocket_clean_minify(); // WP Rocket: combined and minified files.
		}
		if ( function_exists( 'w3tc_flush_all' ) ) {
			w3tc_flush_all(); // W3 Total Cache.
		}
		if ( function_exists( 'wp_cache_clear_cache' ) ) {
			wp_cache_clear_cache(); // WP Super Cache.
		}
		if ( function_exists( 'sg_cachepress_purge_cache' ) ) {
			sg_cachepress_purge_cache(); // SiteGround Optimizer.
		}
		if ( function_exists( 'wpo_cache_flush' ) ) {
			wpo_cache_flush(); // WP-Optimize.
		}
		if ( class_exists( 'autoptimizeCache' ) && method_exists( 'autoptimizeCache', 'clearall' ) ) {
			autoptimizeCache::clearall(); // Autoptimize.
		}
		if ( class_exists( 'WpeCommon' ) ) { // WP Engine hosting.
			if ( method_exists( 'WpeCommon', 'purge_memcached' ) ) {
				WpeCommon::purge_memcached();
			}
			if ( method_exists( 'WpeCommon', 'purge_varnish_cache' ) ) {
				WpeCommon::purge_varnish_cache();
			}
		}
		// These plugins clear their cache on their own action; nothing runs when they are not installed.
		// phpcs:disable WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- other plugins' hooks.
		do_action( 'litespeed_purge_all' );                // LiteSpeed Cache.
		do_action( 'wpfc_clear_all_cache' );               // WP Fastest Cache.
		do_action( 'breeze_clear_all_cache' );             // Breeze.
		do_action( 'cache_enabler_clear_complete_cache' ); // Cache Enabler.
		do_action( 'wphb_clear_page_cache' );              // Hummingbird.
		do_action( 'rt_nginx_helper_purge_all' );          // Nginx Helper.
		// phpcs:enable
	}
}

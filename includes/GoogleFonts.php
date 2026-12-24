<?php
/**
 * "Allow Google Fonts" setting.
 *
 * An alert whose Typography uses a Google font loads that font from fonts.googleapis.com,
 * only while this setting is on (Alert Box → Help & Demos → Settings). It is off until an
 * administrator turns it on: the plugin never turns it on by itself.
 *
 * Up to 2.2.2 the setting was stored as "alertboxblock_google_fonts", and 2.2.2 could save
 * it as on automatically (when an alert already used a Google font). That value cannot be told
 * apart from a real choice, so it is not read any more: the setting now has a new name, the old
 * option is deleted, and administrators of sites where it was on see one note saying the fonts
 * are off and where to turn them back on.
 *
 * Up to 2.2.1 there was no setting: Google fonts always loaded. Sites that update from those
 * versions and have an alert with a Google font get the same note (see AlertBoxBlock_Upgrade).
 */

if ( ! defined( 'ABSPATH' ) ) { exit; }

class AlertBoxBlock_GoogleFonts {
	const OPTION        = 'alertboxblock_allow_google_fonts';
	const LEGACY_OPTION = 'alertboxblock_google_fonts';
	const NOTICE_OPTION = 'alertboxblock_google_fonts_notice';
	const DISMISS       = 'alertboxblock_dismiss_google_fonts_notice';

	public function __construct() {
		add_action( 'init', [ $this, 'register' ] );
		add_action( 'init', [ $this, 'passToViewScript' ], 30 );
		add_action( 'admin_init', [ $this, 'retireLegacyOption' ] );
		add_action( 'admin_notices', [ $this, 'notice' ] );
		add_action( 'admin_post_' . self::DISMISS, [ $this, 'dismissNotice' ] );
		// The note has done its job once an administrator saves the setting.
		add_action( 'add_option_' . self::OPTION, [ __CLASS__, 'clearNotice' ] );
		add_action( 'update_option_' . self::OPTION, [ __CLASS__, 'clearNotice' ] );
		// Cached pages still carry the old value, so the change would not show until the cache expires.
		// WordPress fires these only when the value really changes.
		add_action( 'add_option_' . self::OPTION, [ 'AlertBoxBlock_Upgrade', 'purgePageCaches' ] );
		add_action( 'update_option_' . self::OPTION, [ 'AlertBoxBlock_Upgrade', 'purgePageCaches' ] );
	}

	public static function enabled() {
		return (bool) get_option( self::OPTION, false );
	}

	/**
	 * Editor and front-end scripts read this (window.alertboxblockGoogleFonts).
	 * settingsUrl is only given to users who can change the setting.
	 */
	public static function scriptData() {
		return [
			'enabled'     => self::enabled(),
			'settingsUrl' => current_user_can( 'manage_options' ) ? alertboxblock_free_dashboard_url( 'settings' ) : '',
		];
	}

	public function register() {
		register_setting( 'alertboxblock', self::OPTION, [
			'type'              => 'boolean',
			'description'       => __( 'Load the Google fonts chosen in Alert Box typography.', 'alert-box-block' ),
			'default'           => false,
			'sanitize_callback' => 'rest_sanitize_boolean',
			'show_in_rest'      => true,
		] );
	}

	/**
	 * Deletes the option used up to 2.2.2. It never sets the new one. When the old one was on, the
	 * administrators get a note (see notice()), because their Google fonts are now off.
	 */
	public function retireLegacyOption() {
		$legacy = get_option( self::LEGACY_OPTION, null );
		if ( null === $legacy ) {
			return;
		}
		if ( rest_sanitize_boolean( $legacy ) && ! self::enabled() ) {
			update_option( self::NOTICE_OPTION, 1, false );
		}
		delete_option( self::LEGACY_OPTION );
	}

	public static function clearNotice() {
		delete_option( self::NOTICE_OPTION );
	}

	// Only on Alert Box's own screens (alerts list, Help & Demos), for administrators.
	private static function onOwnScreen() {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( ! $screen || ( method_exists( $screen, 'is_block_editor' ) && $screen->is_block_editor() ) ) {
			return false;
		}
		return AlertBoxBlock_PostType::POST_TYPE === $screen->post_type || false !== strpos( (string) $screen->id, AlertBoxBlock_Menu::PAGE_SLUG );
	}

	public function notice() {
		if ( ! get_option( self::NOTICE_OPTION ) || ! current_user_can( 'manage_options' ) || ! self::onOwnScreen() ) {
			return;
		}
		$dismiss = wp_nonce_url( admin_url( 'admin-post.php?action=' . self::DISMISS ), self::DISMISS );
		?>
		<div class="notice notice-info">
			<p>
				<strong><?php esc_html_e( 'Alert Box: Google Fonts are off.', 'alert-box-block' ); ?></strong>
				<?php esc_html_e( 'Alerts that use a Google font now show a font installed on the visitor\'s device instead, and nothing is loaded from Google. To load Google fonts again, turn on "Allow Google Fonts" in Help & Demos → Settings.', 'alert-box-block' ); ?>
			</p>
			<p>
				<a class="button button-primary" href="<?php echo esc_url( alertboxblock_free_dashboard_url( 'settings' ) ); ?>"><?php esc_html_e( 'Open Settings', 'alert-box-block' ); ?></a>
				<a class="button" href="<?php echo esc_url( $dismiss ); ?>"><?php esc_html_e( 'Dismiss', 'alert-box-block' ); ?></a>
			</p>
		</div>
		<?php
	}

	public function dismissNotice() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Sorry, you are not allowed to do that.', 'alert-box-block' ), 403 );
		}
		check_admin_referer( self::DISMISS );
		self::clearNotice();
		$back = wp_get_referer();
		wp_safe_redirect( $back ? $back : alertboxblock_free_dashboard_url() );
		exit;
	}

	/**
	 * The front-end view script needs the setting too. It is printed only on pages where
	 * the script loads (an alert is shown), right before it.
	 */
	public function passToViewScript() {
		$handle = generate_block_asset_handle( 'abb/alert-box', 'viewScript' );
		wp_add_inline_script(
			$handle,
			'window.alertboxblockGoogleFonts = ' . wp_json_encode( [ 'enabled' => self::enabled() ] ) . ';',
			'before'
		);
	}
}

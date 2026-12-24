import { createRoot } from 'react-dom';

import './style.scss';
import Style from './Components/Common/Style';
import AlertBox from './Components/Common/AlertBox';

import { setGoogleFonts } from '../../bpl-tools/utils/googleFonts';

// Google Fonts follow the "Allow Google Fonts" setting (Alert Box → Help & Demos → Settings;
// see includes/GoogleFonts.php), printed before this script as window.alertboxblockGoogleFonts. While it is off, no request
// goes to Google and the alert uses the theme font.
setGoogleFonts( true === window.alertboxblockGoogleFonts?.enabled );

// The id render.php gives every alert (wp_unique_id). It is printed into the alert's <style>, so any
// other value is refused: CSS in an id would style the whole page.
const ALERT_ID = /^abbAlertBox-\d+$/;

document.addEventListener('DOMContentLoaded', () => {
	const alertEls = document.querySelectorAll('.wp-block-abb-alert-box');
	alertEls.forEach(alertEl => {
		// Settings come only from the JSON script render.php prints inside the alert. A data-
		// attribute can be typed by any user who may write posts (Custom HTML block); a <script>
		// cannot, because WordPress strips it from their content. Already rendered (the script is
		// removed below) or broken markup: skip this alert, so one bad alert never hides the others.
		const settingsEl = alertEl.querySelector(':scope > script[type="application/json"]');
		if (!settingsEl || !ALERT_ID.test(alertEl.id)) return;

		let attributes;
		try {
			attributes = JSON.parse(settingsEl.textContent);
		} catch (e) {
			return;
		}
		settingsEl.remove();
		if (!attributes || 'object' !== typeof attributes) return;

		createRoot(alertEl).render(
			<>
				<Style attributes={attributes} id={alertEl.id} />
				<AlertBox attributes={attributes} alertEl={alertEl} />
			</>,
		);
	});
});

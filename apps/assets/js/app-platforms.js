(function () {
	'use strict';
	const descriptions = {
		es: ['Disponible en Google Play', 'Disponible en Microsoft Store', 'Disponible en web'],
		en: ['Available on Google Play', 'Available on Microsoft Store', 'Available on the web'],
		fr: ['Disponible sur Google Play', 'Disponible sur Microsoft Store', 'Disponible sur le web'],
		de: ['Bei Google Play verf\u00fcgbar', 'Im Microsoft Store verf\u00fcgbar', 'Im Web verf\u00fcgbar'],
		ru: ['\u0414\u043e\u0441\u0442\u0443\u043f\u043d\u043e \u0432 Google Play', '\u0414\u043e\u0441\u0442\u0443\u043f\u043d\u043e \u0432 Microsoft Store', '\u0414\u043e\u0441\u0442\u0443\u043f\u043d\u043e \u0432 \u0438\u043d\u0442\u0435\u0440\u043d\u0435\u0442\u0435']
	};
	const platforms = ['googleplay', 'microsoftstore', 'web'];
	const badges = [];
	document.querySelectorAll('.app-card[data-platforms]').forEach(card => {
		const available = card.dataset.platforms.split(/\s+/).filter(key => platforms.includes(key));
		if (!available.length) return;
		const group = document.createElement('div');
		group.className = 'app-platforms';
		for (const key of available) {
			const badge = document.createElement('span');
			badge.className = 'platform-badge';
			badge.tabIndex = 0;
			badge.setAttribute('role', 'img');
			const image = document.createElement('img');
			image.src = 'images/platforms/' + key + '.png';
			image.alt = '';
			image.width = image.height = 23;
			const tooltip = document.createElement('span');
			tooltip.className = 'badge-tooltip';
			tooltip.setAttribute('aria-hidden', 'true');
			badge.append(image, tooltip);
			group.append(badge);
			badges.push({ badge, tooltip, index: platforms.indexOf(key) });
		}
		card.append(group);
	});
	function translate() {
		const copy = descriptions[document.documentElement.lang] || descriptions.es;
		for (const { badge, tooltip, index } of badges) {
			badge.setAttribute('aria-label', copy[index]);
			tooltip.textContent = copy[index];
		}
	}
	translate();
	new MutationObserver(translate).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();

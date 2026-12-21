(function () {
	'use strict';
	const section = document.getElementById('highlights');
	if (!section) return;
	const cards = [];
	function close(card, returnFocus) {
		card.element.classList.remove('is-open');
		card.panel.inert = true;
		card.trigger.setAttribute('aria-expanded', 'false');
		card.trigger.tabIndex = 0;
		card.mode = null;
		if (returnFocus) card.trigger.focus({ preventScroll: true });
	}
	function open(card, mode) {
		cards.forEach(other => { if (other !== card) close(other, false); });
		card.mode = mode;
		card.element.classList.add('is-open');
		card.panel.inert = false;
		card.trigger.setAttribute('aria-expanded', 'true');
		card.trigger.tabIndex = -1;
	}
	section.querySelectorAll('.highlight').forEach((element, index) => {
		const heading = element.querySelector('h3');
		const panel = document.createElement('div');
		panel.className = 'content-card-panel';
		panel.id = 'content-card-panel-' + index;
		while (element.firstChild) panel.appendChild(element.firstChild);
		const trigger = document.createElement('button');
		trigger.type = 'button';
		trigger.className = 'content-card-trigger';
		trigger.textContent = heading.textContent;
		trigger.setAttribute('aria-controls', panel.id);
		trigger.setAttribute('aria-expanded', 'false');
		panel.inert = true;
		element.classList.add('content-card');
		element.append(panel, trigger);
		const card = { element, panel, trigger, mode: null };
		cards.push(card);
		trigger.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') open(card, 'hover'); });
		trigger.addEventListener('click', event => {
			open(card, event.detail === 0 ? 'focus' : event.pointerType === 'mouse' ? 'hover' : 'touch');
			if (event.detail === 0) panel.querySelector('a,button')?.focus({ preventScroll: true });
		});
		element.addEventListener('pointerleave', event => {
			if (event.pointerType === 'mouse' && card.mode === 'hover') close(card, false);
		});
		element.addEventListener('keydown', event => {
			if (event.key === 'Escape') { event.preventDefault(); close(card, true); }
			else if (event.key === 'Tab') card.mode = 'focus';
		});
		element.addEventListener('focusout', event => {
			if (element.contains(event.relatedTarget)) return;
			setTimeout(() => { if (!element.contains(document.activeElement) && card.mode === 'focus') close(card, false); }, 0);
		});
	});
	document.addEventListener('pointerdown', event => {
		cards.forEach(card => { if (!card.element.contains(event.target)) close(card, false); });
	});
	document.documentElement.dataset.contentCards = 'ready';
}());

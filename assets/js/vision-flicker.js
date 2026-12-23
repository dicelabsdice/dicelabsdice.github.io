(function () {
	'use strict';
	const section = document.getElementById('main');
	const header = section && section.querySelector('#features header');
	if (!header) return;
	const preference = matchMedia('(prefers-reduced-motion: reduce)');
	const timers = new Set();
	const flashes = [];
	const pairs = [...header.querySelectorAll('.vision-copy-pair')];
	const measuringContext = document.createElement('canvas').getContext('2d');
	function fitHeading(pair) {
		const alternate = pair.querySelector('h2.vision-alternate');
		if (!alternate || !measuringContext) return;
		const style = getComputedStyle(alternate);
		const text = alternate.textContent.toLocaleUpperCase(document.documentElement.lang);
		measuringContext.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
		const spacing = parseFloat(style.letterSpacing) || 0;
		const width = measuringContext.measureText(text).width + Math.max(0, Array.from(text).length - 1) * spacing;
		alternate.style.setProperty('--vision-glitch-scale', Math.min(1, Math.max(1, pair.clientWidth - 8) / Math.max(1, width)));
	}
	// CSS copies only the alternate text; never duplicate the destructible DOM.
	for (const pair of pairs) {
		const alternate = pair.querySelector('.vision-alternate');
		const syncGlitchText = () => { alternate.dataset.glitchText = alternate.textContent; fitHeading(pair); };
		syncGlitchText();
		new MutationObserver(syncGlitchText).observe(alternate, { childList: true, characterData: true, subtree: true });
	}
	const headingSize = new ResizeObserver(() => pairs.forEach(fitHeading));
	pairs.forEach(pair => headingSize.observe(pair));
	document.fonts.ready.then(() => pairs.forEach(fitHeading));
	let visible = false, initialPending = true, stopped = section.dataset.visionInteraction === 'active';
	const eligible = () => visible && !document.hidden && !preference.matches && !stopped;
	function clear() {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
		for (const animation of flashes) animation.cancel();
		flashes.length = 0;
		section.classList.remove('vision-flickering');
		for (const pair of pairs) pair.classList.remove('is-flickering');
	}
	function later(callback, delay) {
		const timer = setTimeout(() => { timers.delete(timer); if (eligible()) callback(); }, delay);
		timers.add(timer);
	}
	function wait() {
		section.dataset.visionFlicker = 'waiting';
		later(burst, 4500 + Math.random() * 3500);
	}
	function flickerPair(pair, index, duration, initial = false, delay = 0) {
		// Each line has its own voltage dips and one very brief original-text echo.
		// Most of the time stays fully bright so the alternate remains readable.
		const count = 16 + Math.floor(Math.random() * 4);
		const echo = Math.floor(count * (index ? .68 : .27));
		const pulses = Array.from({ length: count }, (_, i) => ({
			bright: 58 + Math.random() * 38,
			dim: 14 + Math.random() * 11,
			opacity: i % 5 === 2 ? .25 + Math.random() * .1 : .55 + Math.random() * .2
		}));
		const total = pulses.reduce((sum, pulse) => sum + pulse.bright + pulse.dim, 0);
		const frames = [{ offset: 0, opacity: 1, easing: 'steps(1, end)' }];
		const original = [{ offset: 0, opacity: 0, easing: 'steps(1, end)' }];
		let elapsed = 0;
		for (let i = 0; i < pulses.length; i++) {
			const pulse = pulses[i];
			elapsed += pulse.bright;
			frames.push({ offset: elapsed / total, opacity: i === echo ? 0 : pulse.opacity, easing: 'steps(1, end)' });
			original.push({ offset: elapsed / total, opacity: Number(i === echo), easing: 'steps(1, end)' });
			elapsed += pulse.dim;
			frames.push({ offset: i === pulses.length - 1 ? 1 : elapsed / total, opacity: 1, easing: 'steps(1, end)' });
			original.push({ offset: i === pulses.length - 1 ? 1 : elapsed / total, opacity: 0, easing: 'steps(1, end)' });
		}
		pair.classList.add('is-flickering');
		const animations = [
			pair.querySelector('.vision-alternate').animate(frames, { duration, delay, iterations: initial ? Infinity : 1, fill: 'both' }),
			pair.querySelector('[data-vision-primary]').animate(original, { duration, delay, iterations: initial ? Infinity : 1, fill: 'both' })
		];
		flashes.push(...animations);
		if (!initial) later(() => {
			for (const animation of animations) animation.cancel();
			pair.classList.remove('is-flickering');
		}, duration);
	}
	function initial() {
		section.dataset.visionFlicker = 'initial';
		section.classList.add('vision-flickering');
		pairs.forEach((pair, index) => {
			flickerPair(pair, index, (index ? 1740 : 1500) + Math.random() * 220, true, index ? 180 + Math.random() * 200 : 0);
		});
	}
	function burst() {
		section.dataset.visionFlicker = 'burst';
		section.classList.add('vision-flickering');
		let end = 0;
		pairs.forEach((pair, index) => {
			const delay = index ? 180 + Math.random() * 200 : 0;
			const duration = (index ? 1740 : 1500) + Math.random() * 220;
			end = Math.max(end, delay + duration);
			if (delay) later(() => flickerPair(pair, index, duration), delay);
			else flickerPair(pair, index, duration);
		});
		later(() => { clear(); wait(); }, end);
	}
	function firstSight() {
		initialPending = false;
		section.dataset.visionInitialSeen = 'true';
		clear(); burst();
	}
	function update() {
		clear();
		if (stopped) section.dataset.visionFlicker = 'disabled';
		else if (preference.matches) section.dataset.visionFlicker = 'reduced';
		else if (initialPending && !document.hidden) {
			const box = header.getBoundingClientRect();
			const viewed = Math.max(0, Math.min(innerHeight, box.bottom) - Math.max(0, box.top));
			if (visible && box.height > 0 && viewed / box.height >= .35) firstSight();
			else initial();
		}
		else if (eligible()) wait();
		else section.dataset.visionFlicker = 'paused';
	}
	section.addEventListener('vision:destructionstart', () => { stopped = true; update(); }, { once: true });
	new IntersectionObserver(entries => {
		const entry = entries[0], wasVisible = visible;
		visible = entry.isIntersecting;
		if (initialPending && entry.intersectionRatio >= .35 && !document.hidden && !preference.matches && !stopped) {
			// Start the same complete burst at its readable first frame on first sight.
			firstSight();
		} else if (wasVisible !== visible) update();
	}, { threshold: [0, .35] }).observe(header);
	document.addEventListener('visibilitychange', update);
	preference.addEventListener('change', update);
	update();
}());

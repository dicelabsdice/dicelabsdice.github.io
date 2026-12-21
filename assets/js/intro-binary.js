(function () {
	'use strict';
	var section = document.getElementById('intro');
	var canvas = document.getElementById('intro-binary-canvas');
	var slider = document.getElementById('intro-binary-scale');
	if (!section || !canvas || !slider) return;
	var background = canvas.parentElement;
	var title = section.querySelector(':scope > .title');
	var nextSection = section.nextElementSibling;
	var nextTitle = nextSection ? nextSection.querySelector(':scope > .title') : null;
	var tabHeight = 0;
	var ctx = canvas.getContext('2d');
	if (!ctx) return;
	var edgeShade = document.createElement('canvas');
	var edgeCtx = edgeShade.getContext('2d');
	var edgeSignature = '';

	// Original glyphs, spacing, drift and pulse timings from fondo binario.html.
	var zero = new Path2D('M10 0 H38 L48 10 V54 L38 64 H10 L0 54 V10 Z M18 14 H30 L32 18 V46 L30 50 H18 L16 46 V18 Z');
	var slash = new Path2D('M10 50 L34 10 L40 16 L16 56 Z');
	var one = new Path2D('M2 14 L18 0 H34 V50 H48 V64 H2 V50 H18 V20 L2 28 Z');
	var FADE_IN = 700, HOLD = 800, FADE_OUT = 700;
	var DURATION = FADE_IN + HOLD + FADE_OUT;
	var BASE = 34;
	// New minimum is the previous slider's 40th position, not 40% of a glyph.
	var MIN_FACTOR = 0.4 + (2 - 0.4) * (40 - 1) / (100 - 1), MAX_FACTOR = 2;
	var factor;
	var dw, dh, sx, sy, w = 0, h = 0;
	var columns = [], pulses = [];
	var pointer = { x: -9999, y: -9999 };
	var horizontalPhase = 0.19 + Math.random() * 0.23;
	var last = 0, nextPulse = 0, frameId = 0, visible = false;
	var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

	function newDigit() {
		return { value: Math.random() > 0.5 ? '1' : '0', hoverStart: -Infinity, wasHit: false };
	}

	function shadeEdges(contours) {
		var depth = Math.min(88, Math.max(56, w * 0.055));
		var signature = JSON.stringify([w, h, depth, contours]);
		if (signature === edgeSignature) return;
		edgeSignature = signature;
		edgeShade.width = Math.ceil(w);
		edgeShade.height = Math.ceil(h);
		var image = edgeCtx.createImageData(edgeShade.width, edgeShade.height);
		var pixels = image.data;
		var depthSquared = depth * depth;
		// Cache a distance-to-contour fade. Shared corners blend without internal seams.
		contours.forEach(function (points) {
			for (var i = 1; i < points.length; i++) {
				var a = points[i - 1], b = points[i];
				var vx = b[0] - a[0], vy = b[1] - a[1];
				var lengthSquared = vx * vx + vy * vy;
				if (!lengthSquared) continue;
				var minX = Math.max(0, Math.floor(Math.min(a[0], b[0]) - depth));
				var maxX = Math.min(edgeShade.width, Math.ceil(Math.max(a[0], b[0]) + depth));
				var minY = Math.max(0, Math.floor(Math.min(a[1], b[1]) - depth));
				var maxY = Math.min(edgeShade.height, Math.ceil(Math.max(a[1], b[1]) + depth));
				for (var y = minY; y < maxY; y++) {
					for (var x = minX; x < maxX; x++) {
						var along = Math.max(0, Math.min(1, ((x + 0.5 - a[0]) * vx + (y + 0.5 - a[1]) * vy) / lengthSquared));
						var dx = x + 0.5 - a[0] - along * vx;
						var dy = y + 0.5 - a[1] - along * vy;
						var distanceSquared = dx * dx + dy * dy;
						if (distanceSquared >= depthSquared) continue;
						var t = Math.sqrt(distanceSquared) / depth;
						var alpha = Math.round(255 * (1 - t * t * (3 - 2 * t)));
						var index = (y * edgeShade.width + x) * 4 + 3;
						pixels[index] = Math.max(pixels[index], alpha);
					}
				}
			}
		});
		edgeCtx.putImageData(image, 0, 0);
	}

	function resize() {
		var box = section.getBoundingClientRect();
		var tab = title ? title.getBoundingClientRect() : box;
		tabHeight = Math.max(0, box.top - tab.top);
		var left = Math.max(0, tab.left - box.left);
		var right = Math.min(box.width, tab.right - box.left);
		w = box.width; h = box.height + tabHeight;
		var topContour = [[0, tabHeight], [left, tabHeight], [left, 0], [right, 0], [right, tabHeight], [w, tabHeight]];
		var bottomContour = [[w, h]];
		if (nextTitle) {
			var nextTab = nextTitle.getBoundingClientRect();
			var notchTop = Math.max(tabHeight, nextTab.top - box.top + tabHeight);
			var notchLeft = Math.max(0, nextTab.left - box.left);
			var notchRight = Math.min(w, nextTab.right - box.left);
			if (notchTop < h && notchRight > notchLeft) {
				bottomContour.push([notchRight, h], [notchRight, notchTop], [notchLeft, notchTop], [notchLeft, h]);
			}
		}
		bottomContour.push([0, h]);
		// A single outline includes the raised title and excludes the following section's tab.
		background.style.top = -tabHeight + 'px';
		background.style.clipPath = 'polygon(' + topContour.concat(bottomContour).map(function (point) {
			return point[0] + 'px ' + point[1] + 'px';
		}).join(', ') + ')';
		shadeEdges([topContour, bottomContour]);
		var dpr = window.devicePixelRatio || 1;
		canvas.width = Math.round(w * dpr);
		canvas.height = Math.round(h * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		dw = 48 * factor; dh = 64 * factor;
		sx = 53 * factor; sy = 68 * factor;
		columns = Array.from({ length: Math.ceil(w / sx) + 2 }, function (_, i) {
			return {
				x: i * sx + sx * horizontalPhase - dw / 2,
				offset: Math.random() * sy,
				speed: (2 + Math.random() * 7) * (i % 2 === 0 ? 1 : -1),
				digits: Array.from({ length: Math.ceil(h / sy) + 4 }, newDigit)
			};
		});
		pulses = [];
		draw(performance.now(), 0);
	}

	function visibleDigits() {
		var result = [];
		columns.forEach(function (column) {
			column.digits.forEach(function (digit, j) {
				var y = (j - 1) * sy + column.offset;
				if (column.x + dw / 2 > 0 && column.x - dw / 2 < w && y + dh / 2 > 0 && y - dh / 2 < h) result.push(digit);
			});
		});
		return result;
	}

	function spawnPulse(now, digits) {
		var candidates = digits.filter(function (digit) {
			return !pulses.some(function (pulse) { return pulse.digit === digit; });
		});
		if (candidates.length) pulses.push({
			digit: candidates[Math.floor(Math.random() * candidates.length)],
			start: now, duration: DURATION, intensity: 22 + Math.random() * 12
		});
	}

	function envelope(t) {
		if (t < 0 || t >= DURATION) return 0;
		if (t < FADE_IN) return Math.pow(Math.sin(Math.PI * t / (2 * FADE_IN)), 2);
		if (t < FADE_IN + HOLD) return 1;
		return Math.pow(Math.cos(Math.PI * (t - FADE_IN - HOLD) / (2 * FADE_OUT)), 2);
	}

	function drawDigit(digit, x, y, now) {
		var hit = Math.abs(pointer.x - x) <= dw / 2 && Math.abs(pointer.y - y) <= dh / 2;
		if (hit && !digit.wasHit && now - digit.hoverStart >= DURATION) digit.hoverStart = now;
		digit.wasHit = hit;
		var ambient = 0;
		pulses.forEach(function (pulse) {
			if (pulse.digit === digit) ambient += envelope(now - pulse.start) * pulse.intensity;
		});
		var intensity = Math.max(ambient, envelope(now - digit.hoverStart) * 42);
		var shade = Math.round(BASE + intensity);
		ctx.save();
		ctx.translate(x - dw / 2, y - dh / 2);
		ctx.scale(factor, factor);
		ctx.fillStyle = 'rgb(' + shade + ',' + shade + ',' + shade + ')';
		if (digit.value === '0') {
			ctx.fill(zero, 'evenodd');
			ctx.fill(slash);
		} else ctx.fill(one);
		ctx.restore();
	}

	function draw(now, dt) {
		ctx.clearRect(0, 0, w, h);
		columns.forEach(function (column) {
			column.offset += column.speed * dt;
			while (column.offset >= sy) {
				column.offset -= sy; column.digits.pop(); column.digits.unshift(newDigit());
			}
			while (column.offset < 0) {
				column.offset += sy; column.digits.shift(); column.digits.push(newDigit());
			}
		});
		var digits = visibleDigits();
		var digitSet = new Set(digits);
		pulses = pulses.filter(function (pulse) { return now - pulse.start < pulse.duration && digitSet.has(pulse.digit); });
		if (!reducedMotion.matches && (now >= nextPulse || pulses.length === 0)) {
			if (pulses.length < 3) spawnPulse(now, digits);
			nextPulse = now + 650 + Math.random() * 160;
		}
		columns.forEach(function (column) {
			column.digits.forEach(function (digit, j) { drawDigit(digit, column.x, (j - 1) * sy + column.offset, now); });
		});
		ctx.drawImage(edgeShade, 0, 0, w, h);
	}

	function frame(now) {
		draw(now, Math.min((now - last) / 1000, 0.05));
		last = now;
		frameId = window.requestAnimationFrame(frame);
	}

	// Do not spend frames animating a section that is outside the viewport or a hidden tab.
	function updatePlayback() {
		window.cancelAnimationFrame(frameId);
		frameId = 0;
		if (visible && !document.hidden && !reducedMotion.matches) {
			last = performance.now();
			frameId = window.requestAnimationFrame(frame);
		}
	}

	function applyScale() {
		var value = Math.max(Number(slider.min), Math.min(Number(slider.max), Number(slider.value)));
		var progress = (value - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
		// Keep the full-width 1-100 control, but discard the old positions below 40.
		factor = MIN_FACTOR + (MAX_FACTOR - MIN_FACTOR) * progress;
		slider.style.setProperty('--binary-scale-progress', progress * 100 + '%');
	}
	slider.addEventListener('input', function () {
		applyScale();
		resize();
	});
	section.addEventListener('pointermove', function (event) {
		var box = section.getBoundingClientRect();
		pointer = { x: event.clientX - box.left, y: event.clientY - box.top + tabHeight };
	}, { passive: true });
	section.addEventListener('pointerleave', function () { pointer = { x: -9999, y: -9999 }; });

	function labelSlider() {
		var labels = {
			es: 'Tama\u00f1o de los d\u00edgitos', en: 'Digit size', fr: 'Taille des chiffres',
			de: 'Zifferngr\u00f6\u00dfe', ru: '\u0420\u0430\u0437\u043c\u0435\u0440 \u0446\u0438\u0444\u0440'
		};
		slider.setAttribute('aria-label', labels[document.documentElement.lang] || labels.es);
	}
	labelSlider();
	new MutationObserver(labelSlider).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
	applyScale();
	resize();
	var resizeObserver = new ResizeObserver(resize);
	resizeObserver.observe(section);
	if (title) resizeObserver.observe(title);
	if (nextTitle) resizeObserver.observe(nextTitle);
	new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; updatePlayback(); }).observe(background);
	document.addEventListener('visibilitychange', updatePlayback);
	reducedMotion.addEventListener('change', updatePlayback);
}());

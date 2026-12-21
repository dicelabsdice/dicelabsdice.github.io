(function () {
	'use strict';
	const section = document.getElementById('main');
	if (!section || !window.DiceSectionContour) return;
	const createLayer = name => {
		const layer = document.createElement('div');
		layer.className = 'section-effect-layer ' + name;
		layer.setAttribute('aria-hidden', 'true');
		const canvas = document.createElement('canvas');
		layer.appendChild(canvas);
		section.prepend(layer);
		return { layer, canvas, ctx: canvas.getContext('2d') };
	};
	const dots = createLayer('vision-dots-layer');
	const debris = createLayer('vision-debris-layer');
	const reset = document.createElement('button');
	reset.type = 'button';
	reset.className = 'vision-reset';
	reset.textContent = '\u21bb';
	section.appendChild(reset);
	let w = 0, h = 0, points = [], bodies = [], shards = [], geometry, ready = false, resolution = 1;
	const mouse = { x: 0, y: 0, active: false, pressed: false };
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	let previous = null, gestureId = null, visible = false, frameId = 0, last = performance.now();
	let tapGesture = null;
	const contour = DiceSectionContour.mount(section, [dots.layer, debris.layer], next => {
		geometry = next;
		section.style.setProperty('--vision-next-tab-height', (next.notch ? next.height - next.notch.top : 0) + 'px');
		if (w === next.width && h === next.height) return;
		w = next.width; h = next.height;
		// Bound backing stores to avoid oversized GPU surfaces on high-DPI screens.
		const dpr = resolution = Math.min(2, devicePixelRatio || 1, Math.sqrt(4000000 / Math.max(1, w * h)));
		for (const item of [dots, debris]) {
			item.canvas.width = Math.round(w * dpr);
			item.canvas.height = Math.round(h * dpr);
			item.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		}
		points = [];
		for (let y = (h % 47) / 2 - 47; y < h + 47; y += 47) {
			for (let x = (w % 47) / 2 - 47; x < w + 47; x += 47) points.push({ ox: x, oy: y, x, y });
		}
		bodies = []; shards = [];
		if (ready) restore();
		paintDots(0);
	});

	function prepareText() {
		const groups = section.querySelectorAll(':scope > .title, #features header h2:not(.vision-alternate), #features header p:not(.vision-alternate), .feature-list h3, .feature-list p');
		for (const group of groups) {
			group.dataset.visionBreakable = '';
			const walker = document.createTreeWalker(group, NodeFilter.SHOW_TEXT, {
				acceptNode: node => node.parentElement.closest('.vision-piece') || !node.nodeValue.trim()
					? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
			});
			const nodes = [];
			while (walker.nextNode()) nodes.push(walker.currentNode);
			for (const node of nodes) {
				const fragment = document.createDocumentFragment();
				for (const word of node.nodeValue.split(/(\s+)/)) {
					if (!word.trim()) { fragment.appendChild(document.createTextNode(word)); continue; }
					const wrapper = document.createElement('span');
					wrapper.className = 'vision-word';
					for (const char of Array.from(word)) {
						const span = document.createElement('span');
						span.className = 'vision-piece'; span.textContent = char;
						wrapper.appendChild(span);
					}
					fragment.appendChild(wrapper);
				}
				node.replaceWith(fragment);
			}
		}
	}
	prepareText();
	const icons = Array.from(section.querySelectorAll('.feature-list h3.icon'));
	const original = section.querySelector(':scope > .container > .image.featured img');
	let photo = null, pc = null;
	const removed = new Set();
	if (original) {
		photo = document.createElement('canvas');
		photo.className = 'vision-photo';
		photo.setAttribute('aria-hidden', 'true');
		original.parentElement.appendChild(photo);
		pc = photo.getContext('2d');
		if (original.complete && original.naturalWidth) restorePhoto();
		else original.addEventListener('load', restorePhoto);
	}
	function restorePhoto() {
		if (!photo || !original.naturalWidth) return;
		if (pc.isContextLost && pc.isContextLost()) { original.style.opacity = '1'; photo.style.visibility = 'hidden'; return; }
		const box = original.getBoundingClientRect();
		const width = Math.min(original.naturalWidth, Math.max(1, box.width) * Math.min(2, devicePixelRatio || 1), Math.sqrt(2000000 * original.naturalWidth / original.naturalHeight));
		photo.width = Math.max(1, Math.round(width));
		photo.height = Math.max(1, Math.round(photo.width * original.naturalHeight / original.naturalWidth));
		try { pc.drawImage(original, 0, 0, photo.width, photo.height); }
		catch (_) { original.style.opacity = '1'; photo.style.visibility = 'hidden'; return; }
		original.style.opacity = '0';
		photo.style.visibility = '';
		removed.clear();
	}
	function fragments(body, count = 9) {
		if (reduced.matches) return;
		for (let i = 0; i < count; i++) {
			const angle = Math.random() * Math.PI * 2, speed = 35 + Math.random() * 130;
			shards.push({ x: body.x, y: body.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 45,
				size: 1 + Math.random() * Math.max(2, body.size * .13), angle: Math.random() * 6,
				spin: (Math.random() - .5) * 12, life: 1.3 + Math.random(), color: body.color });
		}
	}
	function launch(body, hitX) {
		if (reduced.matches) return;
		bodies.push(Object.assign({ vx: (body.x - hitX) * 5 + (Math.random() - .5) * 150,
			vy: -90 - Math.random() * 130, angle: 0, spin: (Math.random() - .5) * 9, bounces: 0, age: 0 }, body));
		fragments(body, 4);
		if (bodies.length > 600) bodies.splice(0, bodies.length - 600);
		if (shards.length > 2000) shards.splice(0, shards.length - 2000);
	}
	function detach(piece, hitX) {
		if (!piece || piece.classList.contains('gone')) return;
		announceDestruction();
		const box = piece.getBoundingClientRect(), style = getComputedStyle(piece);
		const point = contour.point(box.left + box.width / 2, box.top + box.height / 2);
		const size = parseFloat(style.fontSize);
		launch({ x: point.x, y: point.y, size, font: `${style.fontWeight} ${size}px ${style.fontFamily}`,
			text: piece.textContent, color: style.color }, hitX);
		piece.classList.add('gone');
	}
	function breakIcon(cx, cy) {
		for (const heading of icons) {
			if (heading.hasAttribute('data-vision-icon-gone')) continue;
			const style = getComputedStyle(heading, '::before');
			const box = heading.getBoundingClientRect();
			const matrix = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform);
			const size = parseFloat(style.width), top = box.top + parseFloat(style.top || 0) + matrix.m42;
			const left = box.left + parseFloat(style.left || 0) + matrix.m41;
			if (cx < left || cx > left + size || cy < top || cy > top + parseFloat(style.height)) continue;
			announceDestruction();
			const image = document.createElement('canvas'); image.width = image.height = Math.ceil(size * 2);
			const context = image.getContext('2d'); context.scale(2, 2);
			context.fillStyle = style.backgroundColor;
			context.beginPath(); context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); context.fill();
			context.fillStyle = style.color; context.textAlign = 'center'; context.textBaseline = 'middle';
			context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
			context.fillText(style.content.slice(1, -1), size / 2, size / 2);
			const point = contour.point(left + size / 2, top + size / 2);
			launch({ x: point.x, y: point.y, size, image, color: style.color }, contour.point(cx, cy).x);
			heading.setAttribute('data-vision-icon-gone', '');
			return true;
		}
		return false;
	}
	function breakPhoto(cx, cy) {
		if (!photo || !photo.width || !original.naturalWidth) return false;
		const box = photo.getBoundingClientRect();
		if (cx < box.left || cx >= box.right || cy < box.top || cy >= box.bottom) return false;
		announceDestruction();
		const scale = photo.width / box.width, step = Math.max(1, Math.round(photo.width / 31.25));
		const px = (cx - box.left) * scale, py = (cy - box.top) * photo.height / box.height;
		for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
			const x = (Math.floor(px / step) + i) * step, y = (Math.floor(py / step) + j) * step;
			if (x < 0 || y < 0 || x >= photo.width || y >= photo.height || (i && j && Math.random() < .6)) continue;
			const key = x + ',' + y; if (removed.has(key)) continue; removed.add(key);
			const tw = Math.min(step, photo.width - x), th = Math.min(step, photo.height - y);
			const tile = document.createElement('canvas'); tile.width = tw; tile.height = th;
			tile.getContext('2d').drawImage(photo, x, y, tw, th, 0, 0, tw, th);
			pc.clearRect(x, y, tw, th);
			const point = contour.point(box.left + (x + tw / 2) / scale, box.top + (y + th / 2) / scale);
			const hit = contour.point(cx, cy);
			launch({ x: point.x, y: point.y, vx: (point.x - hit.x) * 6 + (Math.random() - .5) * 100,
				vy: -60 - Math.random() * 120, spin: (Math.random() - .5) * 12, size: tw / scale, image: tile, color: '#fff' }, hit.x);
		}
		return true;
	}
	function announceDestruction() {
		if (section.dataset.visionInteraction === 'active') return;
		section.dataset.visionInteraction = 'active';
		section.dispatchEvent(new CustomEvent('vision:destructionstart'));
	}
	function destroyAt(cx, cy) {
		if (breakPhoto(cx, cy) || breakIcon(cx, cy)) return;
		const piece = document.elementFromPoint(cx, cy)?.closest('.vision-piece');
		if (!piece || !section.contains(piece) || piece.classList.contains('gone')) return;
		const primary = piece.closest('[data-vision-primary]');
		if (primary && Number(getComputedStyle(primary).opacity) < .1) return;
		const hitX = contour.point(cx, cy).x;
		const group = piece.closest('[data-vision-breakable]');
		const pieces = Array.from(group.querySelectorAll('.vision-piece'));
		const index = pieces.indexOf(piece);
		detach(piece, hitX);
		const neighbors = [pieces[index - 1], pieces[index + 1]].filter(p => p && !p.classList.contains('gone'));
		if (neighbors.length) {
			const n = Math.floor(Math.random() * neighbors.length); detach(neighbors[n], hitX);
			if (neighbors.length > 1 && Math.random() < .65) detach(neighbors[1 - n], hitX);
		}
	}
	function release() {
		const id = gestureId;
		gestureId = null; tapGesture = null; mouse.pressed = false; previous = null;
		if (id !== null && section.hasPointerCapture(id)) section.releasePointerCapture(id);
	}
	function move(event) {
		const point = contour.point(event.clientX, event.clientY);
		mouse.x = point.x; mouse.y = point.y; mouse.active = true;
		if (tapGesture && event.pointerId === tapGesture.id) {
			if (Math.hypot(event.clientX - tapGesture.x, event.clientY - tapGesture.y) > 10) tapGesture.cancelled = true;
			return;
		}
		if (event.pointerType === 'mouse' && !(event.buttons & 1)) release();
		if (!mouse.pressed) return;
		if (event.pointerId !== gestureId) return;
		const from = previous || { x: event.clientX, y: event.clientY };
		const dx = event.clientX - from.x, dy = event.clientY - from.y;
		const steps = Math.min(128, Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3)));
		for (let i = 1; i <= steps; i++) destroyAt(from.x + dx * i / steps, from.y + dy * i / steps);
		previous = { x: event.clientX, y: event.clientY };
	}
	section.addEventListener('pointerdown', event => {
		if (event.isPrimary === false) { release(); return; }
		if (event.button !== 0 || event.target.closest('a,button,input,textarea,select')) return;
		if (gestureId !== null) return;
		const piece = event.target.closest('.vision-piece');
		const primary = piece && piece.closest('[data-vision-primary]');
		if (primary && Number(getComputedStyle(primary).opacity) < .1) return;
		if (!piece && !event.target.closest('.vision-photo,.feature-list h3.icon')) return;
		if (event.pointerType === 'touch' || event.pointerType === 'pen') {
			// Wait for a stationary tap; never capture or cancel native touch scrolling.
			tapGesture = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now(), cancelled: false };
			return;
		}
		event.preventDefault(); mouse.pressed = true;
		gestureId = event.pointerId;
		section.setPointerCapture(event.pointerId);
		previous = { x: event.clientX, y: event.clientY };
		move(event); destroyAt(event.clientX, event.clientY);
	});
	section.addEventListener('pointermove', move);
	window.addEventListener('pointerup', event => {
		const tap = tapGesture;
		if (tap && event.pointerId !== tap.id) return;
		if (tap && !tap.cancelled && performance.now() - tap.time <= 600
			&& Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 10) destroyAt(event.clientX, event.clientY);
		release();
	});
	section.addEventListener('pointercancel', () => { release(); mouse.active = false; });
	section.addEventListener('lostpointercapture', release);
	section.addEventListener('pointerleave', () => { mouse.active = false; release(); });
	window.addEventListener('blur', () => { mouse.active = false; release(); });
	window.addEventListener('scroll', release, { passive: true });
	window.addEventListener('wheel', release, { passive: true });
	function restore() {
		bodies = []; shards = []; release(); restorePhoto();
		section.querySelectorAll('.vision-piece.gone').forEach(piece => piece.classList.remove('gone'));
		icons.forEach(heading => heading.removeAttribute('data-vision-icon-gone'));
		debris.ctx.clearRect(0, 0, w, h);
	}
	reset.addEventListener('click', restore);
	function updateLanguage() {
		const labels = { es: 'Reconstruir secci\u00f3n', en: 'Rebuild section', fr: 'Reconstruire la section', de: 'Abschnitt wiederherstellen',
			ru: '\u0412\u043e\u0441\u0441\u0442\u0430\u043d\u043e\u0432\u0438\u0442\u044c \u0440\u0430\u0437\u0434\u0435\u043b' };
		const label = labels[document.documentElement.lang] || labels.es;
		reset.setAttribute('aria-label', label); reset.title = label;
		prepareText(); restore(); contour.resize();
	}
	new MutationObserver(updateLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-theme'] });
	ready = true;
	updateLanguage();
	for (const item of [dots, debris, { canvas: photo, ctx: pc }].filter(item => item.canvas)) {
		item.canvas.addEventListener('contextlost', () => {
			release(); cancelAnimationFrame(frameId);
			section.dataset.visionRenderState = 'recovering';
			dots.layer.classList.add('is-unavailable');
			if (original) original.style.opacity = '1';
			if (photo) photo.style.visibility = 'hidden';
			restore();
		});
		item.canvas.addEventListener('contextrestored', () => {
			for (const surface of [dots, debris]) surface.ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
			dots.layer.classList.remove('is-unavailable');
			section.dataset.visionRenderState = 'ready';
			restore(); playback();
		});
	}

	function paintDots(dt) {
		const ctx = dots.ctx; ctx.clearRect(0, 0, w, h);
		if (ctx.isContextLost && ctx.isContextLost()) return;
		for (const p of points) {
			let tx = p.ox, ty = p.oy;
			if (mouse.active && !reduced.matches) {
				const dx = p.ox - mouse.x, dy = p.oy - mouse.y, distance = Math.hypot(dx, dy);
				if (distance < 345) {
					const force = Math.pow(1 - distance / 345, 1.6) * 47;
					tx += Math.cos(Math.atan2(dy, dx)) * force; ty += Math.sin(Math.atan2(dy, dx)) * force;
				}
			}
			const ease = 1 - Math.exp(-7 * dt);
			p.x += (tx - p.x) * ease; p.y += (ty - p.y) * ease;
			const ratio = Math.min(1, Math.hypot(p.x - p.ox, p.y - p.oy) / 47);
			ctx.fillStyle = `rgba(255,255,255,${.06 + .27 * ratio})`;
			ctx.beginPath(); ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2); ctx.fill();
		}
	}
	function floorAt(x, radius) {
		const notch = geometry.notch;
		return notch && x + radius > notch.left && x - radius < notch.right ? notch.top : h;
	}
	function frame(now) {
		const dt = Math.min(.035, (now - last) / 1000); last = now;
		paintDots(dt);
		const fx = debris.ctx; fx.clearRect(0, 0, w, h);
		for (const b of bodies) {
			b.age += dt; b.vy += 650 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.angle += b.spin * dt;
			const half = b.size / 2;
			const left = b.y < geometry.raised ? geometry.left : 0;
			const right = b.y < geometry.raised ? geometry.right : w;
			if (b.x < left + half || b.x > right - half) {
				b.vx *= -.65; b.x = Math.max(left + half, Math.min(right - half, b.x));
			}
			const floor = floorAt(b.x, half);
			if (b.y > floor - b.size * .45 && b.vy > 0) {
				b.y = floor - b.size * .45; b.vy *= -.38; b.vx *= .7; b.spin *= .7; b.bounces++;
				if (b.bounces >= 2) { fragments(b, 12); b.dead = true; }
			}
			if (b.dead) continue;
			fx.save(); fx.translate(b.x, b.y); fx.rotate(b.angle); fx.fillStyle = b.color;
			try {
				if (b.image) fx.drawImage(b.image, -half, -half, b.size, b.size);
				else { fx.font = b.font; fx.textAlign = 'center'; fx.textBaseline = 'middle'; fx.fillText(b.text, 0, 0); }
			} catch (_) { b.dead = true; }
			finally { fx.restore(); }
		}
		bodies = bodies.filter(b => !b.dead && b.age < 8);
		for (const p of shards) {
			p.life -= dt; p.vy += 480 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt;
			const floor = floorAt(p.x, p.size);
			if (p.y > floor - p.size && p.vy > 0) { p.y = floor - p.size; p.vy *= -.28; p.vx *= .8; }
			fx.save(); fx.globalAlpha = Math.max(0, Math.min(1, p.life / .6));
			fx.translate(p.x, p.y); fx.rotate(p.angle); fx.fillStyle = p.color || '#fff'; fx.beginPath();
			fx.moveTo(-p.size / 2, -p.size / 2); fx.lineTo(p.size / 2, 0); fx.lineTo(-p.size * .2, p.size / 2); fx.closePath(); fx.fill(); fx.restore();
		}
		shards = shards.filter(p => p.life > 0);
		frameId = requestAnimationFrame(frame);
	}
	function playback() {
		cancelAnimationFrame(frameId);
		if (visible && !document.hidden && !reduced.matches) { last = performance.now(); frameId = requestAnimationFrame(frame); }
		else paintDots(0);
	}
	new IntersectionObserver(entries => { visible = entries[0].isIntersecting; playback(); }).observe(dots.layer);
	document.addEventListener('visibilitychange', () => { release(); mouse.active = false; playback(); });
	reduced.addEventListener('change', () => { restore(); playback(); });
}());

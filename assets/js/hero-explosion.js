(function () {
	'use strict';
	const root = document.documentElement;
	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	const random = (min, max) => min + Math.random() * (max - min);
	const easing = 'cubic-bezier(.14,.75,.18,1)';
	const svgNS = 'http://www.w3.org/2000/svg';
	const maxDuration = 30000;
	const titleCrossingLimit = maxDuration * .3;
	const titleClearance = 35;
	const escapingShapeRatio = .45;

	function artwork(kind, hollow) {
		if (kind === 'digit') return null;
		const svg = document.createElementNS(svgNS, 'svg');
		svg.setAttribute('viewBox', '0 0 100 100');
		svg.setAttribute('preserveAspectRatio', 'none');
		const shape = document.createElementNS(svgNS, kind === 'outline' ? 'rect' : 'polygon');
		if (kind === 'outline') {
			for (const [name, value] of Object.entries({ x: 7, y: 7, width: 86, height: 86, fill: 'none', stroke: 'white', 'stroke-width': 8 })) shape.setAttribute(name, value);
		} else {
			shape.setAttribute('fill', 'white');
			shape.setAttribute('points', { square: '0,0 100,0 100,100 0,100', rhombus: '20,0 100,12 80,100 0,88',
				triangle: '0,100 35,0 100,72', shard: '0,38 100,0 75,65 10,100', needle: '0,0 100,0 0,100' }[kind]);
			if (kind === 'needle' && hollow) {
				for (const [name, value] of Object.entries({ fill: 'none', stroke: 'white', 'stroke-width': .65, 'vector-effect': 'non-scaling-stroke' })) shape.setAttribute(name, value);
			}
		}
		svg.appendChild(shape);
		return svg;
	}

	function epicenter(header) {
		const scene = header.querySelector('.banner-hero-scene').getBoundingClientRect();
		const dice = [...header.querySelectorAll('.banner-hero-plane > .banner-hero-die')].map(el => el.getBoundingClientRect());
		const x = dice.reduce((sum, box) => sum + box.left + box.width / 2, 0) / dice.length;
		const y = dice.reduce((sum, box) => sum + box.top + box.height / 2, 0) / dice.length;
		return { scene, x, y, u: (x - scene.left) / scene.width, v: (y - scene.top) / scene.height };
	}

	function extraTarget(index, count, center) {
		// An additive fan, independent of the original destination sampler. Never aim left.
		const angle = -1.35 + index * 2.7 / (count - 1) + random(-.08, .08);
		const dx = Math.cos(angle), dy = Math.sin(angle);
		const edge = Math.min((.98 - center.u) / dx, dy < 0 ? (.02 - center.v) / dy : (.98 - center.v) / dy);
		const distance = Math.max(.02, edge) * random(.65, .98);
		return { x: center.u + dx * distance, y: center.v + dy * distance };
	}

	function prelude(header) {
		const center = epicenter(header), layer = document.createElement('div');
		layer.className = 'hero-prelude'; layer.setAttribute('aria-hidden','true');
		const crack = document.createElementNS(svgNS,'svg');
		crack.classList.add('hero-prelude-crack'); crack.setAttribute('viewBox','-80 -65 160 130');
		crack.style.left = center.u*100+'%'; crack.style.top = center.v*100+'%';
		for (const [d,width] of [['M-53 -47 L-30 -29 -34 -18 -8 -8 0 0 14 12 11 27 36 39 47 57',1.7],
			['M0 0 L18 -13 15 -27 38 -40 M-8 -8 L-23 5 -42 1 -62 12 M14 12 L31 9 50 23',1],
			['M-30 -29 L-15 -38 -18 -53 M11 27 L-5 33 -9 48 M38 -40 L55 -38',.7]]) {
			const path = document.createElementNS(svgNS,'path'); path.setAttribute('d',d); path.setAttribute('stroke-width',width); crack.appendChild(path);
		}
		layer.appendChild(crack);
		for (const [x,y] of [[-8,-4],[12,0],[-1,6]]) {
			const dust = document.createElement('span'); dust.className='hero-prelude-dust';
			dust.style.left='calc('+center.u*100+'% + '+x+'px)'; dust.style.top='calc('+center.v*100+'% + '+y+'px)'; layer.appendChild(dust);
		}
		header.querySelector('.banner-hero-scene').appendChild(layer);
		const timer = setTimeout(() => { layer.dataset.cracked='true'; },475);
		return () => { clearTimeout(timer); layer.remove(); };
	}

	function safeDestination(record, sceneBox, titleBox) {
		const unit = Math.max(sceneBox.width / 1672, sceneBox.height / 941);
		const needle = record.node.dataset.kind === 'needle';
		const originX = record.originX * sceneBox.width, originY = record.originY * sceneBox.height;
		let x = record.targetX * sceneBox.width, y = record.targetY * sceneBox.height;
		const dx = x - originX, dy = y - originY;
		if (needle) {
			// The acute vertex is at the upper-right, not the center of the short edge.
			record.angle = record.startAngle = (Math.atan2(-dy, -dx) + Math.atan2(record.height, record.width)) * 180 / Math.PI;
			record.start = 'translate(-50%, -50%) rotate(' + record.angle + 'deg) scale(1)';
		}
		const angle = record.angle * Math.PI / 180;
		const width = record.width * unit * record.scale, height = record.height * unit * record.scale;
		// Rotated/scaled bounding boxes protect the full shape, not just its center.
		const halfX = (Math.abs(Math.cos(angle)) * width + Math.abs(Math.sin(angle)) * height) / 2 + 2;
		const halfY = (Math.abs(Math.sin(angle)) * width + Math.abs(Math.cos(angle)) * height) / 2 + 2;
		if (record.escape) {
			// Extend the sampled ray until the whole rotated shape clears the scene.
			const padding = titleClearance + 8;
			const exitX = dx > 0 ? (sceneBox.width + halfX + padding - originX) / dx : dx < 0 ? (-halfX - padding - originX) / dx : Infinity;
			const exitY = dy > 0 ? (sceneBox.height + halfY + padding - originY) / dy : dy < 0 ? (-halfY - padding - originY) / dy : Infinity;
			const distance = Math.min(exitX, exitY);
			x = originX + dx * distance; y = originY + dy * distance;
		}
		const left = titleBox.left - sceneBox.left - titleClearance, right = titleBox.right - sceneBox.left + titleClearance;
		const top = titleBox.top - sceneBox.top - titleClearance, bottom = titleBox.bottom - sceneBox.top + titleClearance;
		if (x + halfX > left && x - halfX < right && y + halfY > top && y - halfY < bottom) {
			if (needle) {
				// Keep its straight radial path when clearing the title, so the tip never turns.
				const length = Math.hypot(dx, dy) || 1, ux = dx / length || (dy ? 0 : 1), uy = dy / length;
				const exitX = ux > 0 ? (right + halfX - x) / ux : ux < 0 ? (left - halfX - x) / ux : Infinity;
				const exitY = uy > 0 ? (bottom + halfY - y) / uy : uy < 0 ? (top - halfY - y) / uy : Infinity;
				const exit = Math.min(exitX, exitY) + 2;
				x += ux * exit; y += uy * exit;
			} else {
				const candidates = [{ x: left - halfX, y }, { x: right + halfX, y }, { x, y: top - halfY }, { x, y: bottom + halfY }];
				const inside = candidates.filter(p => p.x - halfX >= 0 && p.x + halfX <= sceneBox.width && p.y - halfY >= 0 && p.y + halfY <= sceneBox.height);
				const nearest = (inside.length ? inside : candidates).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
				x = nearest.x; y = nearest.y;
			}
		}
		record.endX = x; record.endY = y;
		return 'translate(calc(-50% + ' + (x / sceneBox.width - record.originX) * 100 + 'cqw), calc(-50% + '
			+ (y / sceneBox.height - record.originY) * 100 + 'cqh)) rotate(' + record.angle + 'deg) scale(' + record.scale + ')';
	}

	function limitTitleCrossing(record, sceneBox, titleBox) {
		const unit = Math.max(sceneBox.width / 1672, sceneBox.height / 941);
		const width = record.width * unit, height = record.height * unit;
		const startX = record.originX * sceneBox.width, startY = record.originY * sceneBox.height;
		const left = titleBox.left - sceneBox.left - titleClearance, right = titleBox.right - sceneBox.left + titleClearance;
		const top = titleBox.top - sceneBox.top - titleClearance, bottom = titleBox.bottom - sceneBox.top + titleClearance;
		const spin = (record.angle - record.startAngle) * Math.PI / 180;
		const steps = Math.max(32, Math.ceil(Math.abs(spin) / (Math.PI / 60)));
		let crosses = false;
		// Sweep bounded rotation/scale intervals once, not per frame. The padding covers
		// every intermediate orientation, including the tips of long glass triangles.
		for (let i = 0; i < steps; i++) {
			const a = i / steps, b = (i + 1) / steps;
			const angle = record.startAngle * Math.PI / 180 + spin * (a + b) / 2;
			const scale = 1 + (record.scale - 1) * b;
			const padding = Math.hypot(width, height) / 2 * Math.abs(spin) / (2 * steps);
			const halfX = ((Math.abs(Math.cos(angle)) * width + Math.abs(Math.sin(angle)) * height) / 2 + padding) * scale + 2;
			const halfY = ((Math.abs(Math.sin(angle)) * width + Math.abs(Math.cos(angle)) * height) / 2 + padding) * scale + 2;
			const x1 = startX + (record.endX - startX) * a, x2 = startX + (record.endX - startX) * b;
			const y1 = startY + (record.endY - startY) * a, y2 = startY + (record.endY - startY) * b;
			if (Math.max(x1, x2) + halfX >= left && Math.min(x1, x2) - halfX <= right &&
				Math.max(y1, y2) + halfY >= top && Math.min(y1, y2) - halfY <= bottom) {
				crosses = true; break;
			}
		}
		if (crosses) record.duration = Math.min(record.duration, titleCrossingLimit);
		record.node.dataset.crossesTitle = String(crosses);
		record.node.dataset.duration = record.duration;
	}

	function burst(header, center) {
		const scene = header.querySelector('.banner-hero-scene');
		const layer = document.createElement('div');
		layer.className = 'hero-explosion-fragments';
		layer.setAttribute('aria-hidden', 'true');
		scene.appendChild(layer);
		const active = new Set();
		const timers = new Set();
		const records = [];
		const roll = header.querySelector('.banner-hero-die-left .banner-hero-die-motion');
		let destinationObserver = null, fadeFrame = 0, floating = null;
		let flash = null, particlesStarted = false, canceled = false;
		function updateDestinations() {
			const sceneBox = scene.getBoundingClientRect();
			const titleBox = header.querySelector('.banner-hero-logo').getBoundingClientRect();
			for (const record of records) {
				if (record.detached) continue;
				record.finish = safeDestination(record, sceneBox, titleBox);
				limitTitleCrossing(record, sceneBox, titleBox);
				if (record.animation) {
					record.animation.effect.setKeyframes([{ transform: record.start }, { transform: record.finish }]);
					if (record.animation.effect.getTiming().duration !== record.duration) record.animation.effect.updateTiming({ duration: record.duration });
				}
				else record.node.style.transform = record.finish;
			}
			if (floating) floating.reflow();
		}
		function settled() {
			if (!particlesStarted || active.size || flash) return;
			root.dataset.explosionStage = 'settled';
			motion.removeEventListener('change', reduce);
			document.removeEventListener('keydown', dismiss);
		}
		function track(animation, finish) {
			active.add(animation);
			animation.finished.then(() => {
				finish();
				animation.cancel();
				active.delete(animation);
				settled();
			}, () => { active.delete(animation); settled(); });
		}
		function stop() {
			canceled = true;
			for (const timer of timers) clearTimeout(timer);
			timers.clear();
			cancelAnimationFrame(fadeFrame);
			roll.removeEventListener('animationstart', onRoll);
			if (destinationObserver) destinationObserver.disconnect();
			if (floating) floating.dispose();
			for (const animation of active) animation.cancel();
			active.clear();
			if (flash) flash.remove();
			flash = null;
			layer.remove();
			particlesStarted = true;
			settled();
		}
		function reduce() { if (motion.matches) stop(); }
		function dismiss(event) { if (event.key === 'Escape') stop(); }
		motion.addEventListener('change', reduce);
		document.addEventListener('keydown', dismiss);

		flash = document.createElement('div');
		flash.className = 'hero-explosion-flash';
		flash.setAttribute('aria-hidden', 'true');
		flash.style.setProperty('--flash-x', center.x + 'px');
		flash.style.setProperty('--flash-y', center.y + 'px');
		const glow = document.createElement('div');
		glow.className = 'hero-explosion-glow';
		flash.appendChild(glow);
		document.body.appendChild(flash);
		track(glow.animate([
			{ transform: 'translate(-50%, -50%) scale(.12)', opacity: 1 },
			{ transform: 'translate(-50%, -50%) scale(2.4)', opacity: 0 }
		], { duration: 2200, easing: 'cubic-bezier(.12,.7,.2,1)', fill: 'both' }), () => glow.remove());
		flash.dataset.state = 'solid';

		function onRoll(event) { if (event.animationName === 'hero-left-roll') launch(); }
		function launch() {
			if (canceled || particlesStarted) return;
			for (const timer of timers) clearTimeout(timer);
			timers.clear();
			roll.removeEventListener('animationstart', onRoll);
			particlesStarted = true;
			const count = center.scene.width <= 736 ? 32 : 52;
			const extraCount = center.scene.width <= 736 ? 3 : 4;
			const kinds = ['square', 'rhombus', 'triangle', 'shard', 'needle', 'outline', 'digit'];
			const shapes = Array.from({ length: count + extraCount }, (_, index) => index)
				.filter(index => !['needle', 'digit'].includes(kinds[index % kinds.length]));
			for (let i = shapes.length - 1; i > 0; i--) {
				const j = Math.floor(Math.random() * (i + 1));
				[shapes[i], shapes[j]] = [shapes[j], shapes[i]];
			}
			const escaping = new Set(shapes.slice(0, Math.round(shapes.length * escapingShapeRatio)));
			const titleBox = header.querySelector('.banner-hero-logo').getBoundingClientRect();
			for (let i = 0; i < count + extraCount; i++) {
				const kind = kinds[i % kinds.length];
				const node = document.createElement('span');
				node.className = 'hero-explosion-fragment';
				node.setAttribute('aria-hidden','true');
				node.dataset.kind = kind;
				node.dataset.flight = i < count ? 'original' : 'extra';
				node.dataset.escape = String(escaping.has(i));
				const width = kind === 'needle' ? random(45, 120) : random(9, 30);
				const height = kind === 'needle' ? random(1.5, 3.5) : kind === 'shard' ? width * .45 : width;
				const hollow = kind === 'needle' && Math.floor(i / kinds.length) % 2 === 0;
				if (kind === 'needle') node.dataset.hollow = String(hollow);
				node.style.width = 'calc(var(--hero-art-unit) * ' + width + ')';
				node.style.height = 'calc(var(--hero-art-unit) * ' + height + ')';
				node.style.fontSize = 'calc(var(--hero-art-unit) * ' + width + ')';
				node.style.left = center.u * 100 + '%';
				node.style.top = center.v * 100 + '%';
				if (kind === 'digit') node.textContent = Math.random() < .5 ? '0' : '1';
				else node.appendChild(artwork(kind, hollow));
				// Preserve the original sampler and special-type exits; ordinary shapes use a quota.
				let targetX, targetY, distance, attempts = 0;
				if (i < count) {
					do {
						targetX = random(.03, .97); targetY = random(.05, .95);
						distance = Math.hypot(targetX - center.u, targetY - center.v);
					} while (distance < .22 && ++attempts < 20);
					if (i % 6 === 0 && (kind === 'needle' || kind === 'digit')) {
						const angle = random(0, Math.PI * 2);
						targetX = center.u + Math.cos(angle) * 1.3;
						targetY = center.v + Math.sin(angle) * 1.3;
					}
				} else {
					const target = extraTarget(i - count, extraCount, center);
					targetX = target.x; targetY = target.y;
				}
				const rotation = random(-45, 45);
				const spin = random(90, 540) * (Math.random() < .5 ? -1 : 1);
				const scale = random(1, 3);
				const duration = Math.random() < .45 ? random(24000, maxDuration) : random(2000, maxDuration);
				const start = 'translate(-50%, -50%) rotate(' + rotation + 'deg) scale(1)';
				const record = { node, width, height, scale, escape: escaping.has(i), startAngle: rotation, angle: rotation + spin, targetX, targetY, originX: center.u, originY: center.v, start, duration, animation: null };
				record.finish = safeDestination(record, center.scene, titleBox);
				limitTitleCrossing(record, center.scene, titleBox);
				records.push(record);
				node.dataset.finalScale = scale;
				node.style.transform = record.start;
				layer.appendChild(node);
				record.animation = node.animate([{ transform: record.start }, { transform: record.finish }], { duration: record.duration, easing, fill: 'both', iterations: 1 });
				track(record.animation, () => {
					if (record.detached) return;
					// Bake the last frame and release the animation, not an endless paused loop.
					node.style.transform = record.finish;
					record.animation = null;
					node.dataset.frozen = 'true';
				});
			}
			if (window.DiceFragmentFloat) {
				floating = DiceFragmentFloat.create(scene,header.querySelector('.banner-hero-logo'));
				const shuffled = records.slice();
				for (let i=shuffled.length-1;i>0;i--) {
					const j=Math.floor(Math.random()*(i+1)); [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
				}
				layer.removeAttribute('aria-hidden');
				for (const record of shuffled.slice(0,Math.round(records.length*.3))) floating.add(record,() => {
					record.detached=true;
					const animation=record.animation; record.animation=null;
					if (animation) animation.cancel();
				});
			}
			// Event-only reflow guard: frozen fragments also stay clear after a viewport change.
			destinationObserver = new ResizeObserver(updateDestinations);
			destinationObserver.observe(scene);
			destinationObserver.observe(header.querySelector('.banner-hero-logo'));
			// Keep the first rendered roll/debris frame behind a completely opaque flash.
			fadeFrame = requestAnimationFrame(() => {
				if (canceled) return;
				flash.dataset.state = 'fading';
				track(flash.animate([{ opacity: 1 }, { opacity: 0 }], {
					duration: 3800, easing: 'cubic-bezier(.2,.5,.35,1)', fill: 'both'
				}), () => { flash.remove(); flash = null; });
			});
			settled();
		}
		roll.addEventListener('animationstart', onRoll);
		const timer = setTimeout(launch, 700);
		timers.add(timer);
	}

	window.DiceExplosion = {
		introduce: async function (header, reveal) {
			if (motion.matches) { root.dataset.explosionStage = 'settled'; reveal(); return; }
			const started = performance.now(), removePrelude = prelude(header);
			await new Promise(resolve => setTimeout(resolve, Math.max(0,950-(performance.now()-started))));
			removePrelude();
			if (motion.matches) { root.dataset.explosionStage = 'settled'; reveal(); return; }
			const center = epicenter(header);
			burst(header, center);
			root.dataset.explosionStage = 'burst';
			reveal();
		}
	};
}());

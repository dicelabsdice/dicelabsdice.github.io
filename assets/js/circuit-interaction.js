(function () {
	'use strict';
	const ns = 'http://www.w3.org/2000/svg';
	const red = '#ff3948';
	const maxFalling = 96;
	function element(tag, attributes, parent) {
		const node = document.createElementNS(ns, tag);
		for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
		parent.appendChild(node);
		return node;
	}
	function redCopy(source) {
		const copy = source.cloneNode(true);
		copy.removeAttribute('data-circuit-block');
		copy.classList.remove('circuit-palette');
		// Only the bright ink gets the red overlay; dark fills remain transparent.
		for (const node of [copy, ...copy.querySelectorAll('*')]) {
			node.removeAttribute('opacity');
			for (const attribute of ['fill', 'stroke']) {
				const color = node.getAttribute(attribute);
				if (!color || color === 'none') continue;
				const rgb = color.match(/^rgb\(\s*(\d+)/);
				const bright = color === '#fff' || rgb && Number(rgb[1]) > 127;
				node.setAttribute(attribute, bright ? red : 'none');
			}
		}
		copy.setAttribute('opacity', '1');
		return copy;
	}
	function segmentDistance(point, start, end) {
		const dx = end[0] - start[0], dy = end[1] - start[1];
		const length = dx * dx + dy * dy;
		const t = length ? Math.max(0, Math.min(1, ((point.x - start[0]) * dx + (point.y - start[1]) * dy) / length)) : 0;
		return Math.hypot(point.x - start[0] - dx * t, point.y - start[1] - dy * t);
	}
	function create(section, svg, blocks, getActive, reduced) {
		// Red stays outside the monochrome theme filters, so it never turns cyan.
		const overlay = element('g', { 'data-circuit-reactions': '' }, svg);
		const flashes = new Map();
		const shakes = new Map();
		const mux = blocks.find(block => block.type === 'mux');
		let falling = [];
		function removeFlash(key) {
			const entry = flashes.get(key);
			if (!entry) return;
			entry.animation.cancel();
			entry.node.remove();
			flashes.delete(key);
		}
		function flash(key, node, parent = overlay) {
			removeFlash(key);
			parent.appendChild(node);
			const animation = node.animate([
				{ opacity: 1, offset: 0 },
				{ opacity: 1, offset: reduced.matches ? 1 : .375 },
				{ opacity: 0, offset: 1 }
			], { duration: reduced.matches ? 300 : 800, fill: 'both', easing: 'linear' });
			flashes.set(key, { node, animation });
			animation.onfinish = () => removeFlash(key);
		}
		function sadFace() {
			if (!mux) return;
			const face = element('g', {}, overlay);
			const x = mux.x + mux.w / 2, y = mux.y + 23;
			element('path', {
					'data-circuit-sad-face': '',
					d: `M${x - 20} ${y - 5} l10 10 m0 -10 l-10 10 M${x + 10} ${y - 5} l10 10 m0 -10 l-10 10 M${x - 13} ${y + 27} Q${x} ${y + 9} ${x + 13} ${y + 27}`,
					fill: 'none', stroke: red, 'stroke-width': 2.5, 'stroke-linecap': 'round'
				}, face);
			flash('sad-face', face);
		}
		function shake(block, copy) {
			const previous = shakes.get(block);
			if (previous) previous.forEach(animation => animation.cancel());
			if (reduced.matches) return;
			const matrix = svg.getScreenCTM();
			const unit = matrix ? 1 / Math.hypot(matrix.a, matrix.b) : 1;
			const frames = [{ transform: 'translate(0px, 0px)', easing: 'steps(1, end)' }];
			for (let i = 0; i < 7; i++) {
				const x = (1.5 + Math.random() * 2) * unit * (i % 2 ? -1 : 1);
				const y = (.75 + Math.random() * 1.5) * unit * (i % 3 ? -1 : 1);
				frames.push({ transform: `translate(${x}px, ${y}px)`, easing: 'steps(1, end)' });
			}
			frames.push({ transform: 'translate(0px, 0px)' });
			// Step each individual jolt; a single global step would hold the whole
			// sequence at frame zero and make the shake invisible.
			const animations = [block.group, copy].map(node => node.animate(frames, { duration: 300, easing: 'linear' }));
			shakes.set(block, animations);
			animations[0].onfinish = () => {
				if (shakes.get(block) !== animations) return;
				animations.forEach(animation => animation.cancel());
				shakes.delete(block);
			};
		}
		function hurtBlock(block) {
			const copy = redCopy(block.group);
			copy.setAttribute('data-circuit-hit', 'block-' + block.i);
			flash(block, copy);
			shake(block, copy);
		}
		function removeBit(bit) {
			removeFlash(bit.group);
			bit.group.remove();
		}
		function drop(packet) {
			// Keep its original transit slot/lifetime: touching a stream never speeds
			// up spawning, deletes another route, or raises the character budget.
			packet.broken = true;
			packet.nodes.forEach((node, index) => {
				if (!packet.shown[index] || reduced.matches) { node.remove(); return; }
				const matrix = node.transform.baseVal.consolidate().matrix;
				const angle = Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
				const group = element('g', { 'data-circuit-falling-bit': '' }, overlay);
				const palette = element('g', { class: 'circuit-palette', opacity: .75 }, group);
				node.removeAttribute('transform');
				node.setAttribute('opacity', '1');
				palette.appendChild(node);
				flash(group, redCopy(node), group);
				const portrait = svg.dataset.orientation === 'portrait';
				const vx = (Math.random() - .5) * 150, vy = -35 - Math.random() * 65;
				const bit = { group, x: matrix.e, y: matrix.f, angle, vx: portrait ? -vy : vx, vy: portrait ? vx : vy, spin: (Math.random() - .5) * 380, age: 0 };
				group.setAttribute('transform', `translate(${bit.x} ${bit.y}) rotate(${angle})`);
				falling.push(bit);
				if (falling.length > maxFalling) removeBit(falling.shift());
			});
			packet.shown.fill(false);
			packet.group.remove();
			packet.route.p.setAttribute('opacity', '.35');
		}
		function hurt(routes, block) {
			if (!routes.length) return;
			const affected = new Set(block ? [block] : []);
			for (const route of routes) {
				const copy = redCopy(route.p);
				copy.setAttribute('fill', 'none');
				copy.setAttribute('data-circuit-hit', 'wire');
				flash(route, copy);
				affected.add(route.a);
				affected.add(route.b);
				for (const packet of getActive()) if (!packet.broken && packet.route === route) drop(packet);
			}
			if (mux) affected.add(mux);
			for (const item of affected) hurtBlock(item);
			sadFace();
			const vignette = document.createElement('div');
			vignette.className = 'circuit-vignette';
			vignette.setAttribute('aria-hidden', 'true');
			flash('vignette', vignette, section);
		}
		section.addEventListener('pointerdown', event => {
			if (event.button !== 0 || document.hidden || event.target.closest('a,button,input,select,textarea,[role="button"],.content-card.is-open')) return;
			const matrix = svg.getScreenCTM();
			if (!matrix) return;
			const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
			if (point.x < 0 || point.x > 1000 || point.y < 0 || point.y > 760) return;
			const tolerance = Math.min(22, Math.max(7, 7 / Math.hypot(matrix.a, matrix.b)));
			const live = getActive().filter(packet => !packet.broken && packet.shown.some(Boolean));
			const block = blocks.find(item => {
				if (item.type === 'mux') return item.shape.isPointInFill(point);
				return point.x >= item.x - 4 && point.x <= item.x + item.w + 4 && point.y >= item.y - 4 && point.y <= item.y + item.h + 4;
			});
			if (block) {
				const routes = [...new Set(live.filter(packet => packet.route.a === block || packet.route.b === block).map(packet => packet.route))];
				if (routes.length) hurt(routes, block);
				return;
			}
			for (const packet of live) {
				for (let i = 0; i < packet.nodes.length; i++) {
					if (!packet.shown[i]) continue;
					const transform = packet.nodes[i].transform.baseVal.consolidate().matrix;
					if (Math.hypot(point.x - transform.e, point.y - transform.f) <= tolerance + 3) {
						hurt([packet.route]);
						return;
					}
				}
			}
			let closest = null, distance = tolerance;
			for (const packet of live) {
				const route = packet.route;
				for (let i = 1; i < route.points.length; i++) {
					const candidate = segmentDistance(point, route.points[i - 1], route.points[i]);
					if (candidate < distance) { distance = candidate; closest = route; }
				}
			}
			if (closest) hurt([closest]);
		});
		return {
			frame(dt) {
				if (!falling.length) return;
				const portrait = svg.dataset.orientation === 'portrait';
				falling = falling.filter(bit => {
					bit.age += dt;
					if (portrait) bit.vx -= 720 * dt;
					else bit.vy += 720 * dt;
					bit.x += bit.vx * dt;
					bit.y += bit.vy * dt;
					bit.angle += bit.spin * dt;
					if ((portrait ? bit.x < -80 : bit.y > 840) || bit.age > 2.5) { removeBit(bit); return false; }
					bit.group.setAttribute('transform', `translate(${bit.x.toFixed(2)} ${bit.y.toFixed(2)}) rotate(${bit.angle.toFixed(1)})`);
					return true;
				});
			},
			clear() {
				for (const key of flashes.keys()) removeFlash(key);
				for (const animations of shakes.values()) animations.forEach(animation => animation.cancel());
				shakes.clear();
				for (const bit of falling) bit.group.remove();
				falling = [];
			}
		};
	}
	window.DiceCircuitInteraction = { create };
}());

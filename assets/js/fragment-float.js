(function () {
	'use strict';
	const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
	window.DiceFragmentFloat = {
		create(scene, title) {
			const states = new Map(), bindings = [];
			const preference = matchMedia('(prefers-reduced-motion: reduce)');
			let frame = 0, last = 0, visible = true, disposed = false;
			function halfSize(s) {
				const w = s.node.offsetWidth * s.scale, h = s.node.offsetHeight * s.scale;
				// A radial triangle may change heading after a wall/rest correction.
				if (s.origin) return { x: Math.hypot(w, h) / 2, y: Math.hypot(w, h) / 2 };
				const c = Math.abs(Math.cos(s.angle)), n = Math.abs(Math.sin(s.angle));
				return { x: (w * c + h * n) / 2, y: (w * n + h * c) / 2 };
			}
			function render(s) {
				if (s.origin) {
					s.angle = Math.atan2(s.origin.y * scene.clientHeight - s.y, s.origin.x * scene.clientWidth - s.x)
						+ Math.atan2(s.node.offsetHeight, s.node.offsetWidth);
					s.spin = 0;
				}
				s.node.style.transform = 'translate(' + s.x + 'px,' + s.y + 'px) translate(-50%,-50%) rotate(' + s.angle + 'rad) scale(' + s.scale + ')';
			}
			function walls(s) {
				const h = halfSize(s), w = scene.clientWidth, height = scene.clientHeight;
				const x = clamp(s.x, Math.min(h.x, w / 2), Math.max(w - h.x, w / 2));
				const y = clamp(s.y, Math.min(h.y, height / 2), Math.max(height - h.y, height / 2));
				if (x !== s.x) s.vx *= -.7;
				if (y !== s.y) s.vy *= -.7;
				s.x = x; s.y = y;
			}
			function protectRest(s) {
				walls(s);
				const box = scene.getBoundingClientRect(), t = title.getBoundingClientRect(), h = halfSize(s);
				const left = t.left - box.left - 35, right = t.right - box.left + 35;
				const top = t.top - box.top - 35, bottom = t.bottom - box.top + 35;
				if (s.x + h.x > left && s.x - h.x < right && s.y + h.y > top && s.y - h.y < bottom) {
					const choices = [{x:left-h.x,y:s.y}, {x:right+h.x,y:s.y}, {x:s.x,y:top-h.y}, {x:s.x,y:bottom+h.y}];
					const inside = choices.filter(p => p.x-h.x >= 0 && p.x+h.x <= box.width && p.y-h.y >= 0 && p.y+h.y <= box.height);
					const p = (inside.length ? inside : choices).sort((a,b) => Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y))[0];
					s.x = p.x; s.y = p.y;
				}
				s.node.dataset.frozen = 'true';
				render(s);
			}
			const moving = s => !s.grabbed && (Math.hypot(s.vx,s.vy) >= 8 || Math.abs(s.spin) >= .035);
			function tick(now) {
				frame = 0;
				const dt = Math.min(.04, Math.max(0, (now-last)/1000)); last = now;
				for (const s of states.values()) {
					if (!moving(s)) continue;
					s.x += s.vx * dt; s.y += s.vy * dt; s.angle += s.spin * dt;
					// No gravity: only a small drag, wall rebounds and user-supplied momentum.
					const drag = Math.exp(-.85 * dt);
					s.vx *= drag; s.vy *= drag; s.spin *= drag;
					walls(s); render(s);
					if (!moving(s)) { s.vx = s.vy = s.spin = 0; protectRest(s); }
				}
				wake(false);
			}
			function wake(reset = true) {
				if (frame || disposed || !visible || document.hidden || preference.matches || ![...states.values()].some(moving)) return;
				if (reset) last = performance.now();
				frame = requestAnimationFrame(tick);
			}
			function pause() { cancelAnimationFrame(frame); frame = 0; }
			function visibility() { if (document.hidden) pause(); else wake(); }
			function reduced() {
				if (!preference.matches) { for (const s of states.values()) if (!s.grabbed) protectRest(s); return; }
				pause();
				for (const s of states.values()) { s.vx = s.vy = s.spin = 0; }
			}
			const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (visible) wake(); else pause(); });
			observer.observe(scene);
			document.addEventListener('visibilitychange', visibility);
			preference.addEventListener('change', reduced);
			function position(event) { const box = scene.getBoundingClientRect(); return {x:event.clientX-box.left,y:event.clientY-box.top}; }
			function snapshot(record, interrupt) {
				let s = states.get(record.node);
				if (s) return s;
				const box = record.node.getBoundingClientRect(), bounds = scene.getBoundingClientRect();
				const matrix = new DOMMatrixReadOnly(getComputedStyle(record.node).transform);
				s = {node:record.node,x:box.left+box.width/2-bounds.left,y:box.top+box.height/2-bounds.top,
					angle:Math.atan2(matrix.b,matrix.a),scale:Math.hypot(matrix.a,matrix.b),vx:0,vy:0,spin:0,grabbed:false,
					origin:record.node.dataset.kind === 'needle' ? {x:record.originX,y:record.originY} : null};
				interrupt();
				s.node.style.left = s.node.style.top = '0px';
				s.node.dataset.floated = 'true';
				states.set(s.node,s); render(s);
				return s;
			}
			function bind(node, type, fn) { node.addEventListener(type,fn); bindings.push(() => node.removeEventListener(type,fn)); }
			return {
				add(record, interrupt) {
					const node = record.node;
					node.dataset.grabbable = 'true';
					node.removeAttribute('aria-hidden');
					node.tabIndex = 0;
					node.setAttribute('role','button');
					function label() {
						const labels = {es:'Arrastrar y lanzar fragmento. Flechas para impulsarlo.',en:'Drag and throw fragment. Arrow keys to push.',fr:'Glisser et lancer le fragment. Fleches pour le pousser.',de:'Fragment ziehen und werfen. Pfeiltasten zum Anstossen.',ru:'\u041f\u0435\u0440\u0435\u0442\u0430\u0449\u0438\u0442\u0435 \u0438 \u0431\u0440\u043e\u0441\u044c\u0442\u0435 \u0444\u0440\u0430\u0433\u043c\u0435\u043d\u0442. \u0421\u0442\u0440\u0435\u043b\u043a\u0438 \u0434\u043b\u044f \u0442\u043e\u043b\u0447\u043a\u0430.'};
						node.setAttribute('aria-label',labels[document.documentElement.lang] || labels.en);
					}
					label(); bind(node,'focus',label);
					bind(node,'pointerdown',event => {
						if (event.button !== 0 || disposed) return;
						let s = states.get(node); if (s?.grabbed) return;
						event.preventDefault(); event.stopPropagation();
						s = snapshot(record,interrupt);
						const p = position(event);
						s.grabbed = true; s.pointer = event.pointerId; s.ox = p.x-s.x; s.oy = p.y-s.y;
						s.vx = s.vy = s.spin = 0; s.time = s.lastMove = performance.now();
						node.dataset.frozen = 'false'; node.classList.add('is-grabbed');
						node.setPointerCapture(event.pointerId);
					});
					bind(node,'pointermove',event => {
						const s = states.get(node);
						if (!s?.grabbed || s.pointer !== event.pointerId) return;
						const p = position(event), now = performance.now(), dt = Math.max(.004,(now-s.time)/1000);
						const x = p.x-s.ox, y = p.y-s.oy;
						s.vx = s.vx*.3 + clamp((x-s.x)/dt,-1800,1800)*.7;
						s.vy = s.vy*.3 + clamp((y-s.y)/dt,-1800,1800)*.7;
						s.x = x; s.y = y; s.time = s.lastMove = now;
						s.spin = clamp((s.ox*s.vy-s.oy*s.vx)/Math.max(400,node.offsetWidth**2),-4,4);
						walls(s); render(s);
					});
					function release(event) {
						const s = states.get(node);
						if (!s?.grabbed || s.pointer !== event.pointerId) return;
						s.grabbed = false; node.classList.remove('is-grabbed');
						if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);
						if (event.type === 'pointercancel' || event.type === 'lostpointercapture' || preference.matches || performance.now()-s.lastMove > 110) s.vx = s.vy = s.spin = 0;
						if (moving(s)) wake(); else protectRest(s);
					}
					bind(node,'pointerup',release); bind(node,'pointercancel',release); bind(node,'lostpointercapture',release);
					bind(node,'keydown',event => {
						const direction = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
						if (!direction) return;
						event.preventDefault(); event.stopPropagation();
						const s = snapshot(record,interrupt);
						if (preference.matches) { s.x += direction[0]*15; s.y += direction[1]*15; protectRest(s); }
						else { s.vx += direction[0]*180; s.vy += direction[1]*180; s.node.dataset.frozen='false'; wake(); }
					});
				},
				reflow() { for (const s of states.values()) { walls(s); if (!moving(s) && !s.grabbed) protectRest(s); else render(s); } },
				dispose() {
					disposed = true; pause(); observer.disconnect();
					document.removeEventListener('visibilitychange',visibility); preference.removeEventListener('change',reduced);
					bindings.forEach(remove => remove()); states.clear();
				}
			};
		}
	};
}());

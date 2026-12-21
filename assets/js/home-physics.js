(function () {
	'use strict';

	window.DicePhysics = {
		start: function (scene, dice) {
			var Matter = window.Matter;
			var engine = Matter.Engine.create({ enableSleeping: true });
			engine.gravity.y = 1.15 * 1.10;
			var layer = document.createElement('div');
			layer.className = 'banner-physics-layer';
			scene.appendChild(layer);
			scene.dataset.physics = 'active';
			var bounds = scene.getBoundingClientRect();
			var walls = [];
			var grabs = new Map();
			var bodies = [];
			var pairs = [[1, 2], [4, 6], [3, 5], [1, 2], [4, 6]];
			var nextPair = 0;

			function addDie(die, entering) {
				var body = Matter.Bodies.rectangle(die.x, die.y, die.size, die.size, {
					angle: die.angle,
					restitution: 0.48,
					friction: 0.45,
					frictionStatic: 0.8,
					frictionAir: 0.012,
					collisionFilter: { category: 1, mask: entering ? (0xFFFFFFFF & ~2) : 0xFFFFFFFF },
					plugin: { diceEntering: Boolean(entering) }
				});
				layer.appendChild(die.element);
				die.element.style.width = die.size + 'px';
				die.element.querySelector('img').draggable = false;
				Matter.Composite.add(engine.world, body);
				var entry = { body: body, die: die };
				bodies.push(entry);
				bindDrag(entry);
				return entry;
			}

			function fitInside(body) {
				var width = bounds.width;
				var height = bounds.height;
				// Matter's broad-phase bounds include velocity; clamp the actual square instead.
				var xs = body.vertices.map(function (vertex) { return vertex.x; });
				var ys = body.vertices.map(function (vertex) { return vertex.y; });
				var minX = Math.min.apply(null, xs);
				var maxX = Math.max.apply(null, xs);
				var minY = Math.min.apply(null, ys);
				var maxY = Math.max.apply(null, ys);
				// New dice pass through the ceiling once, then join the closed play area.
				if (body.plugin.diceEntering && minY >= 0) {
					body.plugin.diceEntering = false;
					body.collisionFilter.mask = 0xFFFFFFFF;
				}
				var dx = minX < 0 ? -minX : Math.min(0, width - maxX);
				var dy = minY < 0 && !body.plugin.diceEntering ? -minY : Math.min(0, height - maxY);
				if (dx || dy) Matter.Body.translate(body, { x: dx, y: dy });
			}

			function makeWalls() {
				walls.forEach(function (wall) { Matter.Composite.remove(engine.world, wall); });
				var width = bounds.width;
				var height = bounds.height;
				var thickness = 500;
				var settings = { isStatic: true, friction: 0.5, restitution: 0.25 };
				walls = [
					Matter.Bodies.rectangle(width / 2, -thickness / 2, width + thickness * 2, thickness, settings),
					Matter.Bodies.rectangle(width / 2, height + thickness / 2, width + thickness * 2, thickness, settings),
					Matter.Bodies.rectangle(-thickness / 2, height / 2, thickness, height + thickness * 2, settings),
					Matter.Bodies.rectangle(width + thickness / 2, height / 2, thickness, height + thickness * 2, settings)
				];
				walls[0].collisionFilter.category = 2;
				var tab = document.querySelector('#intro > .title');
				if (tab) {
					var sceneBox = scene.getBoundingClientRect();
					var tabBox = tab.getBoundingClientRect();
					var left = Math.max(0, tabBox.left - sceneBox.left - 1);
					var right = Math.min(width, tabBox.right - sceneBox.left + 1);
					var top = Math.max(0, tabBox.top - sceneBox.top - 1);
					var bottom = Math.min(height, tabBox.bottom - sceneBox.top + 1);
					if (right > left && bottom > top) {
						walls.push(Matter.Bodies.rectangle((left + right) / 2, (top + bottom) / 2,
							right - left, bottom - top, Object.assign({}, settings, { label: 'Welcome tab' })));
					}
				}
				Matter.Composite.add(engine.world, walls);
			}

			function render() {
				bodies.forEach(function (entry) {
					entry.die.element.style.left = entry.body.position.x + 'px';
					entry.die.element.style.top = entry.body.position.y + 'px';
					entry.die.motion.style.transform = 'rotate(' + entry.body.angle + 'rad)';
				});
			}

			function makeRoom(count) {
				var tab = walls.find(function (wall) { return wall.label === 'Welcome tab'; });
				var area = bounds.width * bounds.height;
				if (tab) area -= (tab.bounds.max.x - tab.bounds.min.x) * (tab.bounds.max.y - tab.bounds.min.y);
				// Leave room to tumble and drag on narrow screens instead of plugging the ceiling.
				var size = Math.min(bodies[0].die.size, Math.sqrt(area * 0.5 / count));
				bodies.forEach(function (entry) {
					if (size >= entry.die.size) return;
					var scale = size / entry.die.size;
					Matter.Body.scale(entry.body, scale, scale);
					entry.die.size = size;
					entry.die.element.style.width = size + 'px';
					fitInside(entry.body);
					Matter.Sleeping.set(entry.body, false);
				});
			}

			function point(event) {
				var box = scene.getBoundingClientRect();
				return {
					x: Math.max(0, Math.min(box.width, event.clientX - box.x)),
					y: Math.max(0, Math.min(box.height, event.clientY - box.y))
				};
			}

			function bindDrag(entry) {
				var element = entry.die.element;
				element.addEventListener('pointerdown', function (event) {
					if (event.button !== 0 || Array.from(grabs.values()).some(function (grab) {
						return grab.body === entry.body;
					})) return;
					event.preventDefault();
					var target = point(event);
					Matter.Sleeping.set(entry.body, false);
					var constraint = Matter.Constraint.create({
						pointA: target,
						bodyB: entry.body,
						pointB: { x: target.x - entry.body.position.x, y: target.y - entry.body.position.y },
						length: 0,
						stiffness: 0.16,
						damping: 0.15
					});
					Matter.Composite.add(engine.world, constraint);
					grabs.set(event.pointerId, { body: entry.body, constraint: constraint, element: element });
					element.setPointerCapture(event.pointerId);
					element.classList.add('is-grabbed');
				});
				element.addEventListener('pointermove', function (event) {
					var grab = grabs.get(event.pointerId);
					if (!grab) return;
					event.preventDefault();
					grab.constraint.pointA = point(event);
					Matter.Sleeping.set(grab.body, false);
				});
			}

			function release(event) {
				var grab = grabs.get(event.pointerId);
				if (!grab) return;
				Matter.Composite.remove(engine.world, grab.constraint);
				grab.element.classList.remove('is-grabbed');
				grabs.delete(event.pointerId);
				if (grab.element.hasPointerCapture(event.pointerId)) grab.element.releasePointerCapture(event.pointerId);
			}
			layer.addEventListener('pointerup', release);
			layer.addEventListener('pointercancel', release);
			layer.addEventListener('lostpointercapture', release);
			window.addEventListener('blur', function () {
				Array.from(grabs.keys()).forEach(function (id) { release({ pointerId: id }); });
			});

			makeWalls();
			dice.forEach(function (die) { addDie(die, false); });
			bodies.forEach(function (entry) {
				fitInside(entry.body);
				// One small, independent welcome impulse. Subsequent motion belongs to the player.
				Matter.Body.setVelocity(entry.body, { x: (Math.random() - 0.5) * 7, y: -2 - Math.random() * 3 });
				Matter.Body.setAngularVelocity(entry.body, (Math.random() < 0.5 ? -1 : 1) * (0.035 + Math.random() * 0.04));
			});
			render();

			var resizeObserver = new ResizeObserver(function () {
				var next = scene.getBoundingClientRect();
				if (next.width === bounds.width && next.height === bounds.height) {
					makeWalls();
					return;
				}
				var scale = next.width / bounds.width;
				var vertical = next.height / bounds.height;
				bounds = next;
				grabs.forEach(function (grab) {
					grab.constraint.pointA.x *= scale;
					grab.constraint.pointA.y *= vertical;
				});
				bodies.forEach(function (entry) {
					Matter.Body.scale(entry.body, scale, scale);
					Matter.Body.setPosition(entry.body, { x: entry.body.position.x * scale, y: entry.body.position.y * vertical });
					entry.die.size *= scale;
					entry.die.element.style.width = entry.die.size + 'px';
					fitInside(entry.body);
					Matter.Sleeping.set(entry.body, false);
				});
				makeWalls();
				render();
			});
			resizeObserver.observe(scene);
			var welcomeTab = document.querySelector('#intro > .title');
			if (welcomeTab) resizeObserver.observe(welcomeTab);

			var last;
			var accumulated = 0;
			var step = 1000 / 120;
			function update(time) {
				if (!document.hidden) {
					accumulated += last === undefined ? step : Math.min(time - last, 50);
					while (accumulated >= step) {
						bodies.forEach(function (entry) {
							var speed = Matter.Vector.magnitude(entry.body.velocity);
							if (speed > 24) Matter.Body.setVelocity(entry.body, Matter.Vector.mult(entry.body.velocity, 24 / speed));
						});
						Matter.Engine.update(engine, step);
						bodies.forEach(function (entry) { fitInside(entry.body); });
						accumulated -= step;
					}
					render();
				}
				last = time;
				window.requestAnimationFrame(update);
			}
			window.requestAnimationFrame(update);

			return {
				addPair: function () {
					if (nextPair >= pairs.length) return;
					var pair = pairs[nextPair++];
					makeRoom(bodies.length + pair.length);
					var size = bodies[0].die.size;
					pair.forEach(function (value, index) {
						var element = document.createElement('div');
						element.className = 'banner-hero-die banner-hero-die-extra';
						element.dataset.dieState = 'physics';
						element.dataset.dieValue = String(value);
						element.setAttribute('role', 'button');
						element.setAttribute('tabindex', '0');
						element.setAttribute('aria-label', 'Dado de ' + value + (value === 1 ? ' punto' : ' puntos') + ', arrastrar para mover');
						var motion = document.createElement('div');
						motion.className = 'banner-hero-die-motion';
						var image = document.createElement('img');
						image.src = 'images/hero/die-white-' + value + '.svg';
						image.alt = '';
						image.width = image.height = 364;
						motion.appendChild(image);
						element.appendChild(motion);
						var entry = addDie({
							element: element,
							motion: motion,
							x: bounds.width * (index ? 0.68 : 0.32),
							y: -size - 25 - index * 35,
							size: size,
							angle: (Math.random() - 0.5) * 0.6
						}, true);
						Matter.Body.setVelocity(entry.body, { x: (Math.random() - 0.5) * 1.5, y: 2 });
						Matter.Body.setAngularVelocity(entry.body, (Math.random() - 0.5) * 0.08);
					});
					render();
				}
			};
		}
	};
}());

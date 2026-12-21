(function () {
	'use strict';
	var root = document.documentElement;
	var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var clickDuration = 1550 / (0.75 * 0.8);
	var clickEaseX = 0.12 / (0.85 * 0.60);
	root.dataset.heroMotion = 'pending';
	root.dataset.navMotion = 'pending';
	root.dataset.explosionStage = reducedMotion ? 'settled' : 'intact';

	function createDie(die) {
		var motion = die.querySelector('.banner-hero-die-motion');
		var isLeft = die.classList.contains('banner-hero-die-left');
		var restAngle = isLeft ? 34 : 0;
		var currentAnimation = null;
		var artAnimation = null;
		var recentClicks = [];
		var state = 'entering';

		function setState(next) {
			state = next;
			die.dataset.dieState = next;
			die.setAttribute('aria-disabled', String(next === 'entering' || next === 'spam'));
		}

		function angleNow() {
			var matrix = new DOMMatrixReadOnly(getComputedStyle(motion).transform);
			return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
		}

		function stopAnimation() {
			if (currentAnimation) {
				currentAnimation.cancel();
				currentAnimation = null;
			}
		}

		function returnToRest() {
			if (state === 'physics') return;
			stopAnimation();
			stopArtAnimation();
			motion.style.transform = 'rotate(' + restAngle + 'deg)';
			setState('idle');
		}

		function spinDegrees(start) {
			return ((restAngle - start + 360) % 360) + 1080;
		}

		function initialSpinSpeed(start) {
			return spinDegrees(start) * (0.72 / clickEaseX) / clickDuration;
		}

		function spin() {
			var start = angleNow();
			stopAnimation();
			setState('spinning');
			var finish = start + spinDegrees(start);
			var frames = reducedMotion
				? [{ opacity: 0.65 }, { opacity: 1 }]
				: [{ transform: 'rotate(' + start + 'deg)' }, { transform: 'rotate(' + finish + 'deg)' }];
			var animation = motion.animate(frames, {
				duration: reducedMotion ? 180 : clickDuration,
				easing: 'cubic-bezier(' + clickEaseX + ',.72,.18,1)',
				fill: 'both'
			});
			currentAnimation = animation;
			animation.finished.then(function () {
				if (currentAnimation === animation) returnToRest();
			}).catch(function () {});
		}

		async function segment(frames, duration) {
			stopAnimation();
			var animation = motion.animate(frames, { duration: duration, fill: 'both' });
			currentAnimation = animation;
			await animation.finished;
		}

		function stopArtAnimation() {
			if (artAnimation) {
				artAnimation.cancel();
				artAnimation = null;
			}
		}

		async function exitSegment(frames, duration, start, turns) {
			// Spin the artwork independently so the bounce easing cannot slow its rotation.
			artAnimation = motion.querySelector('img').animate([
				{ transform: 'rotate(' + start + 'deg)' },
				{ transform: 'rotate(' + (start + turns) + 'deg)' }
			], { duration: duration, easing: 'linear', fill: 'both' });
			await segment(frames, duration);
		}

		function frame(x, y, angle, offset, easing) {
			return {
				transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + angle + 'deg)',
				offset: offset,
				easing: easing || 'linear'
			};
		}

		async function spam() {
			var start = angleNow();
			stopAnimation();
			setState('spam');
			recentClicks = [];
			var scene = die.closest('.hero-scene').getBoundingClientRect();
			var box = die.getBoundingClientRect();
			var centerX = box.x + box.width / 2;
			var centerY = box.y + box.height / 2;
			var clearance = box.width;
			try {
				if (reducedMotion) {
					await segment([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], 500);
				} else if (isLeft) {
					var exitX = scene.right - centerX + clearance;
					var enterX = scene.left - centerX - clearance;
					var floor = Math.max(55, box.width * 0.38);
					var diagonal = -38;
					var runUp = diagonal * 2.5;
					var escapeFrames = [
						frame(0, 0, 0, 0, 'ease-in'),
						frame(diagonal, floor, 0, 0.10, 'ease-out'),
						frame(diagonal, floor - 68, 0, 0.18, 'ease-in'),
						frame(diagonal, floor, 0, 0.27, 'ease-out'),
						frame(diagonal, floor - 40, 0, 0.34, 'ease-in'),
						frame(diagonal, floor, 0, 0.41, 'ease-out'),
						frame(diagonal, floor - 18, 0, 0.46, 'ease-in'),
						frame(diagonal, floor, 0, 0.52, 'ease-out'),
						frame(runUp, floor, 0, 0.62, 'cubic-bezier(.55,0,.9,.65)'),
						frame(exitX, floor, 0, 1)
					];
					// Compress only the three-bounce interval between landing and the run-up.
					var savedTime = (0.52 - 0.10) * 1450 / 2;
					var escapeDuration = 1450 - savedTime;
					escapeFrames.forEach(function (keyframe) {
						var time = keyframe.offset * 1450;
						if (time > 145) {
							time = time <= 754 ? 145 + (time - 145) / 2 : time - savedTime;
						}
						keyframe.offset = time / escapeDuration;
					});
					await exitSegment(escapeFrames, escapeDuration, start, 2160 * escapeDuration / 1450);
					// Pause off-screen before wrapping to the opposite edge.
					await segment([
						frame(exitX, floor, 0, 0),
						frame(exitX, floor, 0, 1)
					], 200);
					stopArtAnimation();
					await segment([
						frame(enterX, 9, restAngle + 1800, 0, 'cubic-bezier(.12,.72,.18,1)'),
						frame(0, 0, restAngle + 2880, 1)
					], 1400);
				} else {
					var exitY = scene.bottom - centerY + clearance;
					var enterY = scene.top - centerY - clearance;
					var exitFallDuration = 850 * 0.72 / 3;
					var exitDuration = 850 * 0.28 + exitFallDuration;
					var exitTurns = initialSpinSpeed(start) * exitDuration;
					await exitSegment([
						frame(0, 0, 0, 0, 'linear'),
						frame(0, -20, 0, 850 * 0.14 / exitDuration, 'linear'),
						frame(0, 6, 0, 850 * 0.28 / exitDuration, 'linear'),
						frame(0, exitY, 0, 1)
					], exitDuration, start, exitTurns);
					stopArtAnimation();
					await segment([
						frame(0, exitY, start + exitTurns, 0),
						frame(0, exitY, start + exitTurns, 1)
					], 500);
					var entryFallDuration = 1050 * 0.62 / 3;
					var entrySavedTime = 1050 * 0.62 - entryFallDuration;
					var entryDuration = 1050 - entrySavedTime;
					var partner = die.closest('.hero-scene').querySelector('.banner-hero-die-left').getBoundingClientRect();
					// Align the left edge of the returning die with the three-pip die's center.
					var entryX = partner.left + partner.width / 2 - die.getBoundingClientRect().left;
					var reboundHeight = Math.max(110, box.width * 0.8);
					var rising = 'cubic-bezier(.333333,.666667,.666667,1)';
					var falling = 'cubic-bezier(.333333,0,.666667,.333333)';
					await segment([
						frame(entryX, enterY, -60, 0, 'linear'),
						frame(entryX, 22, restAngle, 1)
					], entryFallDuration);
					// Gravity changes the bounce speed; the full turn keeps its own steady pace.
					await exitSegment([
						frame(entryX, 22, 0, 0, rising),
						frame(entryX * 0.45, -reboundHeight, 0, 0.5, falling),
						frame(0, 0, 0, 1)
					], entryDuration - entryFallDuration, restAngle, 360);
					stopArtAnimation();
					await segment([
						frame(0, 0, restAngle, 0, rising),
						frame(0, -13, restAngle - 4, 0.45, falling),
						frame(0, 4, restAngle + 2, 0.85, 'ease-out'),
						frame(0, 0, restAngle, 1)
					], 180);
				}
			} finally {
				returnToRest();
			}
		}

		function activate() {
			if (state === 'entering' || state === 'spam' || state === 'physics') return;
			var now = performance.now();
			recentClicks = recentClicks.filter(function (time) { return now - time <= 4500; });
			recentClicks.push(now);
			if (recentClicks.length >= 10) {
				spam().catch(function () { returnToRest(); });
			} else {
				spin();
			}
		}

		die.addEventListener('click', activate);
		die.addEventListener('keydown', function (event) {
			if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
				event.preventDefault();
				activate();
			}
		});
		return {
			enable: returnToRest,
			beginPhysics: function (scene) {
				var position = motion.getBoundingClientRect();
				var box = die.getBoundingClientRect();
				var art = new DOMMatrixReadOnly(getComputedStyle(motion.querySelector('img')).transform);
				var snapshot = {
					element: die,
					motion: motion,
					x: position.x + position.width / 2 - scene.x,
					y: position.y + position.height / 2 - scene.y,
					size: box.width,
					angle: angleNow() * Math.PI / 180 + Math.atan2(art.b, art.a)
				};
				setState('physics');
				stopAnimation();
				stopArtAnimation();
				return snapshot;
			}
		};
	}

	function waitForTemplate() {
		if (!document.body.classList.contains('is-preload')) return Promise.resolve();
		return new Promise(function (resolve) {
			var fallback;
			var observer = new MutationObserver(function () {
				if (!document.body.classList.contains('is-preload')) finish();
			});
			function finish() {
				observer.disconnect();
				window.clearTimeout(fallback);
				resolve();
			}
			observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
			fallback = window.setTimeout(function () {
				document.body.classList.remove('is-preload');
				finish();
			}, 5000);
		});
	}

	async function prepare() {
		var header = document.getElementById('header');
		header.addEventListener('contextmenu', function (event) {
			if (event.target.closest('.banner-hero-die')) event.preventDefault();
		});
		var navigation = Array.from(document.querySelectorAll('#nav, #titleBar'));
		navigation.forEach(function (element) { element.inert = true; });
		var controllers = Array.from(header.querySelectorAll('.banner-hero-die')).map(createDie);
		var imagesReady = Promise.allSettled(Array.from(header.querySelectorAll('img')).map(function (image) {
			return image.decode ? image.decode() : Promise.resolve();
		}));
		var imageFallback;
		await Promise.all([
			waitForTemplate(),
			Promise.race([imagesReady, new Promise(function (resolve) {
				imageFallback = window.setTimeout(resolve, 1800);
			})])
		]);
		window.clearTimeout(imageFallback);
		var entranceStarted;
		function reveal() {
			entranceStarted = performance.now();
			root.dataset.heroMotion = 'ready';
		}
		if (window.DiceExplosion) {
			await window.DiceExplosion.introduce(header, reveal);
		} else {
			root.dataset.explosionStage = 'settled';
			reveal();
		}
		await new Promise(function (resolve) { window.requestAnimationFrame(resolve); });
		// Menu, title and dice have independent gates; debris never holds them up.
		var menuReady = new Promise(function (resolve) {
			var preference = window.matchMedia('(prefers-reduced-motion: reduce)');
			var delay = parseFloat(getComputedStyle(root).getPropertyValue('--hero-menu-delay')) * 1000 || 0;
			var timer;
			function openMenu() {
				window.clearTimeout(timer);
				preference.removeEventListener('change', onPreference);
				root.dataset.navMotion = 'ready';
				navigation.forEach(function (element) { element.inert = false; });
				resolve();
			}
			function onPreference() { if (preference.matches) openMenu(); }
			if (preference.matches) openMenu();
			else {
				preference.addEventListener('change', onPreference);
				timer = window.setTimeout(openMenu, Math.max(0, delay - (performance.now() - entranceStarted)));
			}
		});
		var entrance = Array.from(header.querySelectorAll('.banner-hero-die-motion')).flatMap(function (element) {
			return element.getAnimations();
		});
		await Promise.allSettled(entrance.map(function (animation) {
			return animation.finished;
		}));
		controllers.forEach(function (controller) { controller.enable(); });

		var logo = header.querySelector('.banner-hero-logo');
		await Promise.allSettled(logo.getAnimations({ subtree: true }).map(function (animation) { return animation.finished; }));
		if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			var glint = logo.querySelector('.banner-hero-glint');
			var shine = glint.animate([
				{ opacity: 0, offset: 0 },
				{ opacity: .9, offset: .375 },
				{ opacity: 0, offset: 1 }
			], { duration: 1440, easing: 'linear' });
			shine.finished.then(function () { shine.cancel(); }, function () {});
		}
		logo.setAttribute('aria-disabled', 'false');
		var physics = null;
		function enablePhysics() {
			if (physics) {
				physics.addPair();
				return;
			}
			var scene = header.querySelector('.banner-hero-scene');
			var bounds = scene.getBoundingClientRect();
			var dice = controllers.map(function (controller) { return controller.beginPhysics(bounds); });
			physics = window.DicePhysics.start(scene, dice);
			logo.setAttribute('aria-pressed', 'true');
		}
		logo.addEventListener('click', enablePhysics);
		logo.addEventListener('keydown', function (event) {
			if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
				event.preventDefault();
				enablePhysics();
			}
		});
		await menuReady;
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', prepare, { once: true });
	} else {
		prepare();
	}
}());

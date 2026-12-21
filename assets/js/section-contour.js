(function () {
	'use strict';
	window.DiceSectionContour = {
		mount: function (section, layers, changed) {
			var title = section.querySelector(':scope > .title');
			var next = section.nextElementSibling;
			var nextTitle = next ? next.querySelector(':scope > .title') : null;
			var geometry;
			var outline = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
			var edge = document.createElementNS('http://www.w3.org/2000/svg', 'path');
			outline.classList.add('section-contour-outline');
			outline.setAttribute('aria-hidden', 'true');
			outline.setAttribute('preserveAspectRatio', 'none');
			outline.appendChild(edge);
			// Keep the border outside theme-filtered backgrounds so every section's
			// full raised outline has exactly the same color and stroke as Contact.
			section.appendChild(outline);
			function resize() {
				var box = section.getBoundingClientRect();
				var tab = title ? title.getBoundingClientRect() : box;
				var raised = Math.max(0, box.top - tab.top);
				var width = box.width, height = box.height + raised;
				var left = Math.max(0, tab.left - box.left), right = Math.min(width, tab.right - box.left);
				var points = [[0, raised], [left, raised], [left, 0], [right, 0], [right, raised], [width, raised], [width, height]];
				var notch = null;
				if (nextTitle) {
					var lower = nextTitle.getBoundingClientRect();
					var y = Math.max(raised, lower.top - box.top + raised);
					var x1 = Math.max(0, lower.left - box.left), x2 = Math.min(width, lower.right - box.left);
					if (y < height && x2 > x1) {
						notch = { left: x1, right: x2, top: y };
						points.push([x2, height], [x2, y], [x1, y], [x1, height]);
					}
				}
				points.push([0, height]);
				var clip = 'polygon(' + points.map(function (p) { return p[0] + 'px ' + p[1] + 'px'; }).join(', ') + ')';
				layers.forEach(function (layer) { layer.style.top = -(raised + section.clientTop) + 'px'; layer.style.clipPath = clip; });
				outline.style.top = -(raised + section.clientTop) + 'px';
				outline.style.height = height + 'px';
				outline.style.clipPath = clip;
				outline.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
				edge.setAttribute('d', 'M0 ' + (raised + 0.5) + ' H' + (left + 0.5) + ' V0.5 H'
					+ (right - 0.5) + ' V' + (raised + 0.5) + ' H' + width);
				geometry = { width: width, height: height, raised: raised, left: left, right: right, notch: notch };
				if (changed) changed(geometry);
			}
			resize();
			var observer = new ResizeObserver(resize);
			observer.observe(section);
			if (title) observer.observe(title);
			if (nextTitle) observer.observe(nextTitle);
			return {
				resize: resize,
				get: function () { return geometry; },
				point: function (x, y) {
					var box = section.getBoundingClientRect();
					return { x: x - box.left, y: y - box.top + geometry.raised };
				}
			};
		}
	};
}());

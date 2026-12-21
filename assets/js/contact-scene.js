(function () {
	'use strict';
	var footer = document.getElementById('footer');
	if (!footer) return;
	var title = footer.querySelector(':scope > .title');
	var scene = footer.querySelector('.footer-scene');
	if (!title || !scene) return;
	var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
	svg.classList.add('footer-scene-outline');
	svg.setAttribute('aria-hidden', 'true');
	svg.setAttribute('preserveAspectRatio', 'none');
	svg.appendChild(path);
	scene.appendChild(svg);

	function resize() {
		var box = footer.getBoundingClientRect();
		var tab = title.getBoundingClientRect();
		var raised = Math.max(0, box.top - tab.top);
		var left = Math.max(0, tab.left - box.left);
		var right = Math.min(box.width, tab.right - box.left);
		var height = box.height + raised;
		// The scene and its border share one outline, with no edge beneath the raised tab.
		var top = [[0, raised], [left, raised], [left, 0], [right, 0], [right, raised], [box.width, raised]];
		scene.style.top = -(raised + footer.clientTop) + 'px';
		scene.style.clipPath = 'polygon(' + top.concat([[box.width, height], [0, height]]).map(function (point) {
			return point[0] + 'px ' + point[1] + 'px';
		}).join(', ') + ')';
		svg.setAttribute('viewBox', '0 0 ' + box.width + ' ' + height);
		// Keep the entire one-pixel stroke inside the clip, including the tab's top edge.
		var inset = [[0, raised + 0.5], [left + 0.5, raised + 0.5], [left + 0.5, 0.5],
			[right - 0.5, 0.5], [right - 0.5, raised + 0.5], [box.width, raised + 0.5]];
		path.setAttribute('d', inset.map(function (point, index) {
			return (index ? 'L' : 'M') + point[0] + ' ' + point[1];
		}).join(' '));
	}

	resize();
	var observer = new ResizeObserver(resize);
	observer.observe(footer);
	observer.observe(title);
}());

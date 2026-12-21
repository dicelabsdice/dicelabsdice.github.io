/*
	Escape Velocity by HTML5 UP
	html5up.net | @ajlkn
	Free for personal and commercial use under the CCA 3.0 license (html5up.net/license)
*/

(function($) {

	var	$window = $(window),
		$body = $('body');

	// Breakpoints.
		breakpoints({
			xlarge:  [ '1281px',  '1680px' ],
			large:   [ '981px',   '1280px' ],
			medium:  [ '737px',   '980px'  ],
			small:   [ null,      '736px'  ]
		});

	// Play initial animations on page load.
		$window.on('load', function() {
			window.setTimeout(function() {
				$body.removeClass('is-preload');
			}, 100);
		});

	// Dropdowns.
		$('#nav > ul').dropotron({
			// Let CSS own the single entrance fade; Dropotron only places/shows/hides.
			mode: 'instant',
			noOpenerFade: true,
			alignment: 'center',
			detach: false
		});
		$('#nav > ul > li.opener').on('mouseenter', function() {
			// Re-entering an already open button must cancel its pending hide timer.
			var $menu = $(this).children('ul');
			if ($menu.is(':visible'))
				$menu.triggerHandler('mouseenter');
		});
		var dropdownHide;
		$('#nav > ul').on('mouseenter', function() {
			window.clearTimeout(dropdownHide);
		}).on('mouseleave', function() {
			// Cover fast crossings over another opener before its hover delay expires.
			window.clearTimeout(dropdownHide);
			dropdownHide = window.setTimeout(function() { $('#nav > ul').trigger('doCollapseAll'); }, 250);
		});

	// Nav.

		// Title Bar.
			$(
				'<div id="titleBar">' +
					'<a href="#navPanel" class="toggle" aria-label="Menu" aria-controls="navPanel" aria-expanded="false"></a>' +
					'<span class="title">' + $('#logo h1').html() + '</span>' +
				'</div>'
			)
				.appendTo($body);

		// Panel.
			$(
				'<div id="navPanel">' +
					'<div class="nav-panel-header"><span>DICE LABS</span><button type="button" class="nav-panel-close"><span data-i18n="nav.close">Cerrar</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" /></svg></button></div>' +
					'<nav>' +
						(window.DiceMobileNav ? window.DiceMobileNav() : $('#nav').navList()) +
					'</nav>' +
				'</div>'
			)
				.appendTo($body)
				.panel({
					delay: 500,
					hideOnClick: true,
					hideOnSwipe: true,
					resetScroll: true,
					resetForms: true,
					side: 'left',
					target: $body,
					visibleClass: 'navPanel-visible'
				});
			$('#navPanel').prop('inert', true).on('click', '.nav-panel-close', function(event) {
				event.preventDefault();
				$body.removeClass('navPanel-visible');
				$('#titleBar .toggle').trigger('focus');
			});
			new MutationObserver(function() {
				var open = $body.hasClass('navPanel-visible');
				$('#titleBar .toggle').attr('aria-expanded', String(open));
				$('#navPanel').prop('inert', !open);
			}).observe(document.body, { attributes: true, attributeFilter: ['class'] });

})(jQuery);

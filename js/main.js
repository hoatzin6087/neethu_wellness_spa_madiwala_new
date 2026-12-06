(function ($) {
    "use strict";

    // Spinner
    var spinner = function () {
        setTimeout(function () {
            if ($('#spinner').length > 0) {
                $('#spinner').removeClass('show');
            }
        }, 1);
    };
    spinner();
    
    
    // Initiate the wowjs
    if (typeof WOW !== 'undefined') {
        new WOW().init();
    }


    // Sticky Navbar
    $(window).scroll(function () {
        if ($(this).scrollTop() > 300) {
            $('.sticky-top').addClass('bg-primary shadow-sm').css('top', '0px');
        } else {
            $('.sticky-top').removeClass('bg-primary shadow-sm').css('top', '-150px');
        }
    });
    
    
    // Back to top button (supports legacy .back-to-top and new #scrollToTop)
    $(window).on('scroll.backtop', function () {
        if ($(this).scrollTop() > 100) {
            $('.back-to-top, #scrollToTop, .footer_backtop').fadeIn('slow');
        } else {
            $('.back-to-top, #scrollToTop, .footer_backtop').fadeOut('slow');
        }
    });

    // click handler for both
    $(document).on('click', '#scrollToTop, .back-to-top, .footer_backtop', function (e) {
        e.preventDefault();
        var target = $($(this).attr('href'));
        if (target && target.length) {
            $('html, body').animate({ scrollTop: target.offset().top }, 900, 'easeInOutExpo');
        } else {
            $('html, body').animate({ scrollTop: 0 }, 900, 'easeInOutExpo');
        }
        return false;
    });


    // Countdown Timer
    function countDownTimer() {	
        var endTime = new Date("31 December 2023 10:00:00 GMT+00:00");
        endTime = (Date.parse(endTime) / 1000);

        var now = new Date();
        now = (Date.parse(now) / 1000);

        var timeLeft = endTime - now;

        var days = Math.floor(timeLeft / 86400);
        var hours = Math.floor((timeLeft - (days * 86400)) / 3600);
        var minutes = Math.floor((timeLeft - (days * 86400) - (hours * 3600)) / 60);
        var seconds = Math.floor((timeLeft - (days * 86400) - (hours * 3600) - (minutes * 60)));

        if (days < "10") {
            days = "0" + days;
        }
        if (hours < "10") {
            hours = "0" + hours;
        }
        if (minutes < "10") {
            minutes = "0" + minutes;
        }
        if (seconds < "10") {
            seconds = "0" + seconds;
        }

        $("#cdt-days").html(days + "<span>-Days-</span>");
        $("#cdt-hours").html(hours + "<span>-Hours-</span>");
        $("#cdt-minutes").html(minutes + "<span>-Mins-</span>");
        $("#cdt-seconds").html(seconds + "<span>-Secs-</span>");

    }

    if ($('#cdt-days, #cdt-hours, #cdt-minutes, #cdt-seconds').length) {
        setInterval(function () {
            countDownTimer();
        }, 1000);
    }


    // Testimonials carousel
    $('.testimonial-carousel').owlCarousel({
        autoplay: true,
        smartSpeed: 1000,
        loop: true,
        nav: false,
        dots: true,
        items: 1,
        dotsData: true,
    });
    
})(jQuery);

// Central WhatsApp enquiry links and consistent brand icons
(function () {
    'use strict';

    window.NEETHUS_BUSINESS_CONFIG = window.NEETHUS_BUSINESS_CONFIG || {
        whatsappNumber: '918296934892',
        telephone: '+918296934892',
        timeZone: 'Asia/Kolkata'
    };
    var WHATSAPP_NUMBER = window.NEETHUS_BUSINESS_CONFIG.whatsappNumber;

    var serviceMessages = {
        'ayurvedic-massage.html': 'Hi, I visited your website and would like to know more about Ayurvedic Massage.',
        'aroma-massage.html': 'Hi, I saw your Aroma Massage on your website. Could you share more details?',
        'thai-massage.html': 'Hi, I found your Thai Massage service on your website. I’d like to know more.',
        'swedish-massage.html': 'Hi, I visited your website and I’m interested in Swedish Massage. Could you share the details?',
        'deep-tissue-massage.html': 'Hi, I visited your website. Could you share more details about Deep Tissue Massage?',
        'four-hand-massage.html': 'Hi, I saw your Four Hand Massage on your website. Could you share the details?',
        'hot-stone-massage.html': 'Hi, I saw your Hot Stone Massage on your website. Could you share more details?',
        'head-shoulder-massage.html': 'Hi, I saw your Head, Neck and Shoulder Massage on your website. I’d like to know more.',
        'moroccan-bath-with-massage.html': 'Hi, I visited your website and I’m interested in Moroccan Bath with Massage. Could you share the details?',
        'jacuzzi-bath-with-massage.html': 'Hi, I visited your website and I’m interested in Jacuzzi Bath with Massage. Could you share the details?'
    };

    function createWhatsAppLink(message) {
        var cleanMessage = String(message || '')
            .replace(/\s*\(Via Website\)/gi, '')
            .replace(/\[Website\]/gi, '')
            .trim();

        if (!cleanMessage) {
            cleanMessage = 'Hi, I visited your website and would like to know more about your spa services.';
        }

        return 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(cleanMessage);
    }

    function serviceFromContext(link) {
        var container = link.closest('.container-fluid, .container, .col-lg-6, .col-lg-4');
        if (!container) return '';

        var serviceLink = container.querySelector('a[href$="ayurvedic-massage.html"], a[href$="aroma-massage.html"], a[href$="thai-massage.html"], a[href$="swedish-massage.html"], a[href$="deep-tissue-massage.html"], a[href$="four-hand-massage.html"], a[href$="hot-stone-massage.html"], a[href$="head-shoulder-massage.html"], a[href$="moroccan-bath-with-massage.html"], a[href$="jacuzzi-bath-with-massage.html"]');
        if (!serviceLink) return '';

        var href = serviceLink.getAttribute('href') || '';
        var match = href.match(/(ayurvedic-massage|aroma-massage|thai-massage|swedish-massage|deep-tissue-massage|four-hand-massage|hot-stone-massage|head-shoulder-massage|moroccan-bath-with-massage|jacuzzi-bath-with-massage)\.html/);
        return match ? match[1] + '.html' : '';
    }

    function messageForLink(link) {
        var page = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
        var text = (link.textContent || '').trim();
        var parent = link.closest('.footer, .container-fluid.bg-dark, .container-fluid.bg-white');
        var id = link.id || '';

        if (link.classList.contains('mobile-whatsapp-action')) {
            return 'Hi, I’m browsing your website and would like to check massage availability.';
        }

        if (parent && link.closest('.footer')) {
            return 'Hi, I visited your website and would like more information about your wellness spa.';
        }

        if (page === 'index.html') {
            if (link.classList.contains('btn-primary')) {
                if (text.toLowerCase().includes('offer')) {
                    return 'Hi, I saw your special offers on your website. Could you share more details?';
                }
            }

            var servicePage = serviceFromContext(link);
            if (servicePage && serviceMessages[servicePage]) {
                return serviceMessages[servicePage];
            }

            var lowerText = text.toLowerCase();
            if (lowerText.includes('whatsapp')) {
                return 'Hi, I visited your website and would like to know more about your spa services in Madiwala.';
            }
        }

        if (page === 'services.html') {
            var cardService = serviceFromContext(link);
            if (cardService && serviceMessages[cardService]) {
                return serviceMessages[cardService];
            }
            return 'Hi, I visited your website. Could you share details about your available massage services?';
        }

        if (page === 'contact.html') {
            return 'Hi, I found your contact details on your website. Could you share your spa timings and availability?';
        }

        if (page === 'about.html') {
            return 'Hi, I visited your website and would like to know more about Neethus Wellness Spa.';
        }

        if (serviceMessages[page]) {
            return serviceMessages[page];
        }

        if (page === 'gallery.html') {
            return 'Hi, I saw your spa gallery on your website. I’d like to know more about your facilities.';
        }

        if (id === 'scrollToTop') {
            return 'Hi, I found your spa through your website and would like to know more about your massage services.';
        }

        return 'Hi, I visited your website and would like to know more about your spa services.';
    }

    function initialiseWhatsAppLinks() {
        document.querySelectorAll('a[href*="wa.me"]').forEach(function (link) {
            if (link.hasAttribute('data-offer-action')) {
                return;
            }

            link.href = createWhatsAppLink(messageForLink(link));

            if (link.classList.contains('btn-square') || link.querySelector(':scope > i:only-child')) {
                return;
            }

            if (!link.querySelector('.fab.fa-whatsapp, i.fab.fa-whatsapp')) {
                var icon = document.createElement('i');
                icon.className = 'fab fa-whatsapp';
                icon.setAttribute('aria-hidden', 'true');
                link.insertBefore(icon, link.firstChild);
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialiseWhatsAppLinks);
    } else {
        initialiseWhatsAppLinks();
    }
})();

// Madiwala branch mobile contact actions
(function () {
    if (document.getElementById('madiwalaMobileActions')) return;
    var bar = document.createElement('div');
    bar.id = 'madiwalaMobileActions';
    bar.className = 'madiwala-mobile-actions';
    bar.innerHTML =
        '<a class="mobile-call-action" href="tel:+918296934892" aria-label="Call Neethus Wellness Spa Madiwala">' +
            '<i class="fa fa-phone" aria-hidden="true"></i><span>Call</span>' +
        '</a>' +
        '<a class="mobile-whatsapp-action" href="https://wa.me/918296934892?text=Hi%2C%20I%E2%80%99m%20browsing%20your%20website%20and%20would%20like%20to%20check%20massage%20availability." target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Neethus Wellness Spa Madiwala">' +
            '<i class="fab fa-whatsapp" aria-hidden="true"></i><span>WhatsApp</span>' +
        '</a>';
    document.body.appendChild(bar);
})();

// Rebalance the existing homepage service catalogue without changing the catalogue
(function () {
    var services = document.getElementById('services');
    if (!services) return;
    var preferred = [
        'swedish-massage.html',
        'deep-tissue-massage.html',
        'ayurvedic-massage.html',
        'thai-massage.html',
        'aroma-massage.html',
        'hot-stone-massage.html',
        'four-hand-massage.html',
        'head-shoulder-massage.html',
        'moroccan-bath-with-massage.html',
        'jacuzzi-bath-with-massage.html'
    ];
    var rank = {};
    preferred.forEach(function (page, index) { rank[page] = index; });

    var blocks = [];
    var node = services.nextElementSibling;
    while (node) {
        if (node.id === 'about') break;
        if (node.classList.contains('container-fluid') && node.querySelector('a[href$=".html"]')) {
            blocks.push(node);
        }
        node = node.nextElementSibling;
    }

    blocks.sort(function (a, b) {
        var aLink = a.querySelector('a[href$="-massage.html"], a[href$="-bath-with-massage.html"]');
        var bLink = b.querySelector('a[href$="-massage.html"], b[href$="-bath-with-massage.html"]');
        var aPage = aLink ? aLink.getAttribute('href') : '';
        var bPage = bLink ? bLink.getAttribute('href') : '';
        return (rank[aPage] === undefined ? 99 : rank[aPage]) - (rank[bPage] === undefined ? 99 : rank[bPage]);
    });

    var insertion = services;
    blocks.forEach(function (block) {
        insertion.after(block);
        insertion = block;
    });
})();

// Note: auto-scroll handled via CSS marquee below (no scrollLeft animation here)

// Staff image gallery: open images in the existing #imagePreviewModal with prev/next and captions
(function ($) {
    'use strict';

    var staffGallery = {
        images: [],
        index: 0,
        $modal: null,

        show: function (images, startIndex) {
            this.images = images || [];
            this.index = (typeof startIndex === 'number') ? startIndex : 0;
            this.$modal = $('#imagePreviewModal');
            this.render();
            this.bindEvents();
            this.$modal.modal('show');
        },

        render: function () {
            var item = this.images[this.index] || {};
            var src = item.src || '';
            var nationality = item.nationality || '';
            var name = item.name || '';
            var alt = item.alt || (name ? name + ', massage therapist at Neethus Wellness Spa, Madiwala, Hosur Road, Bengaluru' : 'Staff image preview');

            var html = '<div class="image-modal-wrapper position-relative">';
            if (this.images.length > 1) {
                html += '<div class="image-modal-nav prev" role="button" aria-label="Previous">‹</div>';
            }
            html += '<img src="' + src + '" alt="' + alt + '" class="img-fluid" style="max-height:80vh; width:auto; display:block;">';
            if (this.images.length > 1) {
                html += '<div class="image-modal-nav next" role="button" aria-label="Next">›</div>';
            }
            // caption placed inside wrapper so it can be positioned at bottom-center of image
            html += '<div class="image-caption text-center">';
            if (name) html += '<div class="caption-name">' + name + '</div>';
            if (nationality) html += '<div class="caption-nationality">' + nationality + '</div>';
            html += '</div>';

            html += '</div>';

            $('#imagePreviewModalBody').html(html);
        },

        bindEvents: function () {
            var self = this;
            // prev
            $('#imagePreviewModalBody').off('click.gallery').on('click.gallery', '.image-modal-nav.prev', function () {
                self.prev();
            });
            // next
            $('#imagePreviewModalBody').on('click.gallery', '.image-modal-nav.next', function () {
                self.next();
            });

            // keyboard
            $(document).off('keydown.gallery').on('keydown.gallery', function (e) {
                if (!self.$modal || !self.$modal.hasClass('show')) return;
                if (e.which === 37) { // left
                    self.prev();
                } else if (e.which === 39) { // right
                    self.next();
                }
            });

            // touch / mouse swipe support for modal (left -> next, right -> prev)
            (function () {
                var startX = 0, startY = 0, startTime = 0, isDown = false, isTouch = false;
                var threshold = 40; // px

                $('#imagePreviewModalBody')
                    .on('touchstart.gallery', function (ev) {
                        var t = ev.originalEvent.touches && ev.originalEvent.touches[0];
                        if (!t) return;
                        startX = t.clientX; startY = t.clientY; startTime = Date.now(); isTouch = true;
                    })
                    .on('touchend.gallery', function (ev) {
                        if (!isTouch) return; isTouch = false;
                        var t = ev.originalEvent.changedTouches && ev.originalEvent.changedTouches[0];
                        if (!t) return;
                        var dx = t.clientX - startX, dy = t.clientY - startY, dt = Date.now() - startTime;
                        if (Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 1200) {
                            if (dx < 0) self.next(); else self.prev();
                        }
                    })
                    .on('mousedown.gallery', function (ev) {
                        // left button only
                        if (ev.which !== 1) return;
                        isDown = true; startX = ev.clientX; startY = ev.clientY; startTime = Date.now(); ev.preventDefault();
                    })
                    .on('mouseup.gallery', function (ev) {
                        if (!isDown) return; isDown = false;
                        var dx = ev.clientX - startX, dy = ev.clientY - startY, dt = Date.now() - startTime;
                        if (Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 1200) {
                            if (dx < 0) self.next(); else self.prev();
                        }
                    })
                    .on('mouseleave.gallery', function () { isDown = false; });
            })();

            // cleanup on modal hide
            this.$modal.off('hidden.bs.modal.gallery').on('hidden.bs.modal.gallery', function () {
                // remove any gallery namespaced handlers and content
                $('#imagePreviewModalBody').off('.gallery').empty();
                $(document).off('keydown.gallery');
            });
        },

        prev: function () {
            this.index = (this.index - 1 + this.images.length) % this.images.length;
            this.render();
        },

        next: function () {
            this.index = (this.index + 1) % this.images.length;
            this.render();
        }
    };

    // Attach click handler to staff images
    $(document).ready(function () {
        $(document).on('click', '.staff-track .staff-card img', function (e) {
            e.preventDefault();
            var $cards = $('.staff-track .staff-card');
            var images = [];
            var seenSources = Object.create(null);

            $cards.each(function () {
                var $c = $(this);
                var src = $c.find('img').attr('src') || '';
                if (!src || seenSources[src]) return;
                seenSources[src] = true;
                images.push({
                    src: src,
                    alt: $c.find('img').attr('alt') || '',
                    nationality: $c.find('.staff-nationality').text().trim() || '',
                    name: $c.find('.staff-name').text().trim() || ''
                });
            });

            var clickedSrc = $(this).attr('src');
            var startIndex = 0;
            for (var i = 0; i < images.length; i++) {
                if (images[i].src === clickedSrc) { startIndex = i; break; }
            }

            staffGallery.show(images, startIndex);
        });

        // Attach click handler to Google profile gallery images to reuse staffGallery modal
        $(document).on('click', '.google-profile-gallery .image-slide img', function (e) {
            e.preventDefault();
            var $imgs = $('.google-profile-gallery .image-slide img');
            var images = [];

            $imgs.each(function () {
                images.push({ src: $(this).attr('src') });
            });

            var clickedSrc = $(this).attr('src');
            var startIndex = 0;
            for (var i = 0; i < images.length; i++) {
                if (images[i].src === clickedSrc) { startIndex = i; break; }
            }

            staffGallery.show(images, startIndex);
        });
    });

})(jQuery);

// Marquee init for the Google profile gallery.
(function ($) {
    'use strict';

    // also init marquee for Google gallery
    function initGoogleMarquee() {
        var $container = $('.image-slider-frame');
        var $track = $('.image-slider-track.google-profile-gallery');
        if (!$container.length || !$track.length) return;

        if ($track.data('marquee-initialized')) return;

        var origWidth = $track[0].scrollWidth;
        var containerW = $container.outerWidth();
        if (origWidth <= containerW) return;

        var originalHtml = $track.html();
        $track.append(originalHtml);

        var pxPerSec = 18;
        var duration = Math.max(8, Math.round(origWidth / pxPerSec));
        $track[0].style.setProperty('--marquee-duration', duration + 's');

        $track.addClass('marquee');
        $track.data('marquee-initialized', true);

        try { $container[0].style.setProperty('scroll-snap-type', 'none'); } catch (e) {}

        $(document).on('show.bs.modal.googleMarquee', function () { $track.css('animation-play-state', 'paused'); });
        $(document).on('hidden.bs.modal.googleMarquee', function () { $track.css('animation-play-state', 'running'); });
    }

    $(window).on('load', function () { setTimeout(initGoogleMarquee, 300); });
    // re-init on resize (debounced)
    var _marqueeTimer = null;
    $(window).on('resize', function () {
        clearTimeout(_marqueeTimer);
        _marqueeTimer = setTimeout(function () {
            // cleanup and re-init google gallery marquee
            var $gtrack = $('.image-slider-track.google-profile-gallery');
            if ($gtrack.length && $gtrack.data('marquee-initialized')) {
                $gtrack.removeClass('marquee');
                $gtrack.data('marquee-initialized', false);
                try { $('.image-slider-frame')[0].style.removeProperty('scroll-snap-type'); } catch (e) {}
                var gchildren = $gtrack.children();
                var ghalf = Math.floor(gchildren.length / 2);
                gchildren.slice(ghalf).remove();
            }
            initGoogleMarquee();
        }, 220);
    });

})(jQuery);

/* Contact card entrance trigger: add .animate-in when card scrolls into view */
(function () {
    'use strict';
    function initContactCardObserver() {
        var el = document.querySelector('.contact-single-card');
        if (!el) return;

        if ('IntersectionObserver' in window) {
            var obs = new IntersectionObserver(function (entries, observer) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        el.classList.add('animate-in');
                        observer.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.12 });
            obs.observe(el);
        } else {
            // fallback: add class after small delay
            setTimeout(function () { el.classList.add('animate-in'); }, 300);
        }
    }

    // init on DOMContentLoaded (safe for SPA static site)
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initContactCardObserver);
    } else {
        initContactCardObserver();
    }
})();


/* Navbar toggler icon animation: toggle .animate on click and sync with collapse events */
(function () {
    'use strict';
    function initNavbarToggler() {
        var $ = window.jQuery;
        var togglers = document.querySelectorAll('.navbar-toggler');
        if (!togglers || !togglers.length) return;

        togglers.forEach(function (btn) {
            var icon = btn.querySelector('.navbar-toggler-icon');
            if (!icon) return;

            // toggle visual state on click (optimistic)
            btn.addEventListener('click', function () {
                btn.classList.toggle('animate');
            });

            // sync with Bootstrap collapse events using jQuery if available
            var targetSelector = btn.getAttribute('data-bs-target') || btn.getAttribute('data-target');
            if (targetSelector && typeof $ !== 'undefined') {
                var $target = $(targetSelector);
                if ($target.length) {
                    // when collapse has fully opened, ensure toggler shows X
                    $target.on('shown.bs.collapse', function () { btn.classList.add('animate'); });
                    // when collapse has fully hidden, ensure toggler shows hamburger
                    $target.on('hidden.bs.collapse', function () { btn.classList.remove('animate'); });

                    // set initial state based on current collapse visibility
                    if ($target.hasClass('show')) {
                        btn.classList.add('animate');
                    } else {
                        btn.classList.remove('animate');
                    }
                }
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initNavbarToggler);
    } else {
        initNavbarToggler();
    }
})();


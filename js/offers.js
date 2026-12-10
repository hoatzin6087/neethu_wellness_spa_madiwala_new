(function () {
    'use strict';

    const offerConfiguration = {
        business: window.NEETHUS_BUSINESS_CONFIG,
        autoSlideIntervalMs: 3000,
        offers: [
            {
                id: 'full-body-massage-25-off',
                order: 1,
                image: 'img/optimized/offers/popup-one-1254.jpg',
                srcset: 'img/optimized/offers/popup-one-800.jpg 800w, img/optimized/offers/popup-one-1254.jpg 1254w',
                title: 'Full Body Massage — 25% Off',
                alt: '25% off Full Body Massage special offer at Neethus Wellness Spa',
                whatsappMessage: 'Hi, I saw your 25% off Full Body Massage offer on your website. I’d like to know more about this offer.',
                expirationAt: null,
                active: true
            },
            {
                id: 'jacuzzi-bath-massage-25-off',
                order: 2,
                image: 'img/optimized/offers/popup-two-1254.jpg',
                srcset: 'img/optimized/offers/popup-two-800.jpg 800w, img/optimized/offers/popup-two-1254.jpg 1254w',
                title: 'Jacuzzi Bath with Massage — 25% Off',
                alt: '25% off Jacuzzi Bath with Massage special offer at Neethus Wellness Spa',
                whatsappMessage: 'Hi, I saw your 25% off Jacuzzi Bath with Massage offer on your website. I’d like to know more about this offer.',
                expirationAt: null,
                active: true
            },
            {
                id: 'moroccan-bath-massage-25-off',
                order: 3,
                image: 'img/optimized/offers/popup-three-1254.jpg',
                srcset: 'img/optimized/offers/popup-three-800.jpg 800w, img/optimized/offers/popup-three-1254.jpg 1254w',
                title: 'Moroccan Bath with Massage — 25% Off',
                alt: '25% off Moroccan Bath with Massage special offer at Neethus Wellness Spa',
                whatsappMessage: 'Hi, I saw your 25% off Moroccan Bath with Massage offer on your website. I’d like to know more about this offer.',
                expirationAt: null,
                active: true
            }
        ]
    };

    window.NEETHUS_OFFERS = offerConfiguration;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const expirationCache = new Map();
    const pageName = window.location.pathname.split('/').pop().toLowerCase();
    const isHomePage = pageName === '' || pageName === 'index.html';
    const offersGrid = document.querySelector('[data-offers-grid]');
    const popup = document.getElementById('offerPopup');
    const popupDialog = popup && popup.querySelector('.offer-popup-dialog');
    const sliderFrame = popup && popup.querySelector('[data-offer-slider-frame]');
    const sliderTrack = popup && popup.querySelector('[data-offer-slider-track]');
    const dotsContainer = popup && popup.querySelector('[data-offer-slider-dots]');
    const popupWhatsApp = popup && popup.querySelector('[data-popup-whatsapp]');
    const popupCall = popup && popup.querySelector('[data-popup-call]');
    const popupCountdown = popup && popup.querySelector('[data-popup-countdown]');
    const popupCloseButton = popup && popup.querySelector('[data-offer-popup-close]');
    const STORAGE_KEY = 'neethusOfferPopupShown';

    let popupOffers = [];
    let currentSlide = 0;
    let autoplayTimer = null;
    let countdownTimer = null;
    let openTimer = null;
    let popupIsOpen = false;
    let manuallyChanged = false;
    let popupShownInMemory = false;
    let preloadTimer = null;
    let previousFocus = null;
    let previousOverflow = '';
    let backgroundStates = [];
    let touchStartX = null;

    function expirationTime(offer) {
        if (offer.expirationAt === null) {
            return null;
        }
        if (expirationCache.has(offer.id)) {
            return expirationCache.get(offer.id);
        }

        const localTimestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;
        const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(offer.expirationAt);
        const normalizedTimestamp = localTimestampPattern.test(offer.expirationAt)
            ? offer.expirationAt + '+05:30'
            : (hasTimezone ? offer.expirationAt : '');
        const parsed = normalizedTimestamp ? Date.parse(normalizedTimestamp) : NaN;
        const result = Number.isFinite(parsed) ? parsed : NaN;
        if (!Number.isFinite(result)) {
            console.error('Invalid expirationAt for offer "' + offer.id + '". Use an ISO timestamp with an explicit timezone or a local Asia/Kolkata time.');
        }
        expirationCache.set(offer.id, result);
        return result;
    }

    function isOfferActive(offer) {
        if (!offer.active) {
            return false;
        }
        const expiry = expirationTime(offer);
        return expiry === null || (Number.isFinite(expiry) && expiry > Date.now());
    }

    function activeOffers() {
        return offerConfiguration.offers
            .filter(isOfferActive)
            .sort(function (first, second) {
                return first.order - second.order;
            });
    }

    function whatsappHref(offer) {
        return 'https://wa.me/' + offerConfiguration.business.whatsappNumber + '?text=' + encodeURIComponent(offer.whatsappMessage);
    }

    function trackEvent(eventName, offer, source) {
        const parameters = {
            offer_id: offer ? offer.id : undefined,
            offer_title: offer ? offer.title : undefined,
            source: source
        };
        Object.keys(parameters).forEach(function (key) {
            if (parameters[key] === undefined) {
                delete parameters[key];
            }
        });

        if (typeof window.gtag === 'function') {
            window.gtag('event', eventName, parameters);
            return;
        }

        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push(Object.assign({ event: eventName }, parameters));
    }

    function buildCountdown(container) {
        const values = container.querySelector('[data-countdown-values]');
        if (!values) {
            return;
        }

        values.replaceChildren();
        ['Days', 'Hours', 'Minutes', 'Seconds'].forEach(function (label, index) {
            if (index > 0) {
                const separator = document.createElement('span');
                separator.className = 'offer-countdown-separator';
                separator.setAttribute('aria-hidden', 'true');
                separator.textContent = ':';
                values.appendChild(separator);
            }

            const unit = document.createElement('span');
            unit.className = 'offer-countdown-unit';
            const number = document.createElement('span');
            number.className = 'offer-countdown-number';
            number.setAttribute('data-countdown-' + label.toLowerCase(), '');
            number.textContent = '00';
            const unitLabel = document.createElement('span');
            unitLabel.className = 'offer-countdown-label';
            unitLabel.textContent = label;
            unit.append(number, unitLabel);
            values.appendChild(unit);
        });
    }

    function updateCountdown(container, offer) {
        if (!container || !offer || offer.expirationAt === null) {
            if (container) {
                container.hidden = true;
            }
            return false;
        }

        const expiry = expirationTime(offer);
        if (!Number.isFinite(expiry)) {
            container.hidden = true;
            return false;
        }

        const remaining = expiry - Date.now();
        if (remaining <= 0) {
            container.hidden = true;
            return true;
        }

        const totalSeconds = Math.floor(remaining / 1000);
        const parts = {
            days: Math.floor(totalSeconds / 86400),
            hours: Math.floor((totalSeconds % 86400) / 3600),
            minutes: Math.floor((totalSeconds % 3600) / 60),
            seconds: totalSeconds % 60
        };
        Object.keys(parts).forEach(function (key) {
            const value = container.querySelector('[data-countdown-' + key + ']');
            if (value) {
                value.textContent = String(parts[key]).padStart(2, '0');
            }
        });
        container.hidden = false;
        return false;
    }

    function createButton(label, href, className, action, offer) {
        const anchor = document.createElement('a');
        anchor.className = 'btn ' + className;
        anchor.href = href;
        anchor.setAttribute('data-offer-action', action);
        anchor.setAttribute('data-offer-id', offer.id);
        anchor.setAttribute('aria-label', label + ' about ' + offer.title);

        if (action === 'whatsapp') {
            anchor.target = '_blank';
            anchor.rel = 'noopener noreferrer';
        }

        const icon = document.createElement('i');
        icon.className = action === 'whatsapp' ? 'fab fa-whatsapp' : 'fa fa-phone';
        icon.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = label;
        anchor.append(icon, text);
        return anchor;
    }

    function renderOfferCards() {
        if (!offersGrid) {
            return;
        }

        offersGrid.replaceChildren();
        const offers = activeOffers();
        if (!offers.length) {
            const emptyState = document.createElement('p');
            emptyState.className = 'col-12 offers-empty-state';
            emptyState.textContent = 'There are no active offers at this time. Please contact our team for current availability.';
            offersGrid.appendChild(emptyState);
            return;
        }

        offers.forEach(function (offer) {
            const column = document.createElement('div');
            column.className = 'col-12 col-md-6 col-lg-4';
            const card = document.createElement('article');
            card.className = 'offer-card';
            card.setAttribute('data-offer-card', '');
            card.setAttribute('data-offer-id', offer.id);
            card.setAttribute('aria-label', offer.title);

            const imageFrame = document.createElement('div');
            imageFrame.className = 'offer-card-image';
            const image = document.createElement('img');
            image.srcset = offer.srcset;
            image.sizes = '(min-width: 992px) 360px, (min-width: 768px) 50vw, 100vw';
            image.alt = offer.alt;
            image.width = 1254;
            image.height = 1254;
            image.loading = 'lazy';
            image.decoding = 'async';
            image.src = offer.image;
            imageFrame.appendChild(image);

            const actions = document.createElement('div');
            actions.className = 'offer-card-actions';
            actions.append(
                createButton('WhatsApp', whatsappHref(offer), 'btn-whatsapp', 'whatsapp', offer),
                createButton('Call Now', 'tel:' + offerConfiguration.business.telephone, 'btn-call', 'call', offer)
            );

            const countdown = document.createElement('div');
            countdown.className = 'offer-countdown';
            countdown.setAttribute('data-card-countdown', '');
            countdown.hidden = true;
            const heading = document.createElement('span');
            heading.className = 'offer-countdown-title';
            heading.textContent = 'OFFER ENDS IN';
            const timerValues = document.createElement('div');
            timerValues.className = 'offer-countdown-values';
            timerValues.setAttribute('data-countdown-values', '');
            countdown.append(heading, timerValues);
            buildCountdown(countdown);

            card.append(imageFrame, actions, countdown);
            column.appendChild(card);
            offersGrid.appendChild(column);
        });
        refreshCountdowns();
    }

    function refreshCountdowns() {
        let expired = false;
        if (offersGrid) {
            offersGrid.querySelectorAll('[data-offer-card]').forEach(function (card) {
                const offer = offerConfiguration.offers.find(function (item) {
                    return item.id === card.getAttribute('data-offer-id');
                });
                if (!offer || !isOfferActive(offer)) {
                    card.parentElement.hidden = true;
                    expired = true;
                } else if (updateCountdown(card.querySelector('[data-card-countdown]'), offer)) {
                    card.parentElement.hidden = true;
                    expired = true;
                }
            });
        }

        if (popupIsOpen && popupOffers[currentSlide]) {
            if (updateCountdown(popupCountdown, popupOffers[currentSlide])) {
                refreshExpiredPopupOffers();
                expired = true;
            }
        }

        const hasVisibleCards = offersGrid && Array.from(offersGrid.querySelectorAll('[data-offer-card]')).some(function (card) {
            return !card.parentElement.hidden;
        });
        if (expired && offersGrid && !hasVisibleCards) {
            renderOfferCards();
        }
        syncCountdownTimer();
    }

    function hasCountdowns() {
        return offerConfiguration.offers.some(function (offer) {
            return isOfferActive(offer) && Number.isFinite(expirationTime(offer));
        });
    }

    function syncCountdownTimer() {
        const shouldRun = (popupIsOpen || Boolean(offersGrid)) && hasCountdowns();
        if (shouldRun && countdownTimer === null) {
            countdownTimer = window.setInterval(refreshCountdowns, 1000);
        } else if (!shouldRun && countdownTimer !== null) {
            window.clearInterval(countdownTimer);
            countdownTimer = null;
        }
    }

    function buildPopupSlides() {
        popupOffers = activeOffers();
        sliderTrack.replaceChildren();
        dotsContainer.replaceChildren();

        popupOffers.forEach(function (offer, index) {
            const slide = document.createElement('div');
            slide.className = 'offer-slider-slide';
            slide.setAttribute('role', 'group');
            slide.setAttribute('aria-label', 'Offer ' + (index + 1) + ' of ' + popupOffers.length + ': ' + offer.title);
            const image = document.createElement('img');
            image.dataset.popupSrcset = offer.srcset;
            image.dataset.popupSrc = offer.image;
            image.alt = offer.alt;
            image.width = 1254;
            image.height = 1254;
            image.loading = 'lazy';
            image.decoding = 'async';
            slide.appendChild(image);
            sliderTrack.appendChild(slide);

            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'offer-slider-dot';
            dot.setAttribute('data-offer-dot', String(index));
            dot.setAttribute('aria-label', 'Show ' + offer.title);
            dot.setAttribute('aria-pressed', 'false');
            dotsContainer.appendChild(dot);
        });
    }

    function loadPopupSlide(index, priority) {
        const image = sliderTrack.querySelectorAll('.offer-slider-slide img')[index];
        if (!image) {
            return;
        }

        image.fetchPriority = priority;
        if (image.dataset.loaded === 'true') {
            return;
        }

        image.loading = 'eager';
        image.srcset = image.dataset.popupSrcset;
        image.sizes = '(min-width: 768px) 700px, 92vw';
        image.src = image.dataset.popupSrc;
        image.dataset.loaded = 'true';
    }

    function scheduleUpcomingPopupSlide() {
        if (preloadTimer !== null) {
            window.clearTimeout(preloadTimer);
            preloadTimer = null;
        }
        if (!popupIsOpen || popupOffers.length < 2 || (reducedMotion && !manuallyChanged)) {
            return;
        }

        const expectedSlide = currentSlide;
        preloadTimer = window.setTimeout(function () {
            preloadTimer = null;
            if (popupIsOpen && currentSlide === expectedSlide) {
                loadPopupSlide((currentSlide + 1) % popupOffers.length, 'low');
            }
        }, 1000);
    }

    function renderPopupSlide(index, trackView) {
        if (!popupOffers.length) {
            return;
        }

        currentSlide = (index + popupOffers.length) % popupOffers.length;
        const offer = popupOffers[currentSlide];
        loadPopupSlide(currentSlide, 'high');
        sliderTrack.style.transform = 'translate3d(-' + (currentSlide * 100) + '%, 0, 0)';
        dotsContainer.querySelectorAll('[data-offer-dot]').forEach(function (dot, dotIndex) {
            dot.setAttribute('aria-pressed', dotIndex === currentSlide ? 'true' : 'false');
        });
        popupWhatsApp.href = whatsappHref(offer);
        popupWhatsApp.setAttribute('aria-label', 'WhatsApp about ' + offer.title);
        popupCall.href = 'tel:' + offerConfiguration.business.telephone;
        popupCall.setAttribute('aria-label', 'Call now about ' + offer.title);
        sliderFrame.setAttribute('aria-label', 'Current offer: ' + offer.title);
        if (popupCountdown) {
            updateCountdown(popupCountdown, offer);
        }
        if (trackView) {
            trackEvent('offer_slide_viewed', offer, 'homepage_popup');
        }
        scheduleUpcomingPopupSlide();
    }

    function stopAutoplay() {
        if (autoplayTimer !== null) {
            window.clearInterval(autoplayTimer);
            autoplayTimer = null;
        }
    }

    function startAutoplay() {
        stopAutoplay();
        if (!popupIsOpen || manuallyChanged || reducedMotion || document.hidden || popupOffers.length < 2) {
            return;
        }

        autoplayTimer = window.setInterval(function () {
            renderPopupSlide(currentSlide + 1, true);
        }, Math.max(1000, Number(offerConfiguration.autoSlideIntervalMs) || 3000));
    }

    function manualSlide(index) {
        manuallyChanged = true;
        stopAutoplay();
        sliderFrame.setAttribute('aria-live', 'polite');
        renderPopupSlide(index, index !== currentSlide);
    }

    function markPopupAsShown() {
        popupShownInMemory = true;
        try {
            window.localStorage.setItem(STORAGE_KEY, 'true');
        } catch (error) {
            console.warn('Could not save the offer popup first-visit state to localStorage.', error);
        }
    }

    function popupWasShown() {
        try {
            return window.localStorage.getItem(STORAGE_KEY) === 'true';
        } catch (error) {
            console.warn('Could not read the offer popup first-visit state from localStorage.', error);
            return popupShownInMemory;
        }
    }

    function focusableElements() {
        return Array.from(popupDialog.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
            .filter(function (element) {
                return element.offsetParent !== null;
            });
    }

    function isolateBackground() {
        backgroundStates = Array.from(document.body.children)
            .filter(function (element) {
                return element !== popup;
            })
            .map(function (element) {
                const state = {
                    element: element,
                    inert: element.hasAttribute('inert'),
                    ariaHidden: element.getAttribute('aria-hidden')
                };
                element.setAttribute('inert', '');
                element.setAttribute('aria-hidden', 'true');
                return state;
            });
    }

    function restoreBackground() {
        backgroundStates.forEach(function (state) {
            if (!state.inert) {
                state.element.removeAttribute('inert');
            }
            if (state.ariaHidden === null) {
                state.element.removeAttribute('aria-hidden');
            } else {
                state.element.setAttribute('aria-hidden', state.ariaHidden);
            }
        });
        backgroundStates = [];
    }

    function handlePopupKeydown(event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            closePopup();
            return;
        }
        if (event.key === 'ArrowRight') {
            event.preventDefault();
            manualSlide(currentSlide + 1);
            return;
        }
        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            manualSlide(currentSlide - 1);
            return;
        }
        if (event.key === 'Tab') {
            const focusable = focusableElements();
            if (!focusable.length) {
                event.preventDefault();
                popupDialog.focus();
                return;
            }
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    }

    function handleVisibilityChange() {
        if (document.hidden) {
            stopAutoplay();
        } else {
            startAutoplay();
        }
    }

    function handlePopupInteraction(event) {
        const button = event.target.closest('[data-offer-previous], [data-offer-next], [data-offer-dot]');
        if (!button || !popup.contains(button)) {
            return;
        }

        if (button.hasAttribute('data-offer-previous')) {
            manualSlide(currentSlide - 1);
        } else if (button.hasAttribute('data-offer-next')) {
            manualSlide(currentSlide + 1);
        } else {
            manualSlide(Number(button.getAttribute('data-offer-dot')));
        }
    }

    function handlePopupBackdropClick(event) {
        if (event.target.hasAttribute('data-offer-popup-backdrop')) {
            closePopup();
        }
    }

    function handlePopupWhatsAppClick() {
        trackEvent('popup_whatsapp_click', popupOffers[currentSlide], 'homepage_popup');
    }

    function handlePopupCallClick() {
        trackEvent('popup_call_click', popupOffers[currentSlide], 'homepage_popup');
    }

    function handleTouchStart(event) {
        if (event.pointerType === 'touch') {
            touchStartX = event.clientX;
        }
    }

    function handleTouchEnd(event) {
        if (touchStartX === null || event.pointerType !== 'touch') {
            touchStartX = null;
            return;
        }
        const delta = event.clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(delta) >= 45) {
            manualSlide(currentSlide + (delta < 0 ? 1 : -1));
        }
    }

    function attachPopupListeners() {
        popupCloseButton.addEventListener('click', closePopup);
        popup.addEventListener('click', handlePopupInteraction);
        popup.addEventListener('click', handlePopupBackdropClick);
        document.addEventListener('keydown', handlePopupKeydown);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        sliderFrame.addEventListener('pointerdown', handleTouchStart);
        sliderFrame.addEventListener('pointerup', handleTouchEnd);
        sliderFrame.addEventListener('pointercancel', handleTouchEnd);
        popupWhatsApp.addEventListener('click', handlePopupWhatsAppClick);
        popupCall.addEventListener('click', handlePopupCallClick);
    }

    function detachPopupListeners() {
        popupCloseButton.removeEventListener('click', closePopup);
        popup.removeEventListener('click', handlePopupInteraction);
        popup.removeEventListener('click', handlePopupBackdropClick);
        document.removeEventListener('keydown', handlePopupKeydown);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        sliderFrame.removeEventListener('pointerdown', handleTouchStart);
        sliderFrame.removeEventListener('pointerup', handleTouchEnd);
        sliderFrame.removeEventListener('pointercancel', handleTouchEnd);
        popupWhatsApp.removeEventListener('click', handlePopupWhatsAppClick);
        popupCall.removeEventListener('click', handlePopupCallClick);
    }

    function openPopup() {
        if (popupIsOpen || !popup || popupWasShown()) {
            return;
        }

        buildPopupSlides();
        if (!popupOffers.length) {
            return;
        }

        popupIsOpen = true;
        manuallyChanged = false;
        previousFocus = document.activeElement;
        previousOverflow = document.documentElement.style.overflow;
        isolateBackground();
        document.documentElement.style.overflow = 'hidden';
        popup.hidden = false;
        popup.setAttribute('aria-hidden', 'false');
        renderPopupSlide(0, false);
        attachPopupListeners();

        window.requestAnimationFrame(function () {
            if (!popupIsOpen) {
                return;
            }
            popup.classList.add('is-open');
            popupCloseButton.focus();
            markPopupAsShown();
            trackEvent('offer_popup_impression', popupOffers[0], 'homepage_popup');
            trackEvent('offer_slide_viewed', popupOffers[0], 'homepage_popup');
            startAutoplay();
            syncCountdownTimer();
        });
    }

    function closePopup() {
        if (!popupIsOpen) {
            return;
        }

        popupIsOpen = false;
        popup.classList.remove('is-open');
        popup.setAttribute('aria-hidden', 'true');
        stopAutoplay();
        if (preloadTimer !== null) {
            window.clearTimeout(preloadTimer);
            preloadTimer = null;
        }
        detachPopupListeners();
        if (countdownTimer !== null && !offersGrid) {
            window.clearInterval(countdownTimer);
            countdownTimer = null;
        }
        document.documentElement.style.overflow = previousOverflow;
        restoreBackground();
        if (previousFocus && typeof previousFocus.focus === 'function' && document.contains(previousFocus)) {
            previousFocus.focus();
        }
        window.setTimeout(function () {
            if (!popupIsOpen) {
                popup.hidden = true;
            }
        }, reducedMotion ? 0 : 250);
    }

    function refreshExpiredPopupOffers() {
        popupOffers = activeOffers();
        if (!popupOffers.length) {
            closePopup();
            return;
        }
        buildPopupSlides();
        currentSlide = Math.min(currentSlide, popupOffers.length - 1);
        renderPopupSlide(currentSlide, true);
    }

    function initOfferCards() {
        if (!offersGrid) {
            return;
        }
        renderOfferCards();
        offersGrid.addEventListener('click', function (event) {
            const link = event.target.closest('[data-offer-action]');
            if (!link || !offersGrid.contains(link)) {
                return;
            }
            const offer = offerConfiguration.offers.find(function (item) {
                return item.id === link.getAttribute('data-offer-id');
            });
            if (offer) {
                trackEvent(link.getAttribute('data-offer-action') === 'whatsapp' ? 'offers_whatsapp_click' : 'offers_call_click', offer, 'offers_page');
            }
        });
        trackEvent('offers_page_view', null, 'offers_page');
        syncCountdownTimer();
    }

    function scheduleFirstVisitPopup() {
        if (!popup || !isHomePage || popupWasShown()) {
            return;
        }

        openTimer = window.setTimeout(function () {
            openTimer = null;
            if (!document.hidden && document.visibilityState !== 'prerender') {
                openPopup();
            }
        }, 1000);
    }

    function handlePageHide() {
        if (openTimer !== null) {
            window.clearTimeout(openTimer);
            openTimer = null;
        }
        closePopup();
    }

    function init() {
        if (offersGrid) {
            initOfferCards();
        }
        if (popup) {
            buildCountdown(popupCountdown);
            scheduleFirstVisitPopup();
            window.addEventListener('pagehide', handlePageHide, { once: true });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();

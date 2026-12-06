(function () {
    'use strict';

    const slider = document.querySelector('.staff-slider');
    const track = slider && slider.querySelector('.staff-track');
    if (!slider || !track) {
        return;
    }

    const cards = Array.from(track.querySelectorAll('.staff-card'));
    if (!cards.length) {
        return;
    }

    const settings = {
        intervalMs: 3000,
        autoplayDurationMs: 900,
        settleMinMs: 250,
        settleMaxMs: 400,
        activeScale: 1.1,
        sideScale: 0.82,
        farScale: 0.64,
        sideRotationDegrees: 18
    };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cardStates = new WeakMap();
    let position = 0;
    let step = 280;
    let cardHeight = 0;
    let isDesktop = false;
    let autoplayTimer = null;
    let wheelFinishTimer = null;
    let clickResetTimer = null;
    let resizeFrame = null;
    let frameId = null;
    let animation = null;
    let intersectionObserver = null;
    let isVisible = false;
    let isInteracting = false;
    let pointer = null;
    let pendingWheelDelta = 0;
    let wheelVelocity = 0;
    let lastWheelTime = 0;
    let suppressNextClick = false;

    slider.classList.add('staff-coverflow');
    slider.setAttribute('role', 'region');
    slider.setAttribute('aria-roledescription', 'carousel');
    slider.setAttribute('aria-label', 'Massage therapist profiles');
    slider.setAttribute('tabindex', '0');
    track.setAttribute('aria-live', 'off');
    cards.forEach(function (card, index) {
        card.setAttribute('role', 'group');
        card.setAttribute('aria-roledescription', 'slide');
        card.setAttribute('aria-label', 'Therapist ' + (index + 1) + ' of ' + cards.length + ': ' + card.querySelector('.staff-name').textContent.trim());
        const image = card.querySelector('img');
        if (image) {
            image.draggable = false;
        }
        cardStates.set(card, { visible: null, active: null, shadowLevel: null });
    });

    function signedDistance(index) {
        let distance = index - position;
        const half = cards.length / 2;
        if (distance > half) {
            distance -= cards.length;
        } else if (distance < -half) {
            distance += cards.length;
        }
        return distance;
    }

    function interpolate(distance, points) {
        if (distance <= points[0][0]) {
            return points[0][1];
        }
        for (let index = 1; index < points.length; index += 1) {
            const previous = points[index - 1];
            const current = points[index];
            if (distance <= current[0]) {
                const progress = (distance - previous[0]) / (current[0] - previous[0]);
                return previous[1] + (current[1] - previous[1]) * progress;
            }
        }
        return points[points.length - 1][1];
    }

    function nearestIndex() {
        return ((Math.round(position) % cards.length) + cards.length) % cards.length;
    }

    function measure() {
        const width = slider.clientWidth;
        isDesktop = width >= 768;
        const cardWidth = cards[0].offsetWidth || Math.min(window.innerWidth * (isDesktop ? 0.28 : 0.64), 280);
        step = Math.max(1, cardWidth * (isDesktop ? 0.9 : 1));
        cardHeight = cards.reduce(function (tallest, card) {
            return Math.max(tallest, card.offsetHeight);
        }, 0);
        track.style.height = Math.ceil(cardHeight * settings.activeScale + 112) + 'px';
    }

    function positionCards() {
        const activeCardIndex = nearestIndex();
        const visibleDistance = isDesktop ? 2.25 : 1.5;

        cards.forEach(function (card, index) {
            const distance = signedDistance(index);
            const absoluteDistance = Math.abs(distance);
            const active = index === activeCardIndex;
            const scale = interpolate(absoluteDistance, [
                [0, settings.activeScale],
                [1, settings.sideScale],
                [2, settings.farScale]
            ]);
            const verticalOffset = interpolate(absoluteDistance, [[0, 0], [1, 24], [2, 46]]);
            const depth = interpolate(absoluteDistance, [[0, 56], [1, -64], [2, -138]]);
            const rotation = Math.sign(distance) * interpolate(absoluteDistance, [
                [0, 0],
                [1, settings.sideRotationDegrees],
                [2, settings.sideRotationDegrees]
            ]);
            const opacity = interpolate(absoluteDistance, [
                [0, 1],
                [1, 0.82],
                [2, 0.38],
                [visibleDistance, 0]
            ]);
            const visible = reducedMotion.matches
                ? active
                : absoluteDistance < visibleDistance && opacity > 0;
            const cardScale = reducedMotion.matches && !active ? 0.72 : scale;
            const shadowLevel = active ? 2 : 1;
            const state = cardStates.get(card);

            card.style.transform = 'translate3d(-50%, -50%, 0) translate3d(' +
                (-distance * step) + 'px, ' + verticalOffset + 'px, ' + depth + 'px) rotateY(' +
                rotation + 'deg) scale(' + cardScale + ')';
            card.style.opacity = visible ? String(opacity) : '0';
            card.style.zIndex = String(Math.round(100 - absoluteDistance * 10));
            if (state.visible !== visible) {
                card.setAttribute('aria-hidden', visible ? 'false' : 'true');
                card.inert = !visible;
                card.style.willChange = visible && !reducedMotion.matches ? 'transform, opacity' : 'auto';
                state.visible = visible;
            }
            if (state.shadowLevel !== shadowLevel) {
                card.style.setProperty('--coverflow-shadow', active
                    ? '0 18px 34px rgba(3, 28, 22, 0.32), 0 0 0 1px rgba(212, 175, 106, 0.16)'
                    : '0 10px 24px rgba(3, 28, 22, 0.16)');
                state.shadowLevel = shadowLevel;
            }
            if (state.active !== active) {
                card.classList.toggle('is-coverflow-active', active);
                state.active = active;
            }
        });
    }

    function queueFrame() {
        if (frameId === null) {
            frameId = window.requestAnimationFrame(renderFrame);
        }
    }

    function applyPointerMovement() {
        if (!pointer || !pointer.horizontal) {
            return;
        }
        const deltaX = pointer.latestX - pointer.renderedX;
        if (deltaX !== 0) {
            position += deltaX / step;
            pointer.renderedX = pointer.latestX;
            positionCards();
        }
    }

    function applyWheelMovement() {
        if (pendingWheelDelta === 0) {
            return;
        }
        position -= pendingWheelDelta / step;
        pendingWheelDelta = 0;
        positionCards();
    }

    function renderFrame(now) {
        frameId = null;
        applyPointerMovement();
        applyWheelMovement();

        if (animation) {
            const progress = Math.min(1, (now - animation.startedAt) / animation.duration);
            const eased = 1 - Math.pow(1 - progress, 3);
            position = animation.from + (animation.to - animation.from) * eased;
            positionCards();

            if (progress === 1) {
                position = animation.to;
                positionCards();
                const complete = animation.complete;
                animation = null;
                if (complete) {
                    complete();
                }
            } else {
                queueFrame();
            }
        }
    }

    function cancelFrame() {
        if (frameId !== null) {
            window.cancelAnimationFrame(frameId);
            frameId = null;
        }
    }

    function cancelAnimation() {
        animation = null;
    }

    function animateTo(target, duration, complete) {
        cancelAnimation();
        if (reducedMotion.matches || duration <= 0 || target === position) {
            position = target;
            positionCards();
            if (complete) {
                complete();
            }
            return;
        }
        animation = {
            from: position,
            to: target,
            startedAt: performance.now(),
            duration: duration,
            complete: complete
        };
        queueFrame();
    }

    function finishInteraction() {
        isInteracting = false;
        slider.classList.remove('is-coverflow-dragging');
        startAutoplay();
    }

    function settle(velocity) {
        const projectedPosition = position + Math.max(-0.65, Math.min(0.65, velocity * 0.12));
        const target = Math.round(projectedPosition);
        const distance = Math.abs(target - position);
        const duration = reducedMotion.matches
            ? 0
            : Math.min(settings.settleMaxMs, Math.max(settings.settleMinMs, 250 + distance * 150));
        animateTo(target, duration, finishInteraction);
    }

    function stopAutoplay() {
        if (autoplayTimer !== null) {
            window.clearInterval(autoplayTimer);
            autoplayTimer = null;
        }
    }

    function canAutoplay() {
        return isVisible && !document.hidden && !isInteracting && !reducedMotion.matches && cards.length > 1;
    }

    function startAutoplay() {
        stopAutoplay();
        if (!canAutoplay()) {
            return;
        }
        autoplayTimer = window.setInterval(function () {
            animateTo(Math.round(position) + 1, settings.autoplayDurationMs);
        }, settings.intervalMs);
    }

    function beginInteraction() {
        isInteracting = true;
        stopAutoplay();
        cancelAnimation();
    }

    function pointerVelocity(samples) {
        if (samples.length < 2) {
            return 0;
        }
        const newest = samples[samples.length - 1];
        let oldest = newest;
        for (let index = samples.length - 2; index >= 0; index -= 1) {
            oldest = samples[index];
            if (newest.time - oldest.time >= 35) {
                break;
            }
        }
        const elapsed = newest.time - oldest.time;
        return elapsed > 0 ? (newest.x - oldest.x) / elapsed / step * 1000 : 0;
    }

    function handlePointerDown(event) {
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }
        if (pointer) {
            return;
        }
        beginInteraction();
        pointer = {
            id: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            latestX: event.clientX,
            renderedX: event.clientX,
            horizontal: false,
            samples: [{ x: event.clientX, time: performance.now() }]
        };
        if (event.pointerType === 'mouse') {
            slider.setPointerCapture(event.pointerId);
        }
    }

    function handlePointerMove(event) {
        if (!pointer || pointer.id !== event.pointerId) {
            return;
        }
        const deltaX = event.clientX - pointer.startX;
        const deltaY = event.clientY - pointer.startY;
        if (!pointer.horizontal) {
            if (Math.abs(deltaX) < 6 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.15) {
                return;
            }
            pointer.horizontal = true;
            slider.classList.add('is-coverflow-dragging');
            if (event.pointerType !== 'mouse' && slider.setPointerCapture) {
                slider.setPointerCapture(event.pointerId);
            }
        }

        pointer.latestX = event.clientX;
        const now = performance.now();
        pointer.samples.push({ x: event.clientX, time: now });
        while (pointer.samples.length > 2 && now - pointer.samples[0].time > 120) {
            pointer.samples.shift();
        }
        queueFrame();
    }

    function flushPointerMovement(event) {
        if (!pointer || !pointer.horizontal) {
            return;
        }
        cancelFrame();
        pointer.latestX = event.clientX;
        applyPointerMovement();
        positionCards();
    }

    function suppressClick() {
        suppressNextClick = true;
        if (clickResetTimer !== null) {
            window.clearTimeout(clickResetTimer);
        }
        clickResetTimer = window.setTimeout(function () {
            suppressNextClick = false;
            clickResetTimer = null;
        }, 500);
    }

    function handlePointerUp(event) {
        if (!pointer || pointer.id !== event.pointerId) {
            return;
        }
        const finishedPointer = pointer;
        const dragged = finishedPointer.horizontal;
        flushPointerMovement(event);
        if (slider.hasPointerCapture && slider.hasPointerCapture(event.pointerId)) {
            slider.releasePointerCapture(event.pointerId);
        }
        pointer = null;

        if (dragged) {
            finishedPointer.samples.push({ x: event.clientX, time: performance.now() });
            suppressClick();
            slider.classList.remove('is-coverflow-dragging');
            settle(pointerVelocity(finishedPointer.samples));
        } else {
            finishInteraction();
        }
    }

    function handlePointerCancel(event) {
        if (!pointer || (event && pointer.id !== event.pointerId)) {
            return;
        }
        const cancelledPointer = pointer;
        if (cancelledPointer.horizontal && event && Number.isFinite(event.clientX)) {
            flushPointerMovement(event);
            cancelledPointer.samples.push({ x: event.clientX, time: performance.now() });
        }
        pointer = null;
        if (cancelledPointer.horizontal) {
            slider.classList.remove('is-coverflow-dragging');
            settle(pointerVelocity(cancelledPointer.samples));
        } else {
            finishInteraction();
        }
    }

    function handleKeydown(event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
            return;
        }
        event.preventDefault();
        beginInteraction();
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        animateTo(Math.round(position) + direction, reducedMotion.matches ? 0 : settings.settleMinMs, finishInteraction);
    }

    function handleDragStart(event) {
        event.preventDefault();
    }

    function handleClick(event) {
        if (!suppressNextClick) {
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        suppressNextClick = false;
        if (clickResetTimer !== null) {
            window.clearTimeout(clickResetTimer);
            clickResetTimer = null;
        }
    }

    function normalizedWheelDelta(event) {
        if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
            return event.deltaX * 16;
        }
        if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
            return event.deltaX * slider.clientWidth;
        }
        return event.deltaX;
    }

    function finishWheelInteraction() {
        wheelFinishTimer = null;
        applyWheelMovement();
        settle(wheelVelocity);
    }

    function handleWheel(event) {
        const deltaX = normalizedWheelDelta(event);
        if (Math.abs(deltaX) < 2 || Math.abs(deltaX) <= Math.abs(event.deltaY)) {
            return;
        }
        event.preventDefault();
        if (!isInteracting) {
            beginInteraction();
        }
        const now = performance.now();
        const elapsed = lastWheelTime ? now - lastWheelTime : 16;
        wheelVelocity = elapsed > 0 ? (-deltaX / step) / elapsed * 1000 : 0;
        lastWheelTime = now;
        pendingWheelDelta += deltaX;
        queueFrame();
        if (wheelFinishTimer !== null) {
            window.clearTimeout(wheelFinishTimer);
        }
        wheelFinishTimer = window.setTimeout(finishWheelInteraction, 140);
    }

    function handleVisibilityChange() {
        startAutoplay();
    }

    function handleMotionPreferenceChange() {
        if (reducedMotion.matches) {
            stopAutoplay();
            cancelAnimation();
            position = Math.round(position);
        }
        positionCards();
        startAutoplay();
    }

    function handleResize() {
        if (resizeFrame !== null) {
            window.cancelAnimationFrame(resizeFrame);
        }
        resizeFrame = window.requestAnimationFrame(function () {
            resizeFrame = null;
            measure();
            positionCards();
        });
    }

    function observeVisibility() {
        if (!('IntersectionObserver' in window)) {
            isVisible = true;
            startAutoplay();
            return;
        }
        intersectionObserver = new IntersectionObserver(function (entries) {
            isVisible = entries.some(function (entry) {
                return entry.isIntersecting;
            });
            startAutoplay();
        }, { threshold: 0.12 });
        intersectionObserver.observe(slider);
    }

    function destroy() {
        stopAutoplay();
        cancelFrame();
        if (wheelFinishTimer !== null) {
            window.clearTimeout(wheelFinishTimer);
        }
        if (clickResetTimer !== null) {
            window.clearTimeout(clickResetTimer);
        }
        if (resizeFrame !== null) {
            window.cancelAnimationFrame(resizeFrame);
        }
        if (intersectionObserver) {
            intersectionObserver.disconnect();
        }
        window.removeEventListener('resize', handleResize);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        slider.removeEventListener('pointerdown', handlePointerDown);
        slider.removeEventListener('pointermove', handlePointerMove);
        slider.removeEventListener('pointerup', handlePointerUp);
        slider.removeEventListener('pointercancel', handlePointerCancel);
        slider.removeEventListener('lostpointercapture', handlePointerCancel);
        slider.removeEventListener('keydown', handleKeydown);
        slider.removeEventListener('wheel', handleWheel);
        slider.removeEventListener('click', handleClick, true);
        slider.removeEventListener('dragstart', handleDragStart);
        if (typeof reducedMotion.removeEventListener === 'function') {
            reducedMotion.removeEventListener('change', handleMotionPreferenceChange);
        } else if (typeof reducedMotion.removeListener === 'function') {
            reducedMotion.removeListener(handleMotionPreferenceChange);
        }
    }

    measure();
    positionCards();
    slider.addEventListener('pointerdown', handlePointerDown);
    slider.addEventListener('pointermove', handlePointerMove);
    slider.addEventListener('pointerup', handlePointerUp);
    slider.addEventListener('pointercancel', handlePointerCancel);
    slider.addEventListener('lostpointercapture', handlePointerCancel);
    slider.addEventListener('keydown', handleKeydown);
    slider.addEventListener('wheel', handleWheel, { passive: false });
    slider.addEventListener('click', handleClick, true);
    slider.addEventListener('dragstart', handleDragStart);
    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (typeof reducedMotion.addEventListener === 'function') {
        reducedMotion.addEventListener('change', handleMotionPreferenceChange);
    } else if (typeof reducedMotion.addListener === 'function') {
        reducedMotion.addListener(handleMotionPreferenceChange);
    }
    window.addEventListener('pagehide', destroy, { once: true });
    observeVisibility();
})();

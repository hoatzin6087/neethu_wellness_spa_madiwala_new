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
        frictionPerFrame: 0.945,
        maxReleaseVelocity: 0.4,
        minMomentumVelocity: 0.025,
        maxMomentumDurationMs: 700,
        springStiffness: 160,
        springDamping: 24,
        springMass: 1,
        springPositionTolerance: 0.001,
        springVelocityTolerance: 0.02,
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
    let clickResetTimer = null;
    let resizeFrame = null;
    let frameId = null;
    let momentum = null;
    let spring = null;
    let pointer = null;
    let motionActive = false;
    let intersectionObserver = null;
    let activeTouchIds = new Set();
    let multiTouchActive = false;
    let suppressNextClick = false;
    let isMounted = false;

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
        cardStates.set(card, { visible: null, active: null, shadowLevel: null, willChange: null });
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

    function setMotionActive(active) {
        if (motionActive === active) {
            return;
        }
        motionActive = active;
        cards.forEach(function (card) {
            const state = cardStates.get(card);
            const promote = active && state.visible && !reducedMotion.matches;
            card.style.willChange = promote ? 'transform, opacity' : 'auto';
            state.willChange = promote;
        });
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
                state.visible = visible;
            }
            const promote = visible && motionActive && !reducedMotion.matches;
            if (state.willChange !== promote) {
                card.style.willChange = promote ? 'transform, opacity' : 'auto';
                state.willChange = promote;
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

    function renderFrame(now) {
        frameId = null;
        applyPointerMovement();

        if (momentum) {
            const elapsed = Math.max(0, now - momentum.lastFrameAt);
            position += momentum.velocity * Math.min(elapsed, 50) / step;
            momentum.velocity *= Math.pow(settings.frictionPerFrame, elapsed / (1000 / 60));
            momentum.lastFrameAt = now;

            if (now - momentum.startedAt >= settings.maxMomentumDurationMs ||
                Math.abs(momentum.velocity) < settings.minMomentumVelocity) {
                const remainingVelocity = momentum.velocity;
                momentum = null;
                startSpring(snapTarget(remainingVelocity), remainingVelocity);
            }
            positionCards();
        }

        if (spring) {
            const elapsed = Math.min(0.05, Math.max(0, now - spring.lastFrameAt) / 1000);
            spring.lastFrameAt = now;
            if (elapsed > 0) {
                const displacement = position - spring.target;
                const acceleration = (
                    -settings.springStiffness * displacement -
                    settings.springDamping * spring.velocity
                ) / settings.springMass;
                spring.velocity += acceleration * elapsed;
                position += spring.velocity * elapsed;
            }
            positionCards();

            if (Math.abs(position - spring.target) < settings.springPositionTolerance &&
                Math.abs(spring.velocity) < settings.springVelocityTolerance) {
                position = spring.target;
                spring = null;
                setMotionActive(false);
                positionCards();
            }
        }

        if (momentum || spring) {
            queueFrame();
        }
    }

    function cancelFrame() {
        if (frameId !== null) {
            window.cancelAnimationFrame(frameId);
            frameId = null;
        }
    }

    function cancelMotion() {
        momentum = null;
        spring = null;
        cancelFrame();
    }

    function snapTarget(velocity) {
        const projectedPosition = position + (velocity * 1000 / step) * 0.2;
        return Math.round(projectedPosition);
    }

    function startSpring(target, velocity) {
        momentum = null;
        const springVelocity = velocity * 1000 / step;
        if (reducedMotion.matches ||
            (Math.abs(target - position) < settings.springPositionTolerance &&
                Math.abs(springVelocity) < settings.springVelocityTolerance)) {
            spring = null;
            position = target;
            setMotionActive(false);
            positionCards();
            return;
        }
        spring = {
            target: target,
            velocity: springVelocity,
            lastFrameAt: performance.now()
        };
        setMotionActive(true);
        queueFrame();
    }

    function startMomentum(velocity) {
        const limitedVelocity = Math.max(
            -settings.maxReleaseVelocity,
            Math.min(settings.maxReleaseVelocity, velocity)
        );
        if (reducedMotion.matches) {
            startSpring(Math.round(position), 0);
            return;
        }
        if (Math.abs(limitedVelocity) < settings.minMomentumVelocity) {
            startSpring(snapTarget(limitedVelocity), limitedVelocity);
            return;
        }
        const now = performance.now();
        momentum = {
            velocity: limitedVelocity,
            startedAt: now,
            lastFrameAt: now
        };
        spring = null;
        setMotionActive(true);
        queueFrame();
    }

    function pointerVelocity(samples) {
        if (samples.length < 2) {
            return 0;
        }
        const newest = samples[samples.length - 1];
        const sampleAge = performance.now() - newest.time;
        if (sampleAge >= 100) {
            return 0;
        }
        let oldest = newest;
        for (let index = samples.length - 2; index >= 0; index -= 1) {
            oldest = samples[index];
            if (newest.time - oldest.time >= 35) {
                break;
            }
        }
        const elapsed = newest.time - oldest.time;
        const recentVelocity = elapsed > 0 ? (newest.x - oldest.x) / elapsed : 0;
        return recentVelocity * (1 - sampleAge / 100);
    }

    function handlePointerDown(event) {
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }
        if (event.pointerType === 'touch') {
            activeTouchIds.add(event.pointerId);
        }
        if (multiTouchActive || pointer) {
            return;
        }
        cancelMotion();
        setMotionActive(false);
        slider.classList.remove('is-coverflow-dragging');
        pointer = {
            id: event.pointerId,
            pointerType: event.pointerType,
            startX: event.clientX,
            startY: event.clientY,
            latestX: event.clientX,
            renderedX: event.clientX,
            horizontal: false,
            samples: [{ x: event.clientX, time: performance.now() }]
        };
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
            setMotionActive(true);
            if (slider.setPointerCapture) {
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

    function flushPointerMovement() {
        if (!pointer || !pointer.horizontal) {
            return;
        }
        cancelFrame();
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
        if (multiTouchActive || !pointer || pointer.id !== event.pointerId) {
            return;
        }
        const finishedPointer = pointer;
        const dragged = finishedPointer.horizontal;
        finishedPointer.latestX = event.clientX;
        flushPointerMovement();
        pointer = null;
        if (slider.hasPointerCapture && slider.hasPointerCapture(event.pointerId)) {
            slider.releasePointerCapture(event.pointerId);
        }

        if (dragged) {
            const lastSample = finishedPointer.samples[finishedPointer.samples.length - 1];
            if (!lastSample || lastSample.x !== event.clientX) {
                finishedPointer.samples.push({ x: event.clientX, time: performance.now() });
            }
            suppressClick();
            slider.classList.remove('is-coverflow-dragging');
            startMomentum(pointerVelocity(finishedPointer.samples));
        } else {
            startSpring(snapTarget(0), 0);
        }
    }

    function handlePointerCancel(event) {
        if (multiTouchActive || !pointer || (event && pointer.id !== event.pointerId)) {
            return;
        }
        const cancelledPointer = pointer;
        const pointerId = cancelledPointer.id;
        if (event && event.type === 'pointercancel' &&
            cancelledPointer.horizontal && Number.isFinite(event.clientX)) {
            cancelledPointer.latestX = event.clientX;
        }
        flushPointerMovement();
        pointer = null;
        if (event && event.type === 'lostpointercapture' &&
            cancelledPointer.pointerType === 'touch') {
            activeTouchIds.delete(pointerId);
        }
        slider.classList.remove('is-coverflow-dragging');
        if (slider.hasPointerCapture && slider.hasPointerCapture(pointerId)) {
            slider.releasePointerCapture(pointerId);
        }
        startSpring(snapTarget(0), 0);
    }

    function cancelPointerInteraction() {
        if (!pointer) {
            return;
        }
        const pointerId = pointer.id;
        flushPointerMovement();
        pointer = null;
        slider.classList.remove('is-coverflow-dragging');
        if (slider.hasPointerCapture && slider.hasPointerCapture(pointerId)) {
            slider.releasePointerCapture(pointerId);
        }
    }

    function handleWindowPointerDown(event) {
        if (event.pointerType !== 'touch' || !pointer ||
            pointer.pointerType !== 'touch' || pointer.id === event.pointerId) {
            return;
        }
        activeTouchIds.add(event.pointerId);
        multiTouchActive = true;
        cancelPointerInteraction();
        cancelMotion();
        startSpring(snapTarget(0), 0);
    }

    function handleWindowPointerEnd(event) {
        if (event.pointerType !== 'touch') {
            return;
        }
        activeTouchIds.delete(event.pointerId);
        if (multiTouchActive && activeTouchIds.size === 0) {
            multiTouchActive = false;
        }
    }

    function handleKeydown(event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
            return;
        }
        event.preventDefault();
        cancelMotion();
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        startSpring(Math.round(position) + direction, 0);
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

    function handleMotionPreferenceChange() {
        applyPointerMovement();
        cancelMotion();
        if (reducedMotion.matches) {
            if (!pointer) {
                position = Math.round(position);
            }
        }
        setMotionActive(false);
        positionCards();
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

    function settleForBackground() {
        cancelPointerInteraction();
        cancelMotion();
        if (clickResetTimer !== null) {
            window.clearTimeout(clickResetTimer);
            clickResetTimer = null;
        }
        suppressNextClick = false;
        activeTouchIds.clear();
        multiTouchActive = false;
        position = Math.round(position);
        setMotionActive(false);
        positionCards();
    }

    function handleVisibilityChange() {
        if (document.hidden) {
            settleForBackground();
        }
    }

    function handleIntersection(entries) {
        const visible = entries.some(function (entry) {
            return entry.isIntersecting;
        });
        if (!visible && (pointer || momentum || spring)) {
            settleForBackground();
        }
    }

    function handlePageHide(event) {
        if (event.persisted) {
            settleForBackground();
            return;
        }
        destroy();
    }

    function handlePageShow(event) {
        if (!isMounted) {
            mount();
        } else if (event.persisted) {
            measure();
            positionCards();
        }
    }

    function destroy() {
        if (!isMounted) {
            return;
        }
        settleForBackground();
        if (clickResetTimer !== null) {
            window.clearTimeout(clickResetTimer);
        }
        if (resizeFrame !== null) {
            window.cancelAnimationFrame(resizeFrame);
        }
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('pointerdown', handleWindowPointerDown, true);
        window.removeEventListener('pointerup', handleWindowPointerEnd, true);
        window.removeEventListener('pointercancel', handleWindowPointerEnd, true);
        slider.removeEventListener('pointerdown', handlePointerDown);
        slider.removeEventListener('pointermove', handlePointerMove);
        slider.removeEventListener('pointerup', handlePointerUp);
        slider.removeEventListener('pointercancel', handlePointerCancel);
        slider.removeEventListener('lostpointercapture', handlePointerCancel);
        slider.removeEventListener('keydown', handleKeydown);
        slider.removeEventListener('click', handleClick, true);
        slider.removeEventListener('dragstart', handleDragStart);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (intersectionObserver) {
            intersectionObserver.disconnect();
            intersectionObserver = null;
        }
        if (typeof reducedMotion.removeEventListener === 'function') {
            reducedMotion.removeEventListener('change', handleMotionPreferenceChange);
        } else if (typeof reducedMotion.removeListener === 'function') {
            reducedMotion.removeListener(handleMotionPreferenceChange);
        }
        isMounted = false;
    }

    function mount() {
        if (isMounted) {
            return;
        }
        isMounted = true;
        measure();
        positionCards();
        window.addEventListener('pointerdown', handleWindowPointerDown, true);
        window.addEventListener('pointerup', handleWindowPointerEnd, true);
        window.addEventListener('pointercancel', handleWindowPointerEnd, true);
        slider.addEventListener('pointerdown', handlePointerDown);
        slider.addEventListener('pointermove', handlePointerMove);
        slider.addEventListener('pointerup', handlePointerUp);
        slider.addEventListener('pointercancel', handlePointerCancel);
        slider.addEventListener('lostpointercapture', handlePointerCancel);
        slider.addEventListener('keydown', handleKeydown);
        slider.addEventListener('click', handleClick, true);
        slider.addEventListener('dragstart', handleDragStart);
        window.addEventListener('resize', handleResize, { passive: true });
        document.addEventListener('visibilitychange', handleVisibilityChange);
        if ('IntersectionObserver' in window) {
            intersectionObserver = new IntersectionObserver(handleIntersection);
            intersectionObserver.observe(slider);
        }
        if (typeof reducedMotion.addEventListener === 'function') {
            reducedMotion.addEventListener('change', handleMotionPreferenceChange);
        } else if (typeof reducedMotion.addListener === 'function') {
            reducedMotion.addListener(handleMotionPreferenceChange);
        }
    }

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    mount();
})();

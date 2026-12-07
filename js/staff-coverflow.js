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

    const STATES = Object.freeze({
        AUTO_ROTATING: 'AUTO_ROTATING',
        TOUCH_PAUSED: 'TOUCH_PAUSED',
        MANUAL_DRAGGING: 'MANUAL_DRAGGING',
        INERTIA: 'INERTIA',
        RESUMING_AUTO_ROTATION: 'RESUMING_AUTO_ROTATION',
        SUSPENDED: 'SUSPENDED',
        USER_PAUSED: 'USER_PAUSED'
    });
    const settings = {
        autoSpeed: 0.18,
        autoDirection: 1,
        maxReleaseVelocity: 0.9,
        minReleaseVelocity: 0.035,
        inertiaTimeConstant: 0.24,
        maxInertiaDuration: 0.9,
        resumeDuration: 0.45,
        maxFrameDelta: 0.05,
        dragThreshold: 3,
        activeScale: 1.1,
        sideScale: 0.82,
        farScale: 0.64,
        sideRotationDegrees: 18
    };
    const scalePoints = [
        [0, settings.activeScale],
        [1, settings.sideScale],
        [2, settings.farScale]
    ];
    const verticalPoints = [[0, 0], [1, 24], [2, 46]];
    const depthPoints = [[0, 56], [1, -64], [2, -138]];
    const rotationPoints = [
        [0, 0],
        [1, settings.sideRotationDegrees],
        [2, settings.sideRotationDegrees]
    ];
    const mobileOpacityPoints = [[0, 1], [1, 0.82], [1.5, 0]];
    const desktopOpacityPoints = [[0, 1], [1, 0.82], [2, 0.38], [2.25, 0]];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cardStates = new WeakMap();
    const warmedImages = new WeakSet();
    const pauseButton = slider.parentElement.querySelector('.staff-coverflow-toggle');
    const pauseStorageKey = 'neethus-staff-coverflow-paused';
    let position = 0;
    let step = 280;
    let cardHeight = 0;
    let isDesktop = false;
    let state = STATES.SUSPENDED;
    let userPaused = readPausePreference();
    let isPageVisible = !document.hidden;
    let isInViewport = !('IntersectionObserver' in window);
    let isMounted = false;
    let motionActive = false;
    let frameId = null;
    let resizeFrame = null;
    let lastFrameAt = null;
    let momentumVelocity = 0;
    let inertiaElapsed = 0;
    let resumeElapsed = 0;
    let resumeStartVelocity = 0;
    let pointer = null;
    let clickResetTimer = null;
    let suppressNextClick = false;
    let activeTouchIds = new Set();
    let multiTouchActive = false;
    let intersectionObserver = null;
    let resizeObserver = null;

    slider.classList.add('staff-coverflow');
    slider.setAttribute('role', 'region');
    slider.setAttribute('aria-roledescription', 'carousel');
    slider.setAttribute('aria-label', 'Massage therapist profiles');
    slider.setAttribute('tabindex', '0');
    track.setAttribute('aria-live', 'off');
    cards.forEach(function (card, index) {
        const name = card.querySelector('.staff-name');
        card.setAttribute('role', 'group');
        card.setAttribute('aria-roledescription', 'slide');
        card.setAttribute(
            'aria-label',
            'Therapist ' + (index + 1) + ' of ' + cards.length +
                ': ' + (name ? name.textContent.trim() : 'Massage therapist')
        );
        const image = card.querySelector('img');
        if (image) {
            image.draggable = false;
        }
        cardStates.set(card, {
            visible: null,
            active: null,
            shadowLevel: null,
            willChange: null,
            zIndex: null
        });
    });

    function readPausePreference() {
        try {
            return window.localStorage.getItem(pauseStorageKey) === 'true';
        } catch (error) {
            console.warn('Unable to read the therapist carousel preference.', error);
            return false;
        }
    }

    function savePausePreference() {
        try {
            window.localStorage.setItem(pauseStorageKey, String(userPaused));
        } catch (error) {
            console.warn('Unable to save the therapist carousel preference.', error);
        }
    }

    function updatePauseButton() {
        if (!pauseButton) {
            return;
        }
        if (reducedMotion.matches) {
            pauseButton.disabled = true;
            pauseButton.textContent = 'Automatic rotation off (reduced motion)';
            pauseButton.setAttribute(
                'aria-label',
                'Automatic rotation is disabled by the reduced motion preference'
            );
            pauseButton.setAttribute('aria-pressed', 'false');
            return;
        }
        pauseButton.disabled = false;
        pauseButton.textContent = userPaused
            ? 'Resume automatic rotation'
            : 'Pause automatic rotation';
        pauseButton.setAttribute(
            'aria-label',
            userPaused ? 'Resume automatic rotation' : 'Pause automatic rotation'
        );
        pauseButton.setAttribute('aria-pressed', String(userPaused));
    }

    function normalizePosition(value) {
        const normalized = ((value % cards.length) + cards.length) % cards.length;
        return normalized >= cards.length ? 0 : normalized;
    }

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

    function nearestIndex() {
        return normalizePosition(Math.round(position));
    }

    function interpolate(distance, points) {
        if (distance <= points[0][0]) {
            return points[0][1];
        }
        for (let index = 1; index < points.length; index += 1) {
            const previous = points[index - 1];
            const current = points[index];
            if (distance <= current[0]) {
                const progress =
                    (distance - previous[0]) / (current[0] - previous[0]);
                return previous[1] + (current[1] - previous[1]) * progress;
            }
        }
        return points[points.length - 1][1];
    }

    function canAnimate() {
        return isMounted && isPageVisible && isInViewport && !reducedMotion.matches;
    }

    function canAutoRotate() {
        return canAnimate() && !userPaused;
    }

    function setMotionActive(active) {
        if (motionActive === active) {
            return;
        }
        motionActive = active;
        cards.forEach(function (card) {
            const cardState = cardStates.get(card);
            const promote = active && cardState.visible && !reducedMotion.matches;
            card.style.willChange = promote ? 'transform, opacity' : 'auto';
            cardState.willChange = promote;
        });
    }

    function setState(nextState) {
        state = nextState;
        slider.dataset.coverflowState = nextState;
        const moving = nextState === STATES.AUTO_ROTATING ||
            nextState === STATES.MANUAL_DRAGGING ||
            nextState === STATES.INERTIA ||
            nextState === STATES.RESUMING_AUTO_ROTATION;
        setMotionActive(moving);
    }

    function decodeImage(image) {
        if (typeof image.decode !== 'function') {
            return;
        }
        image.decode().catch(function (error) {
            if (image.isConnected && image.complete && image.naturalWidth === 0) {
                console.warn('Unable to decode therapist profile image: ' + image.src, error);
            }
        });
    }

    function warmNearbyImages() {
        cards.forEach(function (card, index) {
            if (Math.abs(signedDistance(index)) > 2.5) {
                return;
            }
            const image = card.querySelector('img');
            if (!image || warmedImages.has(image)) {
                return;
            }
            warmedImages.add(image);
            image.loading = 'eager';
            if (image.complete) {
                decodeImage(image);
            } else {
                image.addEventListener('load', function () {
                    decodeImage(image);
                }, { once: true });
                image.addEventListener('error', function () {
                    console.warn('Unable to load therapist profile image: ' + image.src);
                }, { once: true });
            }
        });
    }

    function measure() {
        const containerWidth = slider.clientWidth;
        if (!containerWidth) {
            return;
        }
        isDesktop = window.innerWidth >= 768;
        const cardWidth = cards[0].offsetWidth ||
            Math.min(containerWidth * (isDesktop ? 0.28 : 0.64), 280);
        const slotWidth = containerWidth / (isDesktop ? 3.2 : 1.45);
        step = Math.max(1, Math.min(
            cardWidth * (isDesktop ? 0.9 : 1),
            slotWidth
        ));
        cardHeight = cards.reduce(function (tallest, card) {
            return Math.max(tallest, card.offsetHeight);
        }, 0);
        const trackHeight = Math.ceil(cardHeight * settings.activeScale + 112) + 'px';
        if (track.style.height !== trackHeight) {
            track.style.height = trackHeight;
        }
        positionCards();
    }

    function positionCards() {
        const activeCardIndex = nearestIndex();
        const visibleDistance = isDesktop ? 2.25 : 1.5;
        const opacityPoints = isDesktop
            ? desktopOpacityPoints
            : mobileOpacityPoints;

        cards.forEach(function (card, index) {
            const distance = signedDistance(index);
            const absoluteDistance = Math.abs(distance);
            const active = index === activeCardIndex;
            const opacity = interpolate(absoluteDistance, opacityPoints);
            const visible = reducedMotion.matches
                ? active
                : absoluteDistance < visibleDistance && opacity > 0;
            const cardState = cardStates.get(card);

            if (visible) {
                const scale = interpolate(absoluteDistance, scalePoints);
                const verticalOffset = interpolate(absoluteDistance, verticalPoints);
                const depth = interpolate(absoluteDistance, depthPoints);
                const rotation =
                    Math.sign(distance) * interpolate(absoluteDistance, rotationPoints);
                const cardScale = reducedMotion.matches && !active ? 0.72 : scale;
                card.style.transform = 'translate3d(-50%, -50%, 0) translate3d(' +
                    (-distance * step) + 'px, ' + verticalOffset + 'px, ' + depth +
                    'px) rotateY(' + rotation + 'deg) scale(' + cardScale + ')';
                const opacityValue = String(opacity);
                if (card.style.opacity !== opacityValue) {
                    card.style.opacity = opacityValue;
                }
                const zIndex = String(Math.round(100 - absoluteDistance * 10));
                if (cardState.zIndex !== zIndex) {
                    card.style.zIndex = zIndex;
                    cardState.zIndex = zIndex;
                }
                const shadowLevel = active ? 2 : 1;
                if (cardState.shadowLevel !== shadowLevel) {
                    card.style.setProperty('--coverflow-shadow', active
                        ? '0 18px 34px rgba(3, 28, 22, 0.32), 0 0 0 1px rgba(212, 175, 106, 0.16)'
                        : '0 10px 24px rgba(3, 28, 22, 0.16)');
                    cardState.shadowLevel = shadowLevel;
                }
            } else {
                if (card.style.opacity !== '0') {
                    card.style.opacity = '0';
                }
            }

            if (cardState.visible !== visible) {
                card.setAttribute('aria-hidden', visible ? 'false' : 'true');
                card.inert = !visible;
                cardState.visible = visible;
            }
            const promote = visible && motionActive && !reducedMotion.matches;
            if (cardState.willChange !== promote) {
                card.style.willChange = promote ? 'transform, opacity' : 'auto';
                cardState.willChange = promote;
            }
            if (cardState.active !== active) {
                card.classList.toggle('is-coverflow-active', active);
                cardState.active = active;
            }
        });
        warmNearbyImages();
    }

    function cancelFrame() {
        if (frameId !== null) {
            window.cancelAnimationFrame(frameId);
            frameId = null;
        }
        lastFrameAt = null;
    }

    function isFrameDrivenState() {
        return state === STATES.AUTO_ROTATING ||
            state === STATES.INERTIA ||
            state === STATES.RESUMING_AUTO_ROTATION ||
            (state === STATES.MANUAL_DRAGGING && pointer && pointer.horizontal);
    }

    function queueFrame() {
        if (frameId === null && isFrameDrivenState()) {
            frameId = window.requestAnimationFrame(renderFrame);
        }
    }

    function applyPointerMovement() {
        if (!pointer || !pointer.horizontal) {
            return;
        }
        const deltaX = pointer.latestX - pointer.renderedX;
        if (deltaX !== 0) {
            position = normalizePosition(position + deltaX / step);
            pointer.renderedX = pointer.latestX;
            positionCards();
        }
    }

    function beginResuming(startVelocity) {
        if (!canAutoRotate()) {
            cancelFrame();
            setState(userPaused ? STATES.USER_PAUSED : STATES.SUSPENDED);
            return;
        }
        momentumVelocity = Math.max(
            -settings.maxReleaseVelocity,
            Math.min(settings.maxReleaseVelocity, startVelocity || 0)
        );
        resumeStartVelocity = momentumVelocity;
        resumeElapsed = 0;
        inertiaElapsed = 0;
        setState(STATES.RESUMING_AUTO_ROTATION);
        lastFrameAt = performance.now();
        queueFrame();
    }

    function beginInertia(releaseVelocity) {
        if (!canAnimate()) {
            setState(userPaused ? STATES.USER_PAUSED : STATES.SUSPENDED);
            return;
        }
        momentumVelocity = Math.max(
            -settings.maxReleaseVelocity,
            Math.min(settings.maxReleaseVelocity, releaseVelocity)
        );
        inertiaElapsed = 0;
        if (Math.abs(momentumVelocity) < settings.minReleaseVelocity) {
            beginResuming(momentumVelocity);
            return;
        }
        setState(STATES.INERTIA);
        lastFrameAt = performance.now();
        queueFrame();
    }

    function renderFrame(now) {
        frameId = null;
        const elapsed = lastFrameAt === null
            ? 0
            : Math.min(
                settings.maxFrameDelta,
                Math.max(0, (now - lastFrameAt) / 1000)
            );
        lastFrameAt = now;

        if (state === STATES.MANUAL_DRAGGING) {
            applyPointerMovement();
            return;
        }

        if (state === STATES.AUTO_ROTATING) {
            const automaticVelocity = settings.autoSpeed * settings.autoDirection;
            position = normalizePosition(position + automaticVelocity * elapsed);
            positionCards();
        } else if (state === STATES.INERTIA) {
            const decay = Math.exp(-elapsed / settings.inertiaTimeConstant);
            const distance = momentumVelocity * settings.inertiaTimeConstant * (1 - decay);
            position = normalizePosition(position + distance);
            momentumVelocity *= decay;
            inertiaElapsed += elapsed;
            positionCards();
            if (Math.abs(momentumVelocity) < settings.minReleaseVelocity ||
                inertiaElapsed >= settings.maxInertiaDuration) {
                beginResuming(momentumVelocity);
            }
        } else if (state === STATES.RESUMING_AUTO_ROTATION) {
            const previousProgress = Math.min(1, resumeElapsed / settings.resumeDuration);
            resumeElapsed = Math.min(settings.resumeDuration, resumeElapsed + elapsed);
            const progress = Math.min(1, resumeElapsed / settings.resumeDuration);
            const easedProgress = progress * progress * (3 - 2 * progress);
            const previousEased = previousProgress * previousProgress *
                (3 - 2 * previousProgress);
            const automaticVelocity = settings.autoSpeed * settings.autoDirection;
            const previousVelocity = resumeStartVelocity +
                (automaticVelocity - resumeStartVelocity) * previousEased;
            const nextVelocity = resumeStartVelocity +
                (automaticVelocity - resumeStartVelocity) * easedProgress;
            position = normalizePosition(
                position + ((previousVelocity + nextVelocity) / 2) * elapsed
            );
            positionCards();
            if (progress >= 1) {
                momentumVelocity = automaticVelocity;
                setState(STATES.AUTO_ROTATING);
            }
        }

        if (isFrameDrivenState()) {
            queueFrame();
        }
    }

    function releasePointerCapture(pointerId) {
        if (!slider.hasPointerCapture || !slider.hasPointerCapture(pointerId)) {
            return;
        }
        try {
            slider.releasePointerCapture(pointerId);
        } catch (error) {
            console.warn('Unable to release therapist carousel pointer capture.', error);
        }
    }

    function flushPointerMovement() {
        if (!pointer || !pointer.horizontal) {
            return;
        }
        cancelFrame();
        applyPointerMovement();
        positionCards();
    }

    function clearPointerInteraction() {
        if (!pointer) {
            return;
        }
        const pointerId = pointer.id;
        flushPointerMovement();
        pointer = null;
        slider.classList.remove('is-coverflow-dragging');
        releasePointerCapture(pointerId);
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
            if (newest.time - oldest.time >= 45) {
                break;
            }
        }
        const elapsed = newest.time - oldest.time;
        if (elapsed <= 0) {
            return 0;
        }
        const signedVelocity = ((newest.x - oldest.x) / elapsed / step) * 1000;
        return signedVelocity * (1 - sampleAge / 100);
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

    function resumeAfterCancelledGesture() {
        pointer = null;
        slider.classList.remove('is-coverflow-dragging');
        if (canAutoRotate()) {
            beginResuming(0);
        } else {
            setState(userPaused ? STATES.USER_PAUSED : STATES.SUSPENDED);
        }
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
        cancelFrame();
        setState(STATES.TOUCH_PAUSED);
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
            const absX = Math.abs(deltaX);
            const absY = Math.abs(deltaY);
            if (absY >= settings.dragThreshold && absY > absX * 1.15) {
                const pointerId = pointer.id;
                releasePointerCapture(pointerId);
                resumeAfterCancelledGesture();
                return;
            }
            if (absX < settings.dragThreshold || absX <= absY * 1.15) {
                return;
            }
            pointer.horizontal = true;
            slider.classList.add('is-coverflow-dragging');
            setState(STATES.MANUAL_DRAGGING);
            try {
                slider.setPointerCapture(event.pointerId);
            } catch (error) {
                console.warn('Unable to capture therapist carousel pointer.', error);
                pointer.captureLost = true;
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

    function handlePointerUp(event) {
        if (multiTouchActive || !pointer || pointer.id !== event.pointerId) {
            return;
        }
        const finishedPointer = pointer;
        finishedPointer.latestX = event.clientX;
        flushPointerMovement();
        if (!finishedPointer.samples.length ||
            finishedPointer.samples[finishedPointer.samples.length - 1].x !== event.clientX) {
            finishedPointer.samples.push({ x: event.clientX, time: performance.now() });
        }
        pointer = null;
        releasePointerCapture(event.pointerId);
        slider.classList.remove('is-coverflow-dragging');

        if (finishedPointer.horizontal) {
            suppressClick();
            beginInertia(pointerVelocity(finishedPointer.samples));
        } else {
            resumeAfterCancelledGesture();
        }
    }

    function handlePointerCancel(event) {
        if (!pointer || (event && pointer.id !== event.pointerId)) {
            return;
        }
        const pointerId = pointer.id;
        flushPointerMovement();
        pointer = null;
        releasePointerCapture(pointerId);
        resumeAfterCancelledGesture();
    }

    function handleLostPointerCapture(event) {
        if (pointer && pointer.id === event.pointerId) {
            // Window-level handlers retain the gesture after capture is lost.
            pointer.captureLost = true;
        }
    }

    function handleWindowPointerDown(event) {
        if (event.pointerType !== 'touch' || !pointer ||
            pointer.pointerType !== 'touch' || pointer.id === event.pointerId) {
            return;
        }
        activeTouchIds.add(event.pointerId);
        multiTouchActive = true;
        cancelFrame();
        clearPointerInteraction();
        setState(STATES.TOUCH_PAUSED);
    }

    function handleWindowPointerEnd(event) {
        if (event.pointerType !== 'touch') {
            return;
        }
        activeTouchIds.delete(event.pointerId);
        if (multiTouchActive && activeTouchIds.size === 0) {
            multiTouchActive = false;
            if (!pointer && state === STATES.TOUCH_PAUSED) {
                resumeAfterCancelledGesture();
            }
        }
    }

    function handleKeydown(event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' ||
            event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }
        event.preventDefault();
        cancelFrame();
        clearPointerInteraction();
        position = normalizePosition(
            position + (event.key === 'ArrowRight' ? 1 : -1)
        );
        positionCards();
        if (canAutoRotate()) {
            beginResuming(0);
        } else {
            setState(userPaused ? STATES.USER_PAUSED : STATES.SUSPENDED);
        }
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

    function handlePauseButtonClick() {
        if (reducedMotion.matches) {
            return;
        }
        userPaused = !userPaused;
        savePausePreference();
        updatePauseButton();
        if (userPaused) {
            cancelFrame();
            clearPointerInteraction();
            activeTouchIds.clear();
            multiTouchActive = false;
            setState(STATES.USER_PAUSED);
        } else {
            beginResuming(0);
        }
    }

    function handleMotionPreferenceChange() {
        updatePauseButton();
        cancelFrame();
        if (reducedMotion.matches) {
            if (pointer) {
                setState(pointer.horizontal
                    ? STATES.MANUAL_DRAGGING
                    : STATES.TOUCH_PAUSED);
            } else {
                setState(STATES.SUSPENDED);
            }
            positionCards();
            return;
        }
        if (pointer) {
            setState(pointer.horizontal
                ? STATES.MANUAL_DRAGGING
                : STATES.TOUCH_PAUSED);
            return;
        }
        beginResuming(0);
    }

    function handleResize() {
        if (resizeFrame !== null) {
            window.cancelAnimationFrame(resizeFrame);
        }
        resizeFrame = window.requestAnimationFrame(function () {
            resizeFrame = null;
            measure();
        });
    }

    function handleOrientationChange() {
        handleResize();
        const interruptedInteraction = Boolean(pointer || multiTouchActive);
        if (pointer) {
            clearPointerInteraction();
        }
        activeTouchIds.clear();
        multiTouchActive = false;
        if (interruptedInteraction) {
            resumeAfterCancelledGesture();
        }
    }

    function setSuspended() {
        cancelFrame();
        clearPointerInteraction();
        activeTouchIds.clear();
        multiTouchActive = false;
        if (clickResetTimer !== null) {
            window.clearTimeout(clickResetTimer);
            clickResetTimer = null;
        }
        suppressNextClick = false;
        setState(userPaused ? STATES.USER_PAUSED : STATES.SUSPENDED);
    }

    function handleVisibilityChange() {
        isPageVisible = !document.hidden;
        if (!isPageVisible) {
            setSuspended();
        } else if (isInViewport && canAutoRotate()) {
            beginResuming(0);
        }
    }

    function handleWindowBlur() {
        if (pointer || multiTouchActive) {
            setSuspended();
        }
    }

    function handleIntersection(entries) {
        const entry = entries[entries.length - 1];
        if (!entry) {
            return;
        }
        isInViewport = entry.isIntersecting;
        if (!isInViewport) {
            if (state !== STATES.USER_PAUSED) {
                setSuspended();
            }
        } else if (canAutoRotate() &&
            (state === STATES.SUSPENDED || state === STATES.USER_PAUSED)) {
            beginResuming(0);
        }
    }

    function destroy() {
        if (!isMounted) {
            return;
        }
        setSuspended();
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('orientationchange', handleOrientationChange);
        window.removeEventListener('blur', handleWindowBlur);
        window.removeEventListener('pointerdown', handleWindowPointerDown, true);
        window.removeEventListener('pointerup', handleWindowPointerEnd, true);
        window.removeEventListener('pointercancel', handleWindowPointerEnd, true);
        window.removeEventListener('pointermove', handlePointerMove, true);
        window.removeEventListener('pointerup', handlePointerUp, true);
        window.removeEventListener('pointercancel', handlePointerCancel, true);
        window.removeEventListener('lostpointercapture', handleLostPointerCapture, true);
        if (window.visualViewport) {
            window.visualViewport.removeEventListener('resize', handleResize);
        }
        slider.removeEventListener('pointerdown', handlePointerDown);
        slider.removeEventListener('keydown', handleKeydown);
        slider.removeEventListener('click', handleClick, true);
        slider.removeEventListener('dragstart', handleDragStart);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (pauseButton) {
            pauseButton.removeEventListener('click', handlePauseButtonClick);
        }
        if (intersectionObserver) {
            intersectionObserver.disconnect();
            intersectionObserver = null;
        }
        if (resizeObserver) {
            resizeObserver.disconnect();
            resizeObserver = null;
        }
        if (typeof reducedMotion.removeEventListener === 'function') {
            reducedMotion.removeEventListener('change', handleMotionPreferenceChange);
        } else if (typeof reducedMotion.removeListener === 'function') {
            reducedMotion.removeListener(handleMotionPreferenceChange);
        }
        if (resizeFrame !== null) {
            window.cancelAnimationFrame(resizeFrame);
            resizeFrame = null;
        }
        isMounted = false;
    }

    function mount() {
        if (isMounted) {
            return;
        }
        isMounted = true;
        isPageVisible = !document.hidden;
        measure();
        positionCards();
        updatePauseButton();

        window.addEventListener('pointerdown', handleWindowPointerDown, true);
        window.addEventListener('pointerup', handleWindowPointerEnd, true);
        window.addEventListener('pointercancel', handleWindowPointerEnd, true);
        window.addEventListener('pointermove', handlePointerMove, true);
        window.addEventListener('pointerup', handlePointerUp, true);
        window.addEventListener('pointercancel', handlePointerCancel, true);
        window.addEventListener('lostpointercapture', handleLostPointerCapture, true);
        window.addEventListener('resize', handleResize, { passive: true });
        window.addEventListener('orientationchange', handleOrientationChange);
        window.addEventListener('blur', handleWindowBlur);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', handleResize, { passive: true });
        }
        slider.addEventListener('pointerdown', handlePointerDown);
        slider.addEventListener('keydown', handleKeydown);
        slider.addEventListener('click', handleClick, true);
        slider.addEventListener('dragstart', handleDragStart);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        if (pauseButton) {
            pauseButton.addEventListener('click', handlePauseButtonClick);
        }
        if ('ResizeObserver' in window) {
            resizeObserver = new ResizeObserver(measure);
            resizeObserver.observe(slider);
            resizeObserver.observe(cards[0]);
        }
        if ('IntersectionObserver' in window) {
            intersectionObserver = new IntersectionObserver(handleIntersection);
            intersectionObserver.observe(slider);
        }
        if (typeof reducedMotion.addEventListener === 'function') {
            reducedMotion.addEventListener('change', handleMotionPreferenceChange);
        } else if (typeof reducedMotion.addListener === 'function') {
            reducedMotion.addListener(handleMotionPreferenceChange);
        }

        if (!('IntersectionObserver' in window)) {
            isInViewport = true;
            if (canAutoRotate()) {
                beginResuming(0);
            } else {
                setState(userPaused ? STATES.USER_PAUSED : STATES.SUSPENDED);
            }
        } else if (userPaused) {
            setState(STATES.USER_PAUSED);
        }
    }

    window.addEventListener('pagehide', function (event) {
        isPageVisible = false;
        setSuspended();
        if (!event.persisted) {
            destroy();
        }
    });
    window.addEventListener('pageshow', function (event) {
        isPageVisible = !document.hidden;
        if (!isMounted) {
            mount();
        } else if (event.persisted) {
            measure();
            if (isInViewport && canAutoRotate()) {
                beginResuming(0);
            }
        }
    });

    mount();
})();

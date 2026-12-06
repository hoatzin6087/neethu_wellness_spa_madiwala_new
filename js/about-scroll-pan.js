(function () {
    const page = document.querySelector('.about-scroll-page');
    const track = page && page.querySelector('.about-scroll-track');
    const sticky = track && track.querySelector('.about-scroll-sticky');
    const background = sticky && sticky.querySelector('.about-scroll-background');
    const image = background && background.querySelector('img');
    const header = document.querySelector('.sticky-top');

    if (!page || !track || !sticky || !background || !image || !header) {
        console.error('About page scroll background could not initialize: required elements are missing.');
        return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let startY = 0;
    let horizontalTravel = 0;
    let animationFrame = 0;

    function render() {
        animationFrame = 0;
        const progress = reducedMotion.matches
            ? 0.5
            : horizontalTravel > 0
                ? Math.min(1, Math.max(0, (window.scrollY - startY) / horizontalTravel))
                : 0;

        image.style.transform = `translate3d(${-horizontalTravel * progress}px, -50%, 0)`;
    }

    function scheduleRender() {
        if (!animationFrame) {
            animationFrame = window.requestAnimationFrame(render);
        }
    }

    function measure() {
        const trackTop = window.scrollY + track.getBoundingClientRect().top;
        const headerHeight = header.getBoundingClientRect().height;
        const imageRatio = image.naturalWidth / image.naturalHeight;

        startY = Math.max(0, trackTop - headerHeight);
        if (imageRatio > 0) {
            const coverHeight = sticky.clientWidth * 1.1 / imageRatio;
            image.style.height = `${Math.max(sticky.clientHeight * 1.1, coverHeight)}px`;
        }
        horizontalTravel = Math.max(0, image.getBoundingClientRect().width - sticky.clientWidth);
        page.style.setProperty(
            '--about-horizontal-travel',
            `${reducedMotion.matches ? 0 : horizontalTravel}px`
        );
        scheduleRender();
    }

    function updateMotionPreference() {
        if (reducedMotion.matches) {
            window.removeEventListener('scroll', scheduleRender);
        } else {
            window.addEventListener('scroll', scheduleRender, { passive: true });
        }
        measure();
    }

    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('load', measure, { once: true });
    image.addEventListener('load', measure, { once: true });

    if ('ResizeObserver' in window) {
        const resizeObserver = new ResizeObserver(measure);
        resizeObserver.observe(sticky);
        resizeObserver.observe(image);
    }

    if (reducedMotion.addEventListener) {
        reducedMotion.addEventListener('change', updateMotionPreference);
    } else {
        reducedMotion.addListener(updateMotionPreference);
    }

    updateMotionPreference();
    if (image.complete) {
        measure();
    }
})();

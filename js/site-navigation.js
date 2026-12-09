(() => {
    const navigationItems = [
        { label: 'Home', href: 'index.html' },
        { label: 'About', href: 'about.html' },
        { label: 'Services', href: 'services.html' },
        { label: 'Offers', href: 'offers.html' },
        { label: 'Gallery', href: 'gallery.html' },
        { label: 'Contact', href: 'contact.html' }
    ];
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const activePage = currentPage.endsWith('massage.html') ? 'services.html' : currentPage;

    document.querySelectorAll('.navbar-collapse .navbar-nav').forEach((navigation) => {
        const links = navigationItems.map(({ label, href }) => {
            const link = document.createElement('a');
            link.href = href;
            link.className = 'nav-item nav-link';
            link.textContent = label;

            if (href === activePage) {
                link.classList.add('active');
                link.setAttribute('aria-current', 'page');
            }

            return link;
        });

        navigation.replaceChildren(...links);
    });

    function createFooterNavigation() {
        const paragraph = document.createElement('p');
        paragraph.className = 'mb-2 footer-navigation';

        navigationItems.forEach(({ label, href }) => {
            const link = document.createElement('a');
            link.href = href;
            link.className = 'text-white-50';
            link.textContent = label;
            paragraph.appendChild(link);
        });

        return paragraph;
    }

    const compactFooters = document.querySelectorAll('.container-fluid.bg-dark.py-5 > .container.text-center.text-white-50');
    if (compactFooters.length) {
        compactFooters.forEach((footer) => {
            let navigation = footer.querySelector('p.mb-2');
            if (!navigation) {
                navigation = document.createElement('p');
                footer.prepend(navigation);
            }
            navigation.replaceWith(createFooterNavigation());
        });
    } else {
        const existingFooter = document.querySelector('.footer');
        if (existingFooter) {
            const container = existingFooter.querySelector('.container');
            if (container) {
                const copyright = Array.from(container.querySelectorAll('.mb-0'))
                    .find((paragraph) => /©|All Rights Reserved/i.test(paragraph.textContent));
                if (copyright) {
                    container.replaceChildren(createFooterNavigation(), copyright);
                } else {
                    const copyrightText = container.textContent.trim();
                    const fallbackCopyright = document.createElement('p');
                    fallbackCopyright.className = 'mb-0';
                    fallbackCopyright.textContent = copyrightText;
                    container.replaceChildren(createFooterNavigation(), fallbackCopyright);
                }
            }
        } else {
            const footer = document.createElement('footer');
            footer.className = 'container-fluid bg-dark py-5';
            const container = document.createElement('div');
            container.className = 'container text-center text-white-50';
            const copyright = document.createElement('p');
            copyright.className = 'mb-0';
            copyright.textContent = '© 2026 Neethus Wellness Spa. All rights reserved.';
            container.append(createFooterNavigation(), copyright);
            footer.appendChild(container);
            document.body.appendChild(footer);
        }
    }
})();

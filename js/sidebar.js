(function() {
  const navItems = [
    { label: 'Home', icon: 'Icone/vybe_home.svg', href: 'index.html', section: 'post' },
    { label: 'Net', icon: 'Icone/vybe_net.svg', href: 'net.html', section: 'net' },
    { label: 'Team', icon: 'Icone/vybe_community.svg', href: 'team.html', section: 'team' },
    { label: 'Salvati', icon: 'Icone/vybe_bookmarks.svg', href: 'profile.html?tab=saved', section: 'saved' }
  ];

  function getIcon(path) {
    return `<img src="${path}" alt="" class="ep-nav-icon">`;
  }

  function renderNavItems(isMobile) {
    const currentPath = window.location.pathname;
    const currentSearch = window.location.search;
    
    return navItems.map(item => {
      let isActive = false;
      
      // Determine active state
      if (item.href === 'index.html') {
          // Active if on index.html, homepage.html, or root
          isActive = currentPath.endsWith('/') || currentPath.includes('index.html') || currentPath.includes('homepage.html');
      } else if (item.href === 'profile.html?tab=saved') {
          // Active only if on profile AND tab=saved
          isActive = currentPath.includes('profile.html') && currentSearch.includes('tab=saved');
      } else {
          // Default match
          isActive = currentPath.includes(item.href);
      }
      
      const activeAttr = isActive ? 'aria-current="page"' : '';
      const activeClass = isActive ? 'active' : '';
      
      if (isMobile) {
          // Mobile Item
          return `
            <a href="${item.href}" class="ep-mobile-nav-item ${activeClass}" ${activeAttr} data-section="${item.section}">
              ${getIcon(item.icon)}
              <span>${item.label}</span>
            </a>
          `;
      } else {
          // Desktop Item
          return `
            <a href="${item.href}" class="ep-nav-item ${activeClass}" ${activeAttr} data-section="${item.section}">
              ${getIcon(item.icon)}
              <span>${item.label}</span>
            </a>
          `;
      }
    }).join('');
  }

  function initSidebar() {
    console.log('Initializing Global Sidebar Component...');
    
    // 1. Desktop Injection
    const desktopPlaceholder = document.getElementById('ep-global-sidebar');
    const existingNav = document.querySelector('.ep-sidebar-nav');
    
    if (desktopPlaceholder) {
        desktopPlaceholder.innerHTML = `<div class="ep-sidebar-nav">${renderNavItems(false)}</div>`;
        console.log('Sidebar injected into #ep-global-sidebar');
    } else if (existingNav && !existingNav.hasAttribute('data-manual')) {
        // Fallback: replace existing content
        existingNav.innerHTML = renderNavItems(false);
        console.log('Sidebar injected into existing .ep-sidebar-nav');
    }

    // 2. Mobile Injection
    let mobileNav = document.querySelector('.ep-mobile-nav');
    
    if (!mobileNav) {
        // Create if missing
        mobileNav = document.createElement('nav');
        mobileNav.className = 'ep-mobile-nav';
        // Add required classes for visibility control if not in CSS
        // Our CSS handles it, but let's be safe with standard Tailwind classes if used
        if (document.querySelector('script[src*="tailwindcss"]')) {
            mobileNav.classList.add('lg:hidden'); 
        }
        document.body.appendChild(mobileNav);
        console.log('Mobile nav created and appended');
    }
    
    if (!mobileNav.hasAttribute('data-manual')) {
        mobileNav.innerHTML = renderNavItems(true);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSidebar);
  } else {
    initSidebar();
  }
})();

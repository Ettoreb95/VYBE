
// Scroll to Top Helper

(function() {
  function initScrollHelper() {
    // Check if button already exists to avoid duplicates
    if (document.getElementById('back-to-top-btn')) return;

    // Create Button
    const btn = document.createElement('button');
    btn.id = 'back-to-top-btn';
    btn.setAttribute('aria-label', 'Torna in cima');
    btn.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 15l-6-6-6 6"/>
      </svg>
    `;
    document.body.appendChild(btn);

    // Visibility Logic
    const toggleVisibility = () => {
      if (window.scrollY > 300) {
        btn.classList.add('visible');
      } else {
        btn.classList.remove('visible');
      }
    };

    // Click Action
    btn.addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    });

    // Listen for scroll
    window.addEventListener('scroll', toggleVisibility);
    
    // Initial check
    toggleVisibility();
  }

  // Ensure execution whether DOM is loading or already ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScrollHelper);
  } else {
    initScrollHelper();
  }
})();

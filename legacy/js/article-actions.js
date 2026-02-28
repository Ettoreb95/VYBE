document.addEventListener('DOMContentLoaded', () => {
  // Load saved state on page load
  loadSavedState();

  // Event delegation for better performance and dynamic content
  document.body.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="save"]');
    if (btn) {
      e.preventDefault(); // Prevent default if it's inside a link
      toggleSave(btn);
    }
  });

  // Profile page specific logic
  const savedTabBtn = document.querySelector('.tab-list .tab:nth-child(2)'); // Assuming 2nd tab is "Salvati"
  if (savedTabBtn && savedTabBtn.textContent.trim() === 'Salvati') {
      savedTabBtn.addEventListener('click', () => {
          setTimeout(renderSavedArticles, 50); // Small delay to allow tab switch if needed
      });
      
      // Initial render if already active
      if (savedTabBtn.getAttribute('aria-selected') === 'true') {
          renderSavedArticles();
      }
      
      // Also listen for tab changes (mutation observer or custom events if tabs logic uses them)
      // For now, click is enough as it triggers the switch
  }
});

function getPostData(btn) {
  const card = btn.closest('.ep-post-card') || btn.closest('.ep-article-container') || btn.closest('.ep-featured-content');
  if (!card) return null;

  // Try to find title
  const titleEl = card.querySelector('.ep-post-title, .ep-article-header h1, .ep-featured-title');
  const title = titleEl ? titleEl.textContent.trim() : 'Articolo senza titolo';
  
  // Try to find image
  const imgEl = card.querySelector('.ep-post-image, .ep-article-image, .ep-featured-media img');
  const image = imgEl ? imgEl.src : 'https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?auto=compress&cs=tinysrgb&w=800'; // Default placeholder
  
  // Try to find author
  const authorEl = card.querySelector('.ep-post-author, .ep-author-pill, .ep-featured-author-name');
  const author = authorEl ? authorEl.textContent.trim() : 'Autore sconosciuto';
  
  // Create a unique ID based on title (simple slug)
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  return { id, title, image, author, date: new Date().toISOString() };
}

function toggleSave(btn) {
  const post = getPostData(btn);
  if (!post) {
      console.error('Impossible to retrieve post data');
      return;
  }

  const savedArticles = JSON.parse(localStorage.getItem('savedArticles') || '[]');
  const index = savedArticles.findIndex(p => p.id === post.id);
  
  let isSaved = false;

  if (index === -1) {
    // Save
    savedArticles.push(post);
    isSaved = true;
  } else {
    // Unsave
    savedArticles.splice(index, 1);
    isSaved = false;
  }

  localStorage.setItem('savedArticles', JSON.stringify(savedArticles));
  
  // Update all instances of this button on the page
  const allButtons = document.querySelectorAll('[data-action="save"]');
  allButtons.forEach(b => {
      const p = getPostData(b);
      if (p && p.id === post.id) {
          updateButtonState(b, isSaved);
      }
  });
  
  // Show feedback
  showToast(isSaved ? 'Articolo salvato!' : 'Articolo rimosso dai salvati.');
  
  // If we are on profile page and saved tab is active, refresh list
  const savedPanel = document.querySelectorAll('.tab-panel')[1];
  if (savedPanel && savedPanel.classList.contains('active')) {
      renderSavedArticles();
  }
}

function updateButtonState(btn, isSaved) {
  const span = btn.querySelector('span');
  const svg = btn.querySelector('svg');
  
  if (isSaved) {
    btn.classList.add('active');
    if (span) span.textContent = 'Salvato';
    btn.setAttribute('aria-pressed', 'true');
    if (svg) svg.style.fill = 'currentColor';
  } else {
    btn.classList.remove('active');
    if (span) span.textContent = 'Da leggere';
    btn.setAttribute('aria-pressed', 'false');
    if (svg) svg.style.fill = 'none';
  }
}

function loadSavedState() {
  const savedArticles = JSON.parse(localStorage.getItem('savedArticles') || '[]');
  const buttons = document.querySelectorAll('[data-action="save"]');
  
  buttons.forEach(btn => {
    const post = getPostData(btn);
    if (post) {
      const isSaved = savedArticles.some(p => p.id === post.id);
      updateButtonState(btn, isSaved);
    }
  });
}

function renderSavedArticles() {
  const savedPanel = document.querySelectorAll('.tab-panel')[1]; // Assuming 2nd panel is for saved
  if (!savedPanel) return;

  const savedArticles = JSON.parse(localStorage.getItem('savedArticles') || '[]');
  
  if (savedArticles.length === 0) {
    savedPanel.innerHTML = `
        <div class="state active" style="text-align: center; padding: 40px; color: var(--color-text-secondary);">
            <svg style="width: 48px; height: 48px; margin-bottom: 16px; opacity: 0.5;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
            <p>Non hai ancora salvato nessun articolo.</p>
        </div>`;
    return;
  }

  let html = '<div class="ep-post-grid">';
  savedArticles.forEach(article => {
    html += `
      <article class="ep-post-card">
        <div class="ep-post-media">
          <img src="${article.image}" alt="${article.title}" class="ep-post-image" loading="lazy">
        </div>
        <div class="ep-post-content">
            <div class="ep-post-header">
                <div class="ep-post-author">${article.author}</div>
            </div>
            <h3 class="ep-post-title">${article.title}</h3>
            <div class="ep-post-footer ep-post-actions">
                <button type="button" class="ep-action-btn active" data-action="save" aria-pressed="true">
                    <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
                    <span>Salvato</span>
                </button>
            </div>
        </div>
      </article>
    `;
  });
  html += '</div>';
  
  savedPanel.innerHTML = html;
}

function showToast(message) {
    let toast = document.querySelector('.ep-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'ep-toast';
        document.body.appendChild(toast);
    }
    
    toast.textContent = message;
    toast.classList.add('show');
    
    // Reset any existing timeout
    if (toast.timeoutId) clearTimeout(toast.timeoutId);
    
    toast.timeoutId = setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

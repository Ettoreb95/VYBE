(function() {
  const LIKED_POSTS_KEY = 'ep_liked_posts';
  const SAVED_ARTICLES_KEY = 'ep_saved_articles';

  // Helper to get liked posts
  function getLikedPosts() {
    try {
      return JSON.parse(localStorage.getItem(LIKED_POSTS_KEY) || '{}');
    } catch (e) {
      return {};
    }
  }

  // Helper to get saved articles
  function getSavedArticles() {
    try {
      return JSON.parse(localStorage.getItem(SAVED_ARTICLES_KEY) || '[]');
    } catch (e) {
      return [];
    }
  }

  // Update button UI state
  function updateButtonState(btn, type, isActive) {
    const icon = btn.querySelector('svg');
    if (isActive) {
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      if (icon) icon.style.fill = 'currentColor';
      
      if (type === 'save') {
        const textSpan = btn.querySelector('span');
        if (textSpan) textSpan.textContent = 'Salvato';
      }
      if (type === 'like') {
         btn.style.color = 'var(--color-primary)';
      }
    } else {
      btn.classList.remove('active');
      btn.setAttribute('aria-pressed', 'false');
      if (icon) icon.style.fill = 'none';
      
      if (type === 'save') {
        const textSpan = btn.querySelector('span');
        if (textSpan) textSpan.textContent = 'Da leggere';
      }
      if (type === 'like') {
         btn.style.color = '';
      }
    }
  }

  // Initialize buttons on load
  function initButtons() {
    const liked = getLikedPosts();
    const saved = getSavedArticles();
    const savedIds = saved.map(p => String(p.id));

    document.querySelectorAll('.ep-post-card').forEach(card => {
      // Get ID from dataset or try to infer/generate one
      let postId = card.dataset.postId;
      if (!postId) {
         // Fallback logic for static cards without IDs
         const title = card.querySelector('.ep-post-title')?.textContent.trim();
         if (title) {
            postId = 'static-' + title.replace(/\s+/g, '-').toLowerCase().substring(0, 30);
            card.dataset.postId = postId;
         }
      }
      
      if (!postId) return;

      // Like button
      const likeBtn = card.querySelector('button[data-action="like"]');
      if (likeBtn) {
        const isLiked = !!liked[postId];
        const isActive = likeBtn.classList.contains('active');

        if (isLiked && !isActive) {
           updateButtonState(likeBtn, 'like', true);
           const countSpan = likeBtn.querySelector('.ep-like-count');
           if (countSpan) {
              let c = parseInt(countSpan.textContent);
              if (!isNaN(c)) countSpan.textContent = c + 1;
           }
        } else if (!isLiked && isActive) {
           updateButtonState(likeBtn, 'like', false);
           const countSpan = likeBtn.querySelector('.ep-like-count');
           if (countSpan) {
              let c = parseInt(countSpan.textContent);
              if (!isNaN(c)) countSpan.textContent = Math.max(0, c - 1);
           }
        }
      }

      // Save button
      const saveBtn = card.querySelector('button[data-action="save"]');
      if (saveBtn) {
        if (savedIds.includes(postId)) {
          updateButtonState(saveBtn, 'save', true);
        } else {
          updateButtonState(saveBtn, 'save', false);
        }
      }
    });
  }

  // Handle click events via delegation
  document.addEventListener('click', function(e) {
    const btn = e.target.closest('.ep-action-btn');
    if (!btn) return;

    const action = btn.dataset.action;
    const card = btn.closest('.ep-post-card');
    if (!card) return;

    // Ensure we have an ID
    let postId = card.dataset.postId;
    if (!postId) {
         const title = card.querySelector('.ep-post-title')?.textContent.trim();
         if (title) {
            postId = 'static-' + title.replace(/\s+/g, '-').toLowerCase().substring(0, 30);
            card.dataset.postId = postId;
         } else {
            return;
         }
    }

    if (action === 'like') {
      e.preventDefault();
      e.stopPropagation();
      
      const liked = getLikedPosts();
      const isLiked = !!liked[postId];
      const countSpan = btn.querySelector('.ep-like-count');
      let count = parseInt(countSpan?.textContent || '0');
      if (isNaN(count)) count = 0;

      if (isLiked) {
        delete liked[postId];
        count = Math.max(0, count - 1);
        updateButtonState(btn, 'like', false);
      } else {
        liked[postId] = true;
        count++;
        updateButtonState(btn, 'like', true);
      }
      
      if (countSpan) countSpan.textContent = count;
      localStorage.setItem(LIKED_POSTS_KEY, JSON.stringify(liked));
    } 
    else if (action === 'save') {
      e.preventDefault();
      e.stopPropagation();

      const saved = getSavedArticles();
      const isSaved = saved.some(p => String(p.id) === postId);
      
      if (isSaved) {
        const newSaved = saved.filter(p => String(p.id) !== postId);
        localStorage.setItem(SAVED_ARTICLES_KEY, JSON.stringify(newSaved));
        updateButtonState(btn, 'save', false);
      } else {
        // Extract post data
        const title = card.querySelector('.ep-post-title')?.textContent.trim() || 'Articolo';
        const metaText = card.querySelector('.ep-post-meta')?.textContent || '';
        const topic = metaText.split('·')[1]?.trim() || 'Generale'; 
        const date = metaText.split('·')[0]?.trim() || 'Recente';
        const image = card.querySelector('img')?.src || '';
        // Try to find read time in footer or default
        const footerSpans = card.querySelectorAll('.ep-post-footer span');
        let readTime = '3 min';
        if (footerSpans.length > 0) readTime = footerSpans[0].textContent;
        
        saved.push({
          id: postId,
          title,
          topic,
          date,
          image,
          readTime,
          likes: 0 
        });
        localStorage.setItem(SAVED_ARTICLES_KEY, JSON.stringify(saved));
        updateButtonState(btn, 'save', true);
      }
    }
    else if (action === 'comment') {
       e.preventDefault();
       e.stopPropagation();
       window.location.href = 'article.html?post=' + encodeURIComponent(postId) + '#comments';
    }
  });

  // Run init on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initButtons);
  } else {
    initButtons();
  }
  
  // Expose for external calls (e.g. after infinite scroll load)
  window.epInitArticleActions = initButtons;

})();

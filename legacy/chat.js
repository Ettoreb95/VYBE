
// Chat System Implementation

const EP_CHAT_STORAGE_KEY = 'ep_chat_data'; // Stores messages { friendId: [msgs] }
const EP_CHAT_STATE_KEY = 'ep_chat_state';  // Stores UI state

// Mock Data
const MOCK_FRIENDS = [
  { id: 1, name: 'Marco Bianchi', avatar: 'Icone/vybe_profile.svg', status: 'online', lastMsg: 'Ciao! Come va il progetto?', history: [] },
  { id: 2, name: 'Giulia Rossi', avatar: 'Icone/vybe_profile.svg', status: 'busy', lastMsg: 'Ci sentiamo dopo.', history: [] },
  { id: 3, name: 'Luca Verdi', avatar: 'Icone/vybe_profile.svg', status: 'offline', lastMsg: 'Ho inviato i documenti.', history: [] },
  { id: 4, name: 'Sofia Neri', avatar: 'Icone/vybe_profile.svg', status: 'online', lastMsg: 'Grande!', history: [] },
  { id: 5, name: 'Alessandro Gialli', avatar: 'Icone/vybe_profile.svg', status: 'offline', lastMsg: 'A domani.', history: [] }
];

// State Management
let chatState = {
  openChats: [], // Array of chat IDs currently open
  minimizedChats: [], // Array of chat IDs currently minimized
  positions: {}, // { chatId: { x, y, width, height } }
  activeFilter: 'all', // 'all', 'online', 'recent'
  searchQuery: ''
};

// Message Data Management
let chatData = {}; // { friendId: [ { text, type, time } ] }

// Initialize Chat System
document.addEventListener('DOMContentLoaded', () => {
  loadChatState();
  loadChatData();
  initSidebarWidget();
  restoreOpenChats();
  
  // Poll for "new messages" simulation
  // setInterval(simulateIncomingMessage, 30000); // Disabilitato per richiesta utente
});

function loadChatState() {
  const savedState = localStorage.getItem(EP_CHAT_STATE_KEY);
  if (savedState) {
    chatState = JSON.parse(savedState);
  }
}

function saveChatState() {
  localStorage.setItem(EP_CHAT_STATE_KEY, JSON.stringify(chatState));
}

function loadChatData() {
  const savedData = localStorage.getItem(EP_CHAT_STORAGE_KEY);
  if (savedData) {
    chatData = JSON.parse(savedData);
    // Sync with MOCK_FRIENDS history for easy access
    MOCK_FRIENDS.forEach(friend => {
      if (chatData[friend.id]) {
        friend.history = chatData[friend.id];
        // Update lastMsg from history if available
        if (friend.history.length > 0) {
          friend.lastMsg = friend.history[friend.history.length - 1].text;
        }
      }
    });
  }
}

function saveChatData() {
  localStorage.setItem(EP_CHAT_STORAGE_KEY, JSON.stringify(chatData));
}

// Sidebar Widget Integration
function initSidebarWidget() {
  const notifSection = document.querySelector('.ep-sidebar-notifications');
  if (!notifSection) return; // Exit if sidebar not found

  // Check if already exists
  if (document.querySelector('.ep-sidebar-chat')) return;

  const chatWidget = document.createElement('section');
  chatWidget.className = 'ep-card ep-sidebar-chat';
  chatWidget.innerHTML = `
    <div class="ep-chat-header">
      <div class="ep-chat-title">
        <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
        Chat
      </div>
      <div class="ep-chat-controls">
        <button class="ep-chat-filter-btn" id="ep-chat-filter-toggle" title="Filtra">
          <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M6 12h12M10 18h4"></path></svg>
        </button>
        <div class="ep-chat-dropdown" id="ep-chat-filter-menu">
          <div class="ep-dropdown-item" data-filter="all">Tutti</div>
          <div class="ep-dropdown-item" data-filter="online">Online</div>
          <div class="ep-dropdown-item" data-filter="recent">Recenti</div>
        </div>
      </div>
    </div>
    
    <div class="ep-chat-search-container">
      <svg class="ep-chat-search-icon" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
      <input type="text" class="ep-chat-search-input" placeholder="Cerca amico..." id="ep-chat-search">
    </div>
    
    <ul class="ep-chat-list" id="ep-chat-list">
      <!-- Friends rendered here -->
    </ul>
  `;

  notifSection.parentNode.insertBefore(chatWidget, notifSection.nextSibling);

  // Event Listeners
  document.getElementById('ep-chat-search').addEventListener('input', (e) => {
    chatState.searchQuery = e.target.value.toLowerCase();
    renderFriendList();
  });

  const filterToggle = document.getElementById('ep-chat-filter-toggle');
  const filterMenu = document.getElementById('ep-chat-filter-menu');
  
  filterToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    filterMenu.classList.toggle('show');
  });

  document.addEventListener('click', () => {
    filterMenu.classList.remove('show');
  });

  filterMenu.querySelectorAll('.ep-dropdown-item').forEach(item => {
    item.addEventListener('click', (e) => {
      chatState.activeFilter = e.target.dataset.filter;
      renderFriendList();
    });
  });

  renderFriendList();
}

function renderFriendList() {
  const list = document.getElementById('ep-chat-list');
  if (!list) return;
  list.innerHTML = '';

  const filtered = MOCK_FRIENDS.filter(friend => {
    // Search Filter
    if (chatState.searchQuery && !friend.name.toLowerCase().includes(chatState.searchQuery)) return false;
    
    // Category Filter
    if (chatState.activeFilter === 'online' && friend.status !== 'online') return false;
    // (Recent logic would check timestamps, skipping for simplicity)
    
    return true;
  });

  // Sort alphabetically
  filtered.sort((a, b) => a.name.localeCompare(b.name));

  filtered.forEach(friend => {
    const li = document.createElement('li');
    li.className = 'ep-chat-item';
    li.innerHTML = `
      <div class="ep-chat-avatar-wrapper">
        <img src="${friend.avatar}" class="ep-chat-avatar" alt="${friend.name}">
        <span class="ep-chat-status-dot status-${friend.status}"></span>
      </div>
      <div class="ep-chat-info">
        <div class="ep-chat-name">${friend.name}</div>
        <div class="ep-chat-last-msg">${friend.lastMsg}</div>
      </div>
    `;
    li.addEventListener('click', () => openChat(friend.id));
    list.appendChild(li);
  });
}

// Chat Window Management
function openChat(friendId) {
  if (chatState.openChats.includes(friendId)) {
    // Bring to front or maximize
    const win = document.getElementById(`chat-window-${friendId}`);
    if (win) {
        if (win.classList.contains('minimized')) toggleMinimize(friendId);
        win.style.display = 'flex';
        // Bring to front logic (z-index)
        win.style.zIndex = getMaxZIndex() + 1;
    }
    return;
  }

  chatState.openChats.push(friendId);
  saveChatState();
  createChatWindow(friendId);
}

function getMaxZIndex() {
  return Math.max(
    ...Array.from(document.querySelectorAll('.ep-chat-window'), el => parseFloat(window.getComputedStyle(el).zIndex) || 1000),
    1000
  );
}

function createChatWindow(friendId) {
  const friend = MOCK_FRIENDS.find(f => f.id === friendId);
  if (!friend) return;

  const win = document.createElement('div');
  win.id = `chat-window-${friendId}`;
  win.className = 'ep-chat-window';
  win.style.zIndex = getMaxZIndex() + 1;
  
  // Restore position if saved
  if (chatState.positions[friendId]) {
    const pos = chatState.positions[friendId];
    win.style.left = pos.x + 'px';
    win.style.top = pos.y + 'px';
    if (pos.width) win.style.width = pos.width + 'px';
    if (pos.height) win.style.height = pos.height + 'px';
  } else {
    // Default staggered position
    const offset = chatState.openChats.length * 20;
    win.style.right = (80 + offset) + 'px';
    win.style.bottom = '20px';
  }

  win.innerHTML = `
    <div class="ep-chat-window-header">
      <div class="ep-chat-window-user">
        <img src="${friend.avatar}" class="ep-chat-window-avatar">
        <div>
          <div class="ep-chat-window-name">${friend.name}</div>
          <span class="ep-chat-window-status">${friend.status}</span>
        </div>
      </div>
      <div class="ep-chat-window-actions">
        <button class="ep-chat-action-btn minimize-btn" title="Riduci a icona">_</button>
        <button class="ep-chat-action-btn close-btn" title="Chiudi">✕</button>
      </div>
    </div>
    <div class="ep-chat-messages" id="messages-${friendId}">
      <!-- Messages -->
    </div>
    <div class="ep-chat-input-area">
      <input type="text" class="ep-chat-input" placeholder="Scrivi un messaggio..." id="input-${friendId}">
      <button class="ep-chat-send-btn">
        <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"></path></svg>
      </button>
    </div>
  `;

  document.body.appendChild(win);

  // Load History
  loadMessages(friendId);

  // Event Listeners
  win.querySelector('.close-btn').addEventListener('click', () => closeChat(friendId));
  win.querySelector('.minimize-btn').addEventListener('click', () => toggleMinimize(friendId));
  
  const input = win.querySelector(`#input-${friendId}`);
  const sendBtn = win.querySelector('.ep-chat-send-btn');

  const sendMessage = () => {
    const text = input.value.trim();
    if (!text) return;
    addMessage(friendId, text, 'sent');
    input.value = '';
    
    // Simulate Reply
    showTyping(friendId);
    setTimeout(() => {
      removeTyping(friendId);
      addMessage(friendId, "Messaggio ricevuto simulato! 👍", 'received');
    }, 2500);
  };

  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
  });
  sendBtn.addEventListener('click', sendMessage);

  // Drag Logic
  makeDraggable(win, friendId);
}

function closeChat(friendId) {
  const win = document.getElementById(`chat-window-${friendId}`);
  if (win) win.remove();
  chatState.openChats = chatState.openChats.filter(id => id !== friendId);
  chatState.minimizedChats = chatState.minimizedChats.filter(id => id !== friendId);
  delete chatState.positions[friendId];
  saveChatState();
}

function toggleMinimize(friendId) {
  const win = document.getElementById(`chat-window-${friendId}`);
  if (!win) return;

  if (chatState.minimizedChats.includes(friendId)) {
    // Maximize
    chatState.minimizedChats = chatState.minimizedChats.filter(id => id !== friendId);
    win.classList.remove('minimized');
    win.innerHTML = ''; // Rebuild content
    win.remove(); // Remove and recreate to reset structure easily or just toggle class
    createChatWindow(friendId); // Simplest way to restore full structure
  } else {
    // Minimize
    chatState.minimizedChats.push(friendId);
    win.classList.add('minimized');
    const friend = MOCK_FRIENDS.find(f => f.id === friendId);
    win.innerHTML = `
      <div class="ep-minimized-bubble" title="${friend.name}">
        <img src="${friend.avatar}" class="ep-minimized-avatar">
        <span class="ep-unread-badge" style="display:none">1</span>
      </div>
    `;
    win.querySelector('.ep-minimized-bubble').addEventListener('click', () => toggleMinimize(friendId));
  }
  saveChatState();
}

function makeDraggable(element, friendId) {
  const header = element.querySelector('.ep-chat-window-header');
  if (!header) return; // Minimized state handles click differently

  let isDragging = false;
  let startX, startY, initialLeft, initialTop;

  header.addEventListener('mousedown', (e) => {
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = element.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
    element.style.zIndex = getMaxZIndex() + 1; // Bring to front
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    e.preventDefault(); // Prevent text selection
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    element.style.left = `${initialLeft + dx}px`;
    element.style.top = `${initialTop + dy}px`;
    element.style.right = 'auto'; // Disable right positioning once dragged
    element.style.bottom = 'auto';
  });

  document.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      // Save position
      const rect = element.getBoundingClientRect();
      chatState.positions[friendId] = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
      saveChatState();
    }
  });
}

function addMessage(friendId, text, type) {
  const container = document.getElementById(`messages-${friendId}`);
  
  const msgObj = { text, type, time: new Date() };

  // Save to memory
  const friend = MOCK_FRIENDS.find(f => f.id === friendId);
  if (friend) {
    if (!friend.history) friend.history = [];
    friend.history.push(msgObj);
    friend.lastMsg = text;
  }

  // Save to Storage
  if (!chatData[friendId]) chatData[friendId] = [];
  chatData[friendId].push(msgObj);
  saveChatData();

  // Update List UI if visible
  renderFriendList();

  if (!container) return; // Window closed

  const msgDiv = document.createElement('div');
  msgDiv.className = `ep-message ep-message-${type}`;
  msgDiv.innerHTML = `
    ${text}
    <span class="ep-message-time">${new Date(msgObj.time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
  `;
  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;
}

function loadMessages(friendId) {
  const friend = MOCK_FRIENDS.find(f => f.id === friendId);
  const container = document.getElementById(`messages-${friendId}`);
  if (!container) return;

  if (friend.history) {
    friend.history.forEach(msg => {
        const msgDiv = document.createElement('div');
        msgDiv.className = `ep-message ep-message-${msg.type}`;
        msgDiv.innerHTML = `
            ${msg.text}
            <span class="ep-message-time">${new Date(msg.time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
        `;
        container.appendChild(msgDiv);
    });
    container.scrollTop = container.scrollHeight;
  }
}

function showTyping(friendId) {
  const container = document.getElementById(`messages-${friendId}`);
  if (!container) return;
  
  if (container.querySelector('.ep-typing-indicator')) return;

  const typingDiv = document.createElement('div');
  typingDiv.className = 'ep-typing-indicator';
  typingDiv.innerHTML = `
    <div class="ep-typing-dot"></div>
    <div class="ep-typing-dot"></div>
    <div class="ep-typing-dot"></div>
  `;
  container.appendChild(typingDiv);
  container.scrollTop = container.scrollHeight;
}

function removeTyping(friendId) {
  const container = document.getElementById(`messages-${friendId}`);
  if (!container) return;
  const typingIndicator = container.querySelector('.ep-typing-indicator');
  if (typingIndicator) typingIndicator.remove();
}

function restoreOpenChats() {
  chatState.openChats.forEach(id => {
    createChatWindow(id);
    if (chatState.minimizedChats.includes(id)) {
      // Re-apply minimization logic immediately
      const win = document.getElementById(`chat-window-${id}`);
      if (win) {
         win.classList.add('minimized');
         const friend = MOCK_FRIENDS.find(f => f.id === id);
         win.innerHTML = `
          <div class="ep-minimized-bubble" title="${friend.name}">
            <img src="${friend.avatar}" class="ep-minimized-avatar">
            <span class="ep-unread-badge" style="display:none">1</span>
          </div>
        `;
        win.querySelector('.ep-minimized-bubble').addEventListener('click', () => toggleMinimize(id));
      }
    }
  });
}

function simulateIncomingMessage() {
  const randomFriend = MOCK_FRIENDS[Math.floor(Math.random() * MOCK_FRIENDS.length)];
  
  // Logic: 
  // 1. If chat open, just add message.
  // 2. If chat closed, open it (user requirement: "aprirsi automaticamente in primo piano").
  
  if (!chatState.openChats.includes(randomFriend.id)) {
    openChat(randomFriend.id);
  }
  
  // Check if minimized
  if (chatState.minimizedChats.includes(randomFriend.id)) {
    const win = document.getElementById(`chat-window-${randomFriend.id}`);
    if (win) {
        const badge = win.querySelector('.ep-unread-badge');
        if (badge) {
            badge.style.display = 'flex';
            badge.textContent = parseInt(badge.textContent || 0) + 1;
        }
        // Play sound (mock)
        console.log('Ding!');
    }
  } else {
    // Normal message
    addMessage(randomFriend.id, "Nuovo messaggio automatico! 👋", 'received');
  }
}

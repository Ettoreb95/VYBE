import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { Search, Send, MessageCircle } from 'lucide-react';

const Messages = () => {
  const { currentUser } = useSelector((state) => state.user);
  const location = useLocation();
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messageInput, setMessageInput] = useState('');
  
  // Get search query from URL
  const searchParams = new URLSearchParams(location.search);
  const searchQuery = searchParams.get('q') || '';
  const [filterText, setFilterText] = useState(searchQuery);

  // Sync URL -> State
  useEffect(() => {
    setFilterText(searchQuery);
  }, [searchQuery]);

  // Dati mock per le conversazioni
  const [conversations] = useState([
    {
      id: 1,
      user: {
        id: 101,
        name: 'Marco Rossi',
        initials: 'MR',
        avatarColor: 'bg-blue-100',
        textColor: 'text-blue-600',
        isOnline: true
      },
      lastMessage: 'Hai visto il nuovo thread?',
      timestamp: '10:30',
      unreadCount: 2
    },
    {
      id: 2,
      user: {
        id: 102,
        name: 'Giulia Bianchi',
        initials: 'GB',
        avatarColor: 'bg-purple-100',
        textColor: 'text-purple-600',
        isOnline: false
      },
      lastMessage: 'Ci sentiamo dopo!',
      timestamp: 'Ieri',
      unreadCount: 0
    },
    {
      id: 3,
      user: {
        id: 103,
        name: 'Luca Verdi',
        initials: 'LV',
        avatarColor: 'bg-green-100',
        textColor: 'text-green-600',
        isOnline: true
      },
      lastMessage: 'Perfetto, grazie mille.',
      timestamp: 'Lun',
      unreadCount: 0
    }
  ]);

  // Dati mock per i messaggi
  const [messages] = useState({
    1: [
      { id: 1, senderId: 101, text: 'Ciao! Come va?', timestamp: '10:00' },
      { id: 2, senderId: 999, text: 'Tutto bene grazie, tu?', timestamp: '10:05' }, // 999 è l'ID dell'utente corrente (mock)
      { id: 3, senderId: 101, text: 'Hai visto il nuovo thread?', timestamp: '10:30' }
    ],
    2: [
      { id: 1, senderId: 999, text: 'Ciao Giulia!', timestamp: 'Ieri 15:00' },
      { id: 2, senderId: 102, text: 'Ehi! Ci sentiamo dopo!', timestamp: 'Ieri 15:30' }
    ],
    3: [
      { id: 1, senderId: 103, text: 'Grazie per l\'aiuto', timestamp: 'Lun 09:00' },
      { id: 2, senderId: 999, text: 'Perfetto, grazie mille.', timestamp: 'Lun 09:15' }
    ]
  });

  const activeConversation = conversations.find(c => c.id === activeConversationId);
  const currentMessages = activeConversationId ? messages[activeConversationId] : [];

  // Filtro conversazioni
  const filteredConversations = conversations.filter(conv => {
    if (!filterText) return true;
    const lowerFilter = filterText.toLowerCase();
    return (
      conv.user.name.toLowerCase().includes(lowerFilter) ||
      conv.lastMessage.toLowerCase().includes(lowerFilter)
    );
  });

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!messageInput.trim()) return;
    // Logica mock per invio messaggio
    console.log('Invio messaggio:', messageInput);
    setMessageInput('');
  };

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-100px)] md:h-[calc(100vh-120px)]">
      <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-6 px-4 md:px-0">
        Messaggi
      </h1>

      <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] overflow-hidden border border-[var(--border-subtle)] mx-4 md:mx-0 h-[calc(100%-80px)] md:grid md:grid-cols-[300px_1fr]">
        
        {/* Colonna sinistra: Lista Conversazioni */}
        <div className={`flex flex-col border-r border-[var(--border-subtle)] h-full ${activeConversationId ? 'hidden md:flex' : 'flex'}`}>
          {/* Search Bar Removed - handled by Header */}

          {/* Lista Utenti */}
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {filteredConversations.length === 0 && (
                <div className="p-4 text-center text-[var(--text-muted)] text-sm">
                    {filterText ? 'Nessuna conversazione trovata.' : 'Nessuna conversazione recente.'}
                </div>
            )}
            {filteredConversations.map((conv) => (
              <div 
                key={conv.id}
                onClick={() => setActiveConversationId(conv.id)}
                className={`p-4 cursor-pointer hover:bg-[var(--bg-hover)] transition-all duration-[var(--duration-base)] flex items-center gap-3
                  ${activeConversationId === conv.id ? 'bg-[var(--accent-soft)] border-l-2 border-[var(--accent)]' : 'border-l-2 border-transparent'}
                `}
              >
                {/* Avatar */}
                <div className="relative">
                  <div className={`w-10 h-10 rounded-full ${conv.user.avatarColor || 'bg-[var(--accent-soft)]'} flex items-center justify-center ${conv.user.textColor || 'text-[var(--accent)]'} font-semibold text-sm border border-[var(--border-subtle)]`}>
                    {conv.user.initials}
                  </div>
                  {conv.user.isOnline && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-[var(--bg-surface)] rounded-full"></div>
                  )}
                </div>

                {/* Info Conversazione */}
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline mb-0.5">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {conv.user.name}
                    </h3>
                    <span className="text-xs text-[var(--text-muted)] ml-2 whitespace-nowrap">
                      {conv.timestamp}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <p className={`text-xs truncate pr-2 ${conv.unreadCount > 0 ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'}`}>
                      {conv.lastMessage}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-[var(--accent)] text-white text-[10px] font-bold rounded-full">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Colonna destra: Chat Window */}
        <div className={`flex flex-col h-full bg-[var(--bg-surface)] ${!activeConversationId ? 'hidden md:flex' : 'flex'}`}>
          {activeConversationId ? (
            <>
              {/* Header Chat */}
              <div className="p-4 border-b border-[var(--border-subtle)] flex items-center gap-3 shrink-0">
                <button 
                  className="md:hidden mr-1 text-[var(--text-secondary)]"
                  onClick={() => setActiveConversationId(null)}
                >
                  ←
                </button>
                <div className="relative">
                  <div className={`w-10 h-10 rounded-full ${activeConversation.user.avatarColor || 'bg-[var(--accent-soft)]'} flex items-center justify-center ${activeConversation.user.textColor || 'text-[var(--accent)]'} font-semibold text-sm border border-[var(--border-subtle)]`}>
                    {activeConversation.user.initials}
                  </div>
                  {activeConversation.user.isOnline && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-[var(--bg-surface)] rounded-full"></div>
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {activeConversation.user.name}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {activeConversation.user.isOnline ? 'Online' : 'Offline'}
                  </p>
                </div>
              </div>

              {/* Area Messaggi */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[var(--bg-base)]/30">
                {currentMessages.map((msg) => {
                  const isMe = msg.senderId === 999; // Mock current user ID
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      <div className={`max-w-[75%] px-4 py-2 shadow-sm
                        ${isMe 
                          ? 'bg-[var(--accent)] text-white rounded-[var(--radius-lg)] rounded-br-sm' 
                          : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-[var(--radius-lg)] rounded-bl-sm'
                        }
                      `}>
                        <p className="text-sm">{msg.text}</p>
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)] mt-1 px-1">
                        {msg.timestamp}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Input Area */}
              <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0">
                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Scrivi un messaggio..."
                    className="flex-1 px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-[var(--radius-full)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                  <button 
                    type="submit"
                    disabled={!messageInput.trim()}
                    className="p-2 rounded-full bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm flex items-center justify-center w-10 h-10"
                  >
                    <Send size={18} />
                  </button>
                </form>
              </div>
            </>
          ) : (
            /* Stato Vuoto */
            <div className="flex-1 flex flex-col items-center justify-center text-[var(--text-muted)] p-8">
              <div className="w-16 h-16 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center mb-4">
                <MessageCircle size={32} className="text-[var(--text-secondary)]" />
              </div>
              <p className="text-sm font-medium">Seleziona una conversazione per iniziare</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default Messages;

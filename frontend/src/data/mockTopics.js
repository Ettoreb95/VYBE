import {
  Cpu,
  Bot,
  Palette,
  Music,
  Gamepad2,
  Bitcoin,
  Rocket,
  PenTool,
  Landmark,
  Microscope,
} from 'lucide-react';

// Mock Topics Data
export const MOCK_TOPICS = [
  {
    id: 'tech',
    name: 'Tech',
    icon: Cpu,
    emoji: '💻',
    followers: 12500,
    interactions: 16740,
    description: 'Ultime novità dal mondo della tecnologia, gadget e software.',
    trending: true,
    isFollowed: false,
  },
  {
    id: 'ai',
    name: 'AI',
    icon: Bot,
    emoji: '🤖',
    followers: 8900,
    interactions: 14310,
    description: "Intelligenza Artificiale, Machine Learning e il futuro dell'automazione.",
    trending: true,
    isFollowed: false,
  },
  {
    id: 'art',
    name: 'Art',
    icon: Palette,
    emoji: '🎨',
    followers: 5400,
    interactions: 6120,
    description: 'Pittura, scultura, digitale e tutto ciò che è creatività visiva.',
    trending: false,
    isFollowed: false,
  },
  {
    id: 'music',
    name: 'Music',
    icon: Music,
    emoji: '🎵',
    followers: 7200,
    interactions: 7480,
    description: 'Discussioni su album, concerti, strumenti e teoria musicale.',
    trending: false,
    isFollowed: false,
  },
  {
    id: 'gaming',
    name: 'Gaming',
    icon: Gamepad2,
    emoji: '🎮',
    followers: 15600,
    interactions: 18250,
    description: 'Videogiochi, eSports, recensioni e community di giocatori.',
    trending: true,
    isFollowed: false,
  },
  {
    id: 'crypto',
    name: 'Crypto',
    icon: Bitcoin,
    emoji: '₿',
    followers: 9800,
    interactions: 12110,
    description: "Bitcoin, Ethereum, DeFi e l'universo delle criptovalute.",
    trending: false,
    isFollowed: false,
  },
  {
    id: 'startups',
    name: 'Startups',
    icon: Rocket,
    emoji: '🚀',
    followers: 6300,
    interactions: 9800,
    description: 'Imprenditoria, venture capital e storie di successo.',
    trending: true,
    isFollowed: false,
  },
  {
    id: 'design',
    name: 'Design',
    icon: PenTool,
    emoji: '✨',
    followers: 4100,
    interactions: 5010,
    description: 'UI/UX, graphic design, architettura e tendenze visive.',
    trending: false,
    isFollowed: false,
  },
  {
    id: 'politics',
    name: 'Politics',
    icon: Landmark,
    emoji: '⚖️',
    followers: 3500,
    interactions: 6400,
    description: 'Attualità politica, dibattiti e analisi socio-economiche.',
    trending: true,
    isFollowed: false,
  },
  {
    id: 'science',
    name: 'Science',
    icon: Microscope,
    emoji: '🔬',
    followers: 8200,
    interactions: 9060,
    description: 'Scoperte scientifiche, spazio, biologia e ricerca.',
    trending: false,
    isFollowed: false,
  },
];

const AUTHORS = [
  'Marco',
  'Giulia',
  'Davide',
  'Sara',
  'Elena',
  'Luca',
  'Matteo',
  'Chiara',
  'Alessandro',
  'Francesca',
];

// Helper to generate random date within last X days
const getRandomDate = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - Math.floor(Math.random() * days));
  return date.toISOString();
};

// Generate mock threads
const generateMockThreadPool = (count = 300) => {
  return Array.from({ length: count }).map((_, i) => {
    const author = AUTHORS[Math.floor(Math.random() * AUTHORS.length)];
    // Assign 1-2 random topics to each thread
    const primaryTopic = MOCK_TOPICS[Math.floor(Math.random() * MOCK_TOPICS.length)];
    const secondaryTopic =
      Math.random() > 0.5 ? MOCK_TOPICS[Math.floor(Math.random() * MOCK_TOPICS.length)] : null;

    const tags = [primaryTopic.id];
    if (secondaryTopic && secondaryTopic.id !== primaryTopic.id) {
      tags.push(secondaryTopic.id);
    }

    return {
      id: `thread-${i}`,
      author: {
        username: author,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${author}`,
      },
      title: `Discussione su ${primaryTopic.name} ${secondaryTopic ? `e ${secondaryTopic.name}` : ''} #${i}`,
      excerpt: `Ecco un approfondimento interessante riguardo ${primaryTopic.name}. Cosa ne pensate delle ultime novità in questo settore?`,
      tags: tags,
      metrics: {
        views: Math.floor(Math.random() * 5000) + 100,
        replies: Math.floor(Math.random() * 200) + 5,
        likes: Math.floor(Math.random() * 1000) + 10,
        shares: Math.floor(Math.random() * 100),
      },
      createdAt: getRandomDate(60),
      timestamp: '2h fa', // Static for now, usually calculated
    };
  });
};

export const MOCK_THREADS = generateMockThreadPool();

export const getTopicById = (id) => {
  return MOCK_TOPICS.find((t) => t.id === id);
};

export const getTrendingTopics = () => {
  return MOCK_TOPICS.filter((t) => t.trending);
};

export const getThreadsByTopic = (topicId, page = 1, limit = 10, sortBy = 'recent', query = '') => {
  let filtered = MOCK_THREADS.filter((t) => t.tags.includes(topicId));

  // Filter by query if present
  if (query) {
    const lowerQuery = query.toLowerCase();
    filtered = filtered.filter(
      (t) =>
        t.title.toLowerCase().includes(lowerQuery) ||
        t.author.username.toLowerCase().includes(lowerQuery) ||
        t.excerpt.toLowerCase().includes(lowerQuery),
    );
  }

  // Sort logic
  if (sortBy === 'recent') {
    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else if (sortBy === 'discussed') {
    filtered.sort((a, b) => b.metrics.replies - a.metrics.replies);
  } else if (sortBy === 'trending') {
    filtered.sort(
      (a, b) => b.metrics.likes + b.metrics.views - (a.metrics.likes + a.metrics.views),
    );
  }

  const start = (page - 1) * limit;
  const end = start + limit;

  return {
    data: filtered.slice(start, end),
    hasMore: end < filtered.length,
    total: filtered.length,
  };
};

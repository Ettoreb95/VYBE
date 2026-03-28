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
  Award,
  Tag,
} from 'lucide-react';

export const THREAD_VISUALS = {
  tech: { icon: Cpu, color: '#4f46e5', name: 'Tech' },
  ai: { icon: Bot, color: '#0ea5e9', name: 'AI' },
  art: { icon: Palette, color: '#f43f5e', name: 'Art' },
  music: { icon: Music, color: '#22c55e', name: 'Music' },
  gaming: { icon: Gamepad2, color: '#a855f7', name: 'Gaming' },
  crypto: { icon: Bitcoin, color: '#f59e0b', name: 'Crypto' },
  startups: { icon: Rocket, color: '#ef4444', name: 'Startups' },
  design: { icon: PenTool, color: '#14b8a6', name: 'Design' },
  politics: { icon: Landmark, color: '#64748b', name: 'Politics' },
  science: { icon: Microscope, color: '#3b82f6', name: 'Science' },
};

export const DEFAULT_THREAD_VISUAL = { icon: Award, color: 'var(--accent)', name: null };

export function getThreadVisual(threadId) {
  if (!threadId || typeof threadId !== 'string') return DEFAULT_THREAD_VISUAL;
  const key = threadId.trim().toLowerCase();
  return THREAD_VISUALS[key] || { icon: Tag, color: 'var(--text-muted)', name: threadId };
}

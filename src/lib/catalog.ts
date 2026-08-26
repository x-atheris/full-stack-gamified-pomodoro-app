export type CatalogApp = {
  name: string;
  icon: string;
  color: string;
  category: string;
};

export const APP_CATEGORIES = [
  "social",
  "video",
  "messaging",
  "gaming",
  "shopping",
  "other",
] as const;

export const APP_CATALOG: CatalogApp[] = [
  { name: "Instagram", icon: "instagram", color: "#e1306c", category: "social" },
  { name: "TikTok", icon: "music", color: "#22d3ee", category: "video" },
  { name: "YouTube", icon: "youtube", color: "#ff0033", category: "video" },
  { name: "X (Twitter)", icon: "twitter", color: "#60a5fa", category: "social" },
  { name: "Snapchat", icon: "ghost", color: "#facc15", category: "social" },
  { name: "Reddit", icon: "messages", color: "#fb923c", category: "social" },
  { name: "Netflix", icon: "tv", color: "#ef4444", category: "video" },
  { name: "Discord", icon: "gamepad", color: "#818cf8", category: "gaming" },
  { name: "WhatsApp", icon: "message", color: "#34d399", category: "messaging" },
  { name: "Telegram", icon: "send", color: "#38bdf8", category: "messaging" },
  { name: "Twitch", icon: "twitch", color: "#a78bfa", category: "gaming" },
  { name: "Facebook", icon: "facebook", color: "#3b82f6", category: "social" },
  { name: "Pinterest", icon: "camera", color: "#f43f5e", category: "social" },
  { name: "Amazon", icon: "shopping", color: "#fbbf24", category: "shopping" },
  { name: "Spotify", icon: "headphones", color: "#4ade80", category: "other" },
  { name: "Browser", icon: "globe", color: "#94a3b8", category: "other" },
];

export const ICON_KEYS = [
  "instagram",
  "music",
  "youtube",
  "twitter",
  "ghost",
  "messages",
  "tv",
  "gamepad",
  "message",
  "send",
  "twitch",
  "facebook",
  "camera",
  "shopping",
  "headphones",
  "globe",
  "smartphone",
] as const;

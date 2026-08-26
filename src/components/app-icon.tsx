"use client";

import {
  Camera,
  Gamepad2,
  Ghost,
  Globe,
  Headphones,
  MessageCircle,
  MessagesSquare,
  Music2,
  Send,
  ShoppingBag,
  Smartphone,
  Tv,
} from "lucide-react";

type IconProps = { className?: string; style?: React.CSSProperties };
type AnyIcon = (p: IconProps) => React.ReactNode;

function BrandSvg({
  className,
  style,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden
    >
      {children}
    </svg>
  );
}

function InstagramIcon(p: IconProps) {
  return (
    <BrandSvg {...p}>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </BrandSvg>
  );
}

function YoutubeIcon(p: IconProps) {
  return (
    <BrandSvg {...p}>
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3z" />
    </BrandSvg>
  );
}

function XIcon(p: IconProps) {
  return (
    <BrandSvg {...p}>
      <path d="M4 4l7.2 9.3L4.4 20h2.5l5.4-5.4L16.8 20H20l-7.5-9.7L18.9 4h-2.5l-4.9 4.9L8.2 4H4z" />
    </BrandSvg>
  );
}

function TwitchIcon(p: IconProps) {
  return (
    <BrandSvg {...p}>
      <path d="M21 2H3v16h5v4l4-4h5l4-4V2z" />
      <path d="M11 11V7" />
      <path d="M16 11V7" />
    </BrandSvg>
  );
}

const MAP: Record<string, AnyIcon> = {
  instagram: InstagramIcon,
  youtube: YoutubeIcon,
  twitter: XIcon,
  twitch: TwitchIcon,
  facebook: Globe,
  ghost: Ghost,
  messages: MessagesSquare,
  tv: Tv,
  gamepad: Gamepad2,
  message: MessageCircle,
  send: Send,
  camera: Camera,
  shopping: ShoppingBag,
  headphones: Headphones,
  globe: Globe,
  music: Music2,
  smartphone: Smartphone,
};

export function AppIcon({ icon, className, style }: IconProps & { icon: string }) {
  const Icon = MAP[icon] ?? Smartphone;
  return <Icon className={className} style={style} />;
}

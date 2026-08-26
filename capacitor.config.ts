import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.aura.pomodoro",
  appName: "Aura Pomodoro",
  webDir: "public",
  server: {
    // Connects to your computer's local Wi-Fi server (or replace with https://your-deployed-domain.com)
    url: process.env.CAPACITOR_SERVER_URL || "http://192.168.1.35:3000",
    cleartext: true,
  },
};

export default config;

export interface MotorBrand {
  id: string;
  name: string;
  origin: string;
  lightLogo: string;
  darkLogo?: string;
  invertOnLight?: boolean;
  sizeClass: string;
  badge: string;
  summary: string;
  idealFor: string[];
  protocols: string[];
  torqueRange: string;
}

export const MOTOR_BRANDS: MotorBrand[] = [
  {
    id: "somfy",
    name: "Somfy",
    origin: "French Engineering · Global Standard",
    lightLogo: "/logos/motors/somfy.svg",
    sizeClass: "h-7 sm:h-8 w-auto",
    badge: "Flagship Architectural",
    summary:
      "Quiet luxury motorisation with smooth start/stop, long warranty, and smart home integration for heavy curtains and large blinds.",
    idealFor: ["Heavy Pinch-Pleat Curtains", "Double-Height Windows", "Skylight Shades"],
    protocols: ["RTS Radio", "Zigbee / TaHoma", "Alexa & Google Home"],
    torqueRange: "Up to 10 Nm · < 38 dB",
  },
  {
    id: "dooya",
    name: "Dooya",
    origin: "Smart Tubular & Track Leader",
    lightLogo: "/logos/motors/dooya-light.png",
    darkLogo: "/logos/motors/dooya.png",
    sizeClass: "h-6 sm:h-7 w-auto",
    badge: "Most Popular",
    summary:
      "Reliable rechargeable battery tubular motors and silent belt-driven curtain tracks with Tuya WiFi and multi-channel remotes.",
    idealFor: ["Roller & Zebra Blinds", "Curved Curtain Tracks", "Home Upgrades"],
    protocols: ["RF 433 MHz", "Tuya WiFi App", "Voice & Timers"],
    torqueRange: "1.1 to 6 Nm · USB-C / AC",
  },
  {
    id: "wistar",
    name: "Wistar",
    origin: "Precision Blind & Shade Drives",
    lightLogo: "/logos/motors/wistar.png",
    sizeClass: "h-5 sm:h-6 w-auto",
    badge: "Smart Living",
    summary:
      "Quiet DC and AC tubular motors for living-room windows, wire-free retrofits, and preset favourite stopping positions.",
    idealFor: ["Living Room Zebra Blinds", "Wooden Venetian Tilt", "Blackout Rollers"],
    protocols: ["Bi-Directional RF", "Smart App Control", "Touch-Motion Start"],
    torqueRange: "1.2 to 5 Nm · Slim Fit",
  },
  {
    id: "novo",
    name: "Novo",
    origin: "Commercial & Residential Automation",
    lightLogo: "/logos/motors/novo.png",
    invertOnLight: true,
    sizeClass: "h-5 sm:h-6 w-auto",
    badge: "High Torque",
    summary:
      "Heavy-duty quiet motors for wide office glass facades, conference rooms, motorised Roman folds, and industrial shading.",
    idealFor: ["Wide Office Windows", "Industrial Solar Shades", "Conference Rooms"],
    protocols: ["RF Remote", "Dry Contact / RS-485", "Building Automation"],
    torqueRange: "2 to 12 Nm · Commercial",
  },
];

/**
 * Every app icon on the site, drawn from Font Awesome Free (icons CC BY 4.0, https://fontawesome.com/license/free).
 * One table feeds the SVG sprite (AppSprite.astro), the canvas tiles on the 3D phone (brandTilesCanvas.ts)
 * and the app drawer pages (drawerScreen.ts). Only the icons imported here end up in the bundle.
 */
import {
  faAirbnb,
  faAmazon,
  faBluesky,
  faChrome,
  faDiscord,
  faDropbox,
  faFigma,
  faFirefoxBrowser,
  faGithub,
  faGoogle,
  faGoogleDrive,
  faGooglePlay,
  faInstagram,
  faLinkedinIn,
  faPaypal,
  faPinterestP,
  faRedditAlien,
  faSignalMessenger,
  faSlack,
  faSnapchat,
  faSoundcloud,
  faSpotify,
  faSteam,
  faTelegram,
  faThreads,
  faTiktok,
  faTwitch,
  faWhatsapp,
  faXTwitter,
  faYoutube,
} from '@fortawesome/free-brands-svg-icons';
import {
  faAddressBook,
  faBolt,
  faBookOpen,
  faCalculator,
  faCalendarDays,
  faCamera,
  faClock,
  faCloudSun,
  faComment,
  faEnvelope,
  faFilm,
  faFolder,
  faGamepad,
  faGear,
  faHeadphones,
  faImages,
  faLanguage,
  faListCheck,
  faLock,
  faMapLocationDot,
  faMicrophone,
  faMusic,
  faNoteSticky,
  faPhone,
  faPlay,
  faPodcast,
  faScrewdriverWrench,
  faTableCellsLarge,
  faUserGroup,
  faWallet,
} from '@fortawesome/free-solid-svg-icons';

/** Font Awesome's tuple: [width, height, ligatures, unicode, svgPath]. */
export type FaIcon = { icon: [number, number, unknown, unknown, string | string[]] };

export interface FaApp {
  label: string;
  icon: FaIcon;
  /** Tile gradient, top-left to bottom-right (2+ stops). */
  bg: string[];
  fg: string;
  /** Glyph size as a share of the tile (default 0.5). */
  size?: number;
  /** Optional coloured echo behind the glyph (TikTok's cyan/red split). */
  echo?: [string, string];
}

export const FA_APPS: Record<string, FaApp> = {
  // Social
  whatsapp: { label: 'WhatsApp', icon: faWhatsapp, bg: ['#3BE383', '#0F9D58'], fg: '#FFFFFF', size: 0.56 },
  instagram: { label: 'Instagram', icon: faInstagram, bg: ['#FEDA75', '#FA7E1E', '#D62976', '#962FBF', '#4F5BD5'], fg: '#FFFFFF', size: 0.54 },
  send: { label: 'Telegram', icon: faTelegram, bg: ['#45C3FF', '#0A85D1'], fg: '#FFFFFF', size: 0.58 },
  x: { label: 'X', icon: faXTwitter, bg: ['#26272B', '#000000'], fg: '#FFFFFF', size: 0.44 },
  reddit: { label: 'Reddit', icon: faRedditAlien, bg: ['#FF6A1A', '#FF4500'], fg: '#FFFFFF', size: 0.54 },
  snapchat: { label: 'Snapchat', icon: faSnapchat, bg: ['#FFFC5C', '#FFE600'], fg: '#111111', size: 0.54 },
  discord: { label: 'Discord', icon: faDiscord, bg: ['#7983FF', '#4752E0'], fg: '#FFFFFF', size: 0.56 },
  linkedin: { label: 'LinkedIn', icon: faLinkedinIn, bg: ['#2186E8', '#0A5CB0'], fg: '#FFFFFF', size: 0.48 },
  threads: { label: 'Threads', icon: faThreads, bg: ['#26272B', '#000000'], fg: '#FFFFFF', size: 0.48 },
  pinterest: { label: 'Pinterest', icon: faPinterestP, bg: ['#FF2D47', '#C8001E'], fg: '#FFFFFF', size: 0.5 },
  signal: { label: 'Signal', icon: faSignalMessenger, bg: ['#5B93FF', '#2C6BED'], fg: '#FFFFFF', size: 0.56 },
  bluesky: { label: 'Bluesky', icon: faBluesky, bg: ['#4AA6FF', '#0866FF'], fg: '#FFFFFF', size: 0.52 },
  slack: { label: 'Slack', icon: faSlack, bg: ['#5B2C5E', '#3B163D'], fg: '#FFFFFF', size: 0.5 },
  chat: { label: 'Messages', icon: faComment, bg: ['#5AC8FA', '#0A6CFF'], fg: '#FFFFFF', size: 0.5 },
  phone: { label: 'Phone', icon: faPhone, bg: ['#5BE37A', '#1FAF4B'], fg: '#FFFFFF', size: 0.46 },
  contacts: { label: 'Contacts', icon: faAddressBook, bg: ['#A3AAB8', '#5F6675'], fg: '#FFFFFF', size: 0.44 },

  // Media
  youtube: { label: 'YouTube', icon: faYoutube, bg: ['#FF3B3B', '#D90000'], fg: '#FFFFFF', size: 0.56 },
  spotify: { label: 'Spotify', icon: faSpotify, bg: ['#1C1C1E', '#050505'], fg: '#1ED760', size: 0.62 },
  tiktok: { label: 'TikTok', icon: faTiktok, bg: ['#1C1C1E', '#000000'], fg: '#FFFFFF', size: 0.46, echo: ['#25F4EE', '#FE2C55'] },
  soundcloud: { label: 'SoundCloud', icon: faSoundcloud, bg: ['#FF8A00', '#FF3300'], fg: '#FFFFFF', size: 0.62 },
  twitch: { label: 'Twitch', icon: faTwitch, bg: ['#A970FF', '#6B2FD6'], fg: '#FFFFFF', size: 0.5 },
  camera: { label: 'Camera', icon: faCamera, bg: ['#3D424E', '#16181D'], fg: '#E9EBEF', size: 0.48 },
  photos: { label: 'Gallery', icon: faImages, bg: ['#FFB25B', '#FF5E7E', '#8A5CFF'], fg: '#FFFFFF', size: 0.48 },
  music: { label: 'Music', icon: faMusic, bg: ['#FF6482', '#FA243C'], fg: '#FFFFFF', size: 0.46 },
  podcasts: { label: 'Podcasts', icon: faPodcast, bg: ['#D07CFF', '#8A2BE2'], fg: '#FFFFFF', size: 0.5 },
  video: { label: 'Videos', icon: faFilm, bg: ['#384152', '#111827'], fg: '#FFFFFF', size: 0.46 },
  headphones: { label: 'Audio', icon: faHeadphones, bg: ['#36D1C4', '#0F8C83'], fg: '#FFFFFF', size: 0.48 },
  books: { label: 'Books', icon: faBookOpen, bg: ['#FFB340', '#F07800'], fg: '#FFFFFF', size: 0.5 },
  games: { label: 'Games', icon: faGamepad, bg: ['#9B6BFF', '#5B21B6'], fg: '#FFFFFF', size: 0.54 },
  figma: { label: 'Figma', icon: faFigma, bg: ['#2C2C2C', '#121212'], fg: '#FFFFFF', size: 0.4 },
  steam: { label: 'Steam', icon: faSteam, bg: ['#2A475E', '#0E1621'], fg: '#FFFFFF', size: 0.56 },

  // Tools
  settings: { label: 'Settings', icon: faGear, bg: ['#646B7A', '#2E333D'], fg: '#FFFFFF', size: 0.5 },
  calculator: { label: 'Calculator', icon: faCalculator, bg: ['#FFAA2B', '#F07800'], fg: '#FFFFFF', size: 0.42 },
  clock: { label: 'Clock', icon: faClock, bg: ['#2A2B30', '#000000'], fg: '#FFFFFF', size: 0.5 },
  star: { label: 'Flip Clock', icon: faClock, bg: ['#262B3A', '#12151E'], fg: '#FFB089', size: 0.5 },
  calendar: { label: 'Calendar', icon: faCalendarDays, bg: ['#FFFFFF', '#E9EDF3'], fg: '#E53935', size: 0.44 },
  notes: { label: 'Notes', icon: faNoteSticky, bg: ['#FFE680', '#FFC400'], fg: '#7A5600', size: 0.46 },
  files: { label: 'Files', icon: faFolder, bg: ['#5AA8FF', '#1A73E8'], fg: '#FFFFFF', size: 0.48 },
  weather: { label: 'Weather', icon: faCloudSun, bg: ['#5CC8FF', '#1E6FE0'], fg: '#FFFFFF', size: 0.52 },
  maps: { label: 'Maps', icon: faMapLocationDot, bg: ['#4ADE80', '#16A34A'], fg: '#FFFFFF', size: 0.5 },
  'maps-pin': { label: 'Maps', icon: faMapLocationDot, bg: ['#4ADE80', '#16A34A'], fg: '#FFFFFF', size: 0.5 },
  gmail: { label: 'Mail', icon: faEnvelope, bg: ['#FFFFFF', '#ECEFF3'], fg: '#EA4335', size: 0.48 },
  chrome: { label: 'Chrome', icon: faChrome, bg: ['#FFFFFF', '#ECEFF3'], fg: '#1A73E8', size: 0.56 },
  firefox: { label: 'Firefox', icon: faFirefoxBrowser, bg: ['#FFB13B', '#E25920'], fg: '#FFFFFF', size: 0.56 },
  google: { label: 'Google', icon: faGoogle, bg: ['#FFFFFF', '#ECEFF3'], fg: '#4285F4', size: 0.5 },
  drive: { label: 'Drive', icon: faGoogleDrive, bg: ['#FFFFFF', '#ECEFF3'], fg: '#1FA463', size: 0.52 },
  playstore: { label: 'Play Store', icon: faGooglePlay, bg: ['#FFFFFF', '#ECEFF3'], fg: '#01875F', size: 0.48 },
  github: { label: 'GitHub', icon: faGithub, bg: ['#30363D', '#0D1117'], fg: '#FFFFFF', size: 0.56 },
  amazon: { label: 'Amazon', icon: faAmazon, bg: ['#2B3A4E', '#131A22'], fg: '#FF9900', size: 0.5 },
  paypal: { label: 'PayPal', icon: faPaypal, bg: ['#1A8BD8', '#003087'], fg: '#FFFFFF', size: 0.48 },
  banking: { label: 'Wallet', icon: faWallet, bg: ['#24324F', '#0B1120'], fg: '#F5C542', size: 0.46 },
  dropbox: { label: 'Dropbox', icon: faDropbox, bg: ['#2E7BFF', '#004BD6'], fg: '#FFFFFF', size: 0.52 },
  airbnb: { label: 'Airbnb', icon: faAirbnb, bg: ['#FF6B70', '#E0484D'], fg: '#FFFFFF', size: 0.52 },
  recorder: { label: 'Recorder', icon: faMicrophone, bg: ['#FF5A50', '#D70015'], fg: '#FFFFFF', size: 0.44 },
  translate: { label: 'Translate', icon: faLanguage, bg: ['#5A9BFF', '#1A56C4'], fg: '#FFFFFF', size: 0.52 },
  flashlight: { label: 'Flashlight', icon: faBolt, bg: ['#34302E', '#171514'], fg: '#FFD60A', size: 0.44 },
  reminders: { label: 'Reminders', icon: faListCheck, bg: ['#4C86FF', '#1D4ED8'], fg: '#FFFFFF', size: 0.46 },
  vault: { label: 'Vault', icon: faLock, bg: ['#14503F', '#07221B'], fg: '#34D399', size: 0.44 },
};

/** Grid order on the Shape scene's phone (and its CSS fallback). */
export const SHAPE_GRID_ORDER = [
  'youtube', 'spotify', 'chrome', 'maps', 'instagram', 'whatsapp', 'send', 'camera',
  'calendar', 'clock', 'photos', 'playstore', 'x', 'notes', 'reddit', 'settings',
  'discord', 'gmail', 'tiktok', 'weather', 'github', 'music', 'calculator', 'snapchat',
] as const;

/** The drawer's category rail and the page each category opens. */
export const DRAWER_PAGES: { id: string; label: string; icon: FaIcon; apps: string[] }[] = [
  {
    id: 'all',
    label: 'ALL',
    icon: faTableCellsLarge,
    apps: ['calculator', 'calendar', 'camera', 'chrome', 'clock', 'contacts', 'discord', 'drive', 'files', 'gmail',
      'github', 'instagram', 'maps', 'music', 'notes', 'phone', 'photos', 'playstore', 'reddit', 'settings'],
  },
  {
    id: 'social',
    label: 'SOCIAL',
    icon: faUserGroup,
    apps: ['whatsapp', 'instagram', 'send', 'x', 'reddit', 'snapchat', 'discord', 'linkedin', 'threads', 'pinterest',
      'signal', 'bluesky', 'slack', 'chat', 'phone', 'contacts'],
  },
  {
    id: 'media',
    label: 'MEDIA',
    icon: faPlay,
    apps: ['youtube', 'spotify', 'tiktok', 'soundcloud', 'twitch', 'camera', 'photos', 'music', 'podcasts', 'video',
      'headphones', 'books', 'games', 'steam', 'figma', 'recorder'],
  },
  {
    id: 'tools',
    label: 'TOOLS',
    icon: faScrewdriverWrench,
    apps: ['settings', 'calculator', 'clock', 'calendar', 'notes', 'files', 'weather', 'maps', 'translate', 'firefox',
      'google', 'amazon', 'paypal', 'banking', 'dropbox', 'airbnb', 'flashlight', 'reminders', 'vault', 'github'],
  },
];

export function faApp(id: string): FaApp {
  return FA_APPS[id] ?? FA_APPS.settings;
}

/** The glyph's path data and its viewBox size. */
export function faGlyph(icon: FaIcon): { w: number; h: number; d: string } {
  const [w, h, , , d] = icon.icon;
  return { w, h, d: Array.isArray(d) ? d.join(' ') : d };
}

/** Transform that centres a glyph in a box of size `box`, at `share` of its size. */
export function faFit(icon: FaIcon, box: number, share: number): { x: number; y: number; k: number } {
  const { w, h } = faGlyph(icon);
  const k = (box * share) / Math.max(w, h);
  return { x: (box - w * k) / 2, y: (box - h * k) / 2, k };
}

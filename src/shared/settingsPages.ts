/** Páginas das Configurações do Windows que o app pode abrir (nunca um endereço vindo da tela). */
export const SETTINGS_PAGES = {
  sound: 'ms-settings:sound',
  'volume-mixer': 'ms-settings:apps-volume',
  wifi: 'ms-settings:network-wifi',
  bluetooth: 'ms-settings:bluetooth',
  airplane: 'ms-settings:network-airplanemode',
  /** Permissão de apps para controlar rádios. */
  'radio-access': 'ms-settings:privacy-radios',
} as const;

export type SettingsPage = keyof typeof SETTINGS_PAGES;
export const settingsPageNames = Object.keys(SETTINGS_PAGES) as [SettingsPage, ...SettingsPage[]];

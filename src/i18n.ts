const english = {
  librarySorting: "Library sorting",
  customSort: "Custom sort options",
  customSortDescription: "Add size and disk sorts to the Steam library",
  settingsLoadFailure: "Settings could not be loaded.",
  settingsSaveFailure: "Settings could not be saved.",
  sortFailure: "Custom sorting was disabled because it could not work with the current Steam interface.",
  overlayFailure: "Cover information was disabled because it could not work with the current Steam interface. Reload the plugin to retry.",
  sortDownload: "Download size",
  sortRequired: "Required space",
  sortDisk: "Disk and installed size",
  sortDiskLabel: "Disk",
  sortInternalDisk: "Internal storage",
  sortUnknown: "Unknown size",
  sortUnknownDisk: "Unknown disk",
  sortInstalled: "Installed",
  sortUninstalled: "Not installed",
  sortUpToSize: "{size} GiB or less",
  coverInformation: "Cover information",
  installedTitles: "Installed titles",
  uninstalledTitles: "Not installed titles",
  styling: "Styling",
  placement: "Placement",
  accent: "Accent",
  colorSettings: "Colors",
  accentThickness: "Accent thickness",
  overlayStyle: "Overlay style",
  portraitPosition: "Portrait cover placement",
  landscapePosition: "Landscape cover placement",
  top: "Top",
  bottom: "Bottom",
  left: "Left",
  right: "Right",
  classic: "Standard",
  glass: "Blur",
  text: "Text only",
  solid: "Solid",
  advancedColors: "Advanced colors",
  confirm: "Confirm",
  cancel: "Cancel",
  hue: "Hue",
  saturation: "Saturation",
  lightness: "Lightness",
  alpha: "Opacity",
  backgroundColor: "Background color",
  textColor: "Text color",
  accentColor: "Accent color",
  accentMode: "Accent mode",
  installedAccentMode: "Installed titles accent",
  uninstalledAccentMode: "Not installed titles accent",
  dynamic: "Dynamic",
  hidden: "Hidden",
  installableColor: "Can be installed",
  unavailableColor: "Cannot be installed",
  unknownColor: "Unknown",
  diskColor: "Disk: {disk}",
  resetStyle: "Reset style colors",
  cacheSection: "Cache",
  clearCache: "Clear cached data",
  clearCacheConfirm: "Clear all cached game sizes? They will be measured again.",
  cacheClearFailure: "Cached data could not be cleared.",
  resetStyleConfirm: "Reset the colors for this style to their defaults?",
  overlayInstalled: "Installed",
  overlayPartial: "At least",
  overlayDrive: "Drive",
  overlayRequired: "Required",
  overlayDownload: "Download",
  installedSize: "Installed size",
  installedDescription: "Includes Steam compatibility data, shader cache, and Workshop content",
  libraryLocation: "Steam library location",
  requiredSpace: "Required space",
  requiredDescription: "Show Steam's estimate for uninstalled games",
  downloadEstimate: "Download estimate",
  depotDescription: "Based on cached public depot data",
  atLeast: "At least {size}",
  required: "Required {size}",
  download: "Download ~{size}",
} as const;

type TranslationKey = keyof typeof english;
type Translations = Record<TranslationKey, string>;

const brazilian: Translations = {
  librarySorting: "Ordenação da biblioteca",
  customSort: "Opções de ordenação personalizadas",
  customSortDescription: "Adiciona ordenação por tamanho e disco à biblioteca Steam",
  settingsLoadFailure: "Não foi possível carregar as configurações.",
  settingsSaveFailure: "Não foi possível salvar as configurações.",
  sortFailure: "A ordenação personalizada foi desativada porque não funcionou com a interface atual da Steam.",
  overlayFailure: "As informações nas capas foram desativadas porque não funcionaram com a interface atual da Steam. Reinicie o plugin para tentar novamente.",
  sortDownload: "Tamanho do download",
  sortRequired: "Espaço necessário",
  sortDisk: "Disco e tamanho instalado",
  sortDiskLabel: "Disco",
  sortInternalDisk: "Armazenamento interno",
  sortUnknown: "Tamanho desconhecido",
  sortUnknownDisk: "Disco desconhecido",
  sortInstalled: "Instalados",
  sortUninstalled: "Não instalados",
  sortUpToSize: "{size} GiB ou menos",
  coverInformation: "Informações nas capas",
  installedTitles: "Títulos instalados",
  uninstalledTitles: "Títulos não instalados",
  styling: "Estilo",
  placement: "Posicionamento",
  accent: "Destaque",
  colorSettings: "Cores",
  accentThickness: "Espessura do destaque",
  overlayStyle: "Estilo da sobreposição",
  portraitPosition: "Posição em capas verticais",
  landscapePosition: "Posição em capas horizontais",
  top: "Em cima",
  bottom: "Embaixo",
  left: "À esquerda",
  right: "À direita",
  classic: "Padrão",
  glass: "Desfoque",
  text: "Somente texto",
  solid: "Sólido",
  advancedColors: "Cores avançadas",
  confirm: "Confirmar",
  cancel: "Cancelar",
  hue: "Matiz",
  saturation: "Saturação",
  lightness: "Luminosidade",
  alpha: "Opacidade",
  backgroundColor: "Cor de fundo",
  textColor: "Cor do texto",
  accentColor: "Cor de destaque",
  accentMode: "Modo do destaque",
  installedAccentMode: "Destaque de títulos instalados",
  uninstalledAccentMode: "Destaque de títulos não instalados",
  dynamic: "Dinâmico",
  hidden: "Oculto",
  installableColor: "Pode ser instalado",
  unavailableColor: "Não pode ser instalado",
  unknownColor: "Desconhecido",
  diskColor: "Disco: {disk}",
  resetStyle: "Redefinir cores do estilo",
  cacheSection: "Cache",
  clearCache: "Limpar dados em cache",
  clearCacheConfirm: "Limpar os tamanhos de jogos em cache? Eles serão medidos novamente.",
  cacheClearFailure: "Não foi possível limpar os dados em cache.",
  resetStyleConfirm: "Redefinir as cores deste estilo para os valores padrão?",
  overlayInstalled: "Instalado",
  overlayPartial: "Pelo menos",
  overlayDrive: "Disco",
  overlayRequired: "Necessário",
  overlayDownload: "Download",
  installedSize: "Tamanho instalado",
  installedDescription: "Inclui dados de compatibilidade da Steam, cache de shaders e conteúdo da Oficina",
  libraryLocation: "Local da biblioteca Steam",
  requiredSpace: "Espaço necessário",
  requiredDescription: "Mostra a estimativa da Steam para jogos não instalados",
  downloadEstimate: "Estimativa de download",
  depotDescription: "Baseada nos dados públicos de depots em cache",
  atLeast: "Pelo menos {size}",
  required: "Necessário {size}",
  download: "Download ~{size}",
};

const portuguese: Translations = {
  librarySorting: "Ordenação da biblioteca",
  customSort: "Opções de ordenação personalizadas",
  customSortDescription: "Adiciona ordenação por tamanho e disco à biblioteca Steam",
  settingsLoadFailure: "Não foi possível carregar as definições.",
  settingsSaveFailure: "Não foi possível guardar as definições.",
  sortFailure: "A ordenação personalizada foi desativada porque não funcionou com a interface atual da Steam.",
  overlayFailure: "As informações nas capas foram desativadas porque não funcionaram com a interface atual da Steam. Reinicie o plugin para tentar novamente.",
  sortDownload: "Tamanho da transferência",
  sortRequired: "Espaço necessário",
  sortDisk: "Disco e tamanho instalado",
  sortDiskLabel: "Disco",
  sortInternalDisk: "Armazenamento interno",
  sortUnknown: "Tamanho desconhecido",
  sortUnknownDisk: "Disco desconhecido",
  sortInstalled: "Instalados",
  sortUninstalled: "Não instalados",
  sortUpToSize: "{size} GiB ou menos",
  coverInformation: "Informações nas capas",
  installedTitles: "Títulos instalados",
  uninstalledTitles: "Títulos não instalados",
  styling: "Estilo",
  placement: "Posicionamento",
  accent: "Destaque",
  colorSettings: "Cores",
  accentThickness: "Espessura do destaque",
  overlayStyle: "Estilo da sobreposição",
  portraitPosition: "Posição em capas verticais",
  landscapePosition: "Posição em capas horizontais",
  top: "Em cima",
  bottom: "Em baixo",
  left: "À esquerda",
  right: "À direita",
  classic: "Padrão",
  glass: "Desfoque",
  text: "Apenas texto",
  solid: "Sólido",
  advancedColors: "Cores avançadas",
  confirm: "Confirmar",
  cancel: "Cancelar",
  hue: "Matiz",
  saturation: "Saturação",
  lightness: "Luminosidade",
  alpha: "Opacidade",
  backgroundColor: "Cor de fundo",
  textColor: "Cor do texto",
  accentColor: "Cor de destaque",
  accentMode: "Modo do destaque",
  installedAccentMode: "Destaque de títulos instalados",
  uninstalledAccentMode: "Destaque de títulos não instalados",
  dynamic: "Dinâmico",
  hidden: "Oculto",
  installableColor: "Pode ser instalado",
  unavailableColor: "Não pode ser instalado",
  unknownColor: "Desconhecido",
  diskColor: "Disco: {disk}",
  resetStyle: "Repor cores do estilo",
  cacheSection: "Cache",
  clearCache: "Limpar dados em cache",
  clearCacheConfirm: "Limpar os tamanhos de jogos em cache? Serão medidos novamente.",
  cacheClearFailure: "Não foi possível limpar os dados em cache.",
  resetStyleConfirm: "Repor as cores predefinidas deste estilo?",
  overlayInstalled: "Instalado",
  overlayPartial: "Pelo menos",
  overlayDrive: "Disco",
  overlayRequired: "Necessário",
  overlayDownload: "Transferência",
  installedSize: "Tamanho instalado",
  installedDescription: "Inclui dados de compatibilidade da Steam, cache de shaders e conteúdo da Oficina",
  libraryLocation: "Local da biblioteca Steam",
  requiredSpace: "Espaço necessário",
  requiredDescription: "Mostra a estimativa da Steam para jogos não instalados",
  downloadEstimate: "Estimativa de transferência",
  depotDescription: "Baseada nos dados públicos de depots em cache",
  atLeast: "Pelo menos {size}",
  required: "Necessário {size}",
  download: "Transferência ~{size}",
};

type Locale = "en" | "pt-BR" | "pt-PT";
const translations: Record<Locale, Translations> = { en: english, "pt-BR": brazilian, "pt-PT": portuguese };

export function resolveLocale(language: string): Locale {
  const value = language.trim().toLowerCase().replace(/_/g, "-");
  if (value === "brazilian" || value === "pt-br") return "pt-BR";
  if (value === "portuguese" || value === "pt" || value.startsWith("pt-")) return "pt-PT";
  return "en";
}

let currentLocale: Locale = "en";
const listeners = new Set<() => void>();

export function getLocale(): Locale { return currentLocale; }

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function t(key: TranslationKey, values: Record<string, string> = {}): string {
  return translations[currentLocale][key].replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? `{${name}}`);
}

function setLocale(language: string): void {
  const next = resolveLocale(language);
  if (next === currentLocale) return;
  currentLocale = next;
  listeners.forEach((listener) => listener());
}

export function startLocale(): () => void {
  let active = true;
  setLocale(navigator.language || "en");
  const refresh = async () => {
    try {
      const language = await (window as any).SteamClient?.Settings?.GetCurrentLanguage?.();
      if (active && typeof language === "string" && language) setLocale(language);
    } catch (error) {
      console.error("Size Viewer could not read Steam language", error);
    }
  };
  void refresh();
  const timer = window.setInterval(() => void refresh(), 30000);
  return () => { active = false; window.clearInterval(timer); };
}

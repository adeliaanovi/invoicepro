
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const ThemeContext = createContext(null);

const STORAGE_KEY = "invoice-app-theme-settings";

export const ACCENT_PRESETS = [
  { name: "Navy", value: "#17335E" },
  { name: "Blue", value: "#2563EB" },
  { name: "Green", value: "#16845B" },
  { name: "Purple", value: "#7C3AED" },
  { name: "Rose", value: "#E11D48" },
  { name: "Orange", value: "#EA580C" },
  { name: "Teal", value: "#0F766E" },
];

const DEFAULT_SETTINGS = {
  mode: "light",
  accent: "#17335E",
  layout: "original",
};

function isValidHex(value) {
  return (
    typeof value === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(value)
  );
}

function normalizeHex(value) {
  return isValidHex(value)
    ? value.toUpperCase()
    : DEFAULT_SETTINGS.accent;
}

function hexToRgb(hex) {
  const value = normalizeHex(hex);

  return {
    r: parseInt(value.slice(1, 3), 16),
    g: parseInt(value.slice(3, 5), 16),
    b: parseInt(value.slice(5, 7), 16),
  };
}

function mixColors(colorA, colorB, amount) {
  const a = hexToRgb(colorA);
  const b = hexToRgb(colorB);

  const channel = (x, y) =>
    Math.round(x + (y - x) * amount)
      .toString(16)
      .padStart(2, "0");

  return (
    "#" +
    channel(a.r, b.r) +
    channel(a.g, b.g) +
    channel(a.b, b.b)
  ).toUpperCase();
}

function getLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);

  const normalize = (value) => {
    const channel = value / 255;

    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  };

  return (
    0.2126 * normalize(r) +
    0.7152 * normalize(g) +
    0.0722 * normalize(b)
  );
}

function getAccentContrast(hex) {
  return getLuminance(hex) > 0.42
    ? "#172033"
    : "#FFFFFF";
}

function readSavedSettings() {
  if (typeof window === "undefined") {
    return { ...DEFAULT_SETTINGS };
  }

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      return { ...DEFAULT_SETTINGS };
    }

    const parsed = JSON.parse(saved);

    return {
      mode: parsed.mode === "dark" ? "dark" : "light",
      accent: normalizeHex(parsed.accent),
      layout: "original",
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function ThemeProvider({ children }) {
  const [settings, setSettings] = useState(readSavedSettings);

  // Mengubah mode tampilan.
  const setMode = useCallback((mode) => {
    setSettings((current) => ({
      ...current,
      mode: mode === "dark" ? "dark" : "light",
    }));
  }, []);

  const setTheme = setMode;

  // Beralih antara Light dan Dark Mode.
  const toggleMode = useCallback(() => {
    setSettings((current) => ({
      ...current,
      mode: current.mode === "dark" ? "light" : "dark",
    }));
  }, []);

  // Mengubah warna aksen.
  const setAccent = useCallback((color) => {
    if (!isValidHex(color)) {
      return;
    }

    setSettings((current) => ({
      ...current,
      accent: color.toUpperCase(),
    }));
  }, []);

  // RESET KE DEFAULT TANPA MENGUBAH LIGHT/DARK MODE.
  const resetTheme = useCallback(() => {
    setSettings((current) => ({
      ...current,
      accent: DEFAULT_SETTINGS.accent,
      layout: DEFAULT_SETTINGS.layout,
    }));
  }, []);

  // Terapkan tema dan simpan pengaturan.
  useEffect(() => {
    const root = document.documentElement;

    const mode = settings.mode === "dark" ? "dark" : "light";
    const accent = normalizeHex(settings.accent);
    const isDark = mode === "dark";

    const surfaceColor = isDark ? "#172337" : "#FFFFFF";

    const matchedPreset = ACCENT_PRESETS.find(
      (preset) =>
        preset.value.toUpperCase() === accent.toUpperCase()
    );

    root.dataset.theme = mode;
    root.dataset.accent = matchedPreset
      ? matchedPreset.name.toLowerCase()
      : "custom";

    root.dataset.layout = "original";
    root.style.colorScheme = mode;

    // Warna turunan aksen.
    const accentHover = mixColors(accent, "#000000", 0.16);

    const accentSoft = mixColors(
      accent,
      surfaceColor,
      isDark ? 0.72 : 0.88
    );

    const accentText = isDark
      ? mixColors(accent, "#FFFFFF", 0.68)
      : getAccentContrast(accent);

    const accentContrast = getAccentContrast(accent);

    const variables = {
      "--app-accent": accent,
      "--app-accent-hover": accentHover,
      "--app-accent-soft": accentSoft,
      "--app-accent-text": accentText,
      "--app-accent-contrast": accentContrast,

      "--primary-color": accent,
      "--primary-hover": accentHover,
      "--accent-color": accent,
      "--theme-accent": accent,
    };

    Object.entries(variables).forEach(([name, value]) => {
      root.style.setProperty(name, value);
    });

    // Simpan pengaturan terbaru ke localStorage.
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mode,
          accent,
          layout: "original",
        })
      );
    } catch (error) {
      console.warn(
        "Pengaturan tema tidak dapat disimpan:",
        error
      );
    }
  }, [settings]);

  const value = useMemo(
    () => ({
      mode: settings.mode,
      theme: settings.mode,
      accent: settings.accent,
      layout: "original",
      isDark: settings.mode === "dark",
      setMode,
      setTheme,
      toggleMode,
      setAccent,
      resetTheme,
    }),
    [
      settings,
      setMode,
      setTheme,
      toggleMode,
      setAccent,
      resetTheme,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error(
      "useTheme harus digunakan di dalam ThemeProvider."
    );
  }

  return context;
}

export default ThemeContext;

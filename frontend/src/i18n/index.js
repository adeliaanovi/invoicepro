
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const STORAGE_KEY = "invoicepro-language";

const savedLanguage = localStorage.getItem(STORAGE_KEY);

const defaultLanguage =
  savedLanguage === "en" || savedLanguage === "id"
    ? savedLanguage
    : "en";

const resources = {
  id: {
    translation: {
      language: "Bahasa",
      appearance: "Tampilan",
      dashboard: "Dasbor",
      customers: "Pelanggan",
      products: "Produk",
      invoices: "Invoice",
      paymentHistory: "Riwayat Pembayaran",
      paymentsReceived: "Pembayaran Diterima",
      settings: "Pengaturan",
      save: "Simpan",
      cancel: "Batal",
      delete: "Hapus",

      // APPEARANCE
      appearanceEyebrow: "PERSONALISASI",
      appearanceTitle: "Tampilan",
      appearanceDescription:
        "Sesuaikan warna aplikasi agar sesuai dengan gaya kerjamu.",
      appearanceDisplayMode: "Mode tampilan",
      appearanceDisplayModeDescription:
        "Pilih tampilan terang atau gelap.",
      appearanceLightMode: "Mode Terang",
      appearanceDarkMode: "Mode Gelap",
      appearanceThemeColor: "Warna tema",
      appearanceThemeColorDescription:
        "Pilih warna utama untuk menu aktif, tombol, dan aksen aplikasi.",
      appearanceSelected: "Dipilih",
      appearanceCustomColor: "Warna custom",
      appearanceCustomColorDescription:
        "Gunakan warna pilihanmu sendiri.",
      appearancePickCustomColor: "Pilih warna custom",
      appearanceHexCode: "Kode HEX",
      appearanceApply: "Terapkan",
      appearanceInvalidHex:
        "Kode warna tidak valid. Contoh: #17335E",
      appearanceLanguageTitle: "Bahasa",
      appearanceLanguageDescription:
        "Pilih bahasa yang digunakan di InvoicePro.",
      appearanceAutoSave:
        "Pengaturan warna tersimpan otomatis setelah diterapkan.",
      appearanceReset: "Reset ke default",
      appearancePresetNavy: "Navy",
      appearancePresetBlue: "Biru",
      appearancePresetGreen: "Hijau",
      appearancePresetPurple: "Ungu",
      appearancePresetRose: "Rose",
      appearancePresetOrange: "Oranye",
      appearancePresetTeal: "Teal",

      // SIDEBAR
      mainMenu: "MENU UTAMA",
      management: "MANAJEMEN",
      templates: "Template",
company: "Perusahaan",
taxes: "Manajemen Pajak",
subscription: "Langganan",
      logout: "Keluar",
      lightMode: "Mode Terang",
      darkMode: "Mode Gelap",
      switchMode: "Beralih ke Mode {{mode}}",

      // CUSTOMERS - SAVE CONFIRMATION
      customerSaveChangesTitle: "Simpan Perubahan?",
      customerSaveTitle: "Simpan Customer?",
      customerSaveChangesMessage:
        "Apakah Anda yakin ingin menyimpan perubahan customer {{name}}?",
      customerAddMessage:
        "Apakah Anda yakin ingin menambahkan customer {{name}}?",
      thisCustomer: "ini",
      yes: "Ya",
      saving: "Menyimpan...",

      // CUSTOMERS - DELETE CONFIRMATION
      customerDeleteTitle: "Hapus Customer?",
      customerDeleteQuestion:
        "Apakah Anda yakin ingin menghapus",
      customerDeleteWarning:
        "Data customer yang dihapus tidak dapat dikembalikan.",
      deleting: "Menghapus...",
    },
  },

  en: {
    translation: {
      language: "Language",
      appearance: "Appearance",
      dashboard: "Dashboard",
      customers: "Customers",
      products: "Products",
      invoices: "Invoices",
      paymentHistory: "Payment History",
      paymentsReceived: "Payments Received",
      settings: "Settings",
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",

      // APPEARANCE
      appearanceEyebrow: "PERSONALIZATION",
      appearanceTitle: "Appearance",
      appearanceDescription:
        "Customize application colors to match your workflow.",
      appearanceDisplayMode: "Display mode",
      appearanceDisplayModeDescription:
        "Choose between light or dark appearance.",
      appearanceLightMode: "Light Mode",
      appearanceDarkMode: "Dark Mode",
      appearanceThemeColor: "Theme color",
      appearanceThemeColorDescription:
        "Choose the primary color for active menus, buttons, and accents.",
      appearanceSelected: "Selected",
      appearanceCustomColor: "Custom color",
      appearanceCustomColorDescription:
        "Use your own custom color.",
      appearancePickCustomColor: "Choose a custom color",
      appearanceHexCode: "HEX Code",
      appearanceApply: "Apply",
      appearanceInvalidHex:
        "Invalid color code. Example: #17335E",
      appearanceLanguageTitle: "Language",
      appearanceLanguageDescription:
        "Choose the language used in InvoicePro.",
      appearanceAutoSave:
        "Color settings are saved automatically once applied.",
      appearanceReset: "Reset to default",
      appearancePresetNavy: "Navy",
      appearancePresetBlue: "Blue",
      appearancePresetGreen: "Green",
      appearancePresetPurple: "Purple",
      appearancePresetRose: "Rose",
      appearancePresetOrange: "Orange",
      appearancePresetTeal: "Teal",

      // SIDEBAR
      mainMenu: "MAIN MENU",
      management: "MANAGEMENT",
      templates: "Templates",
company: "Company",
taxes: "Tax Management",
subscription: "Subscription",
      logout: "Logout",
      lightMode: "Light Mode",
      darkMode: "Dark Mode",
      switchMode: "Switch to {{mode}} Mode",

      // CUSTOMERS - SAVE CONFIRMATION
      customerSaveChangesTitle: "Save Changes?",
      customerSaveTitle: "Save Customer?",
      customerSaveChangesMessage:
        "Are you sure you want to save changes to customer {{name}}?",
      customerAddMessage:
        "Are you sure you want to add customer {{name}}?",
      thisCustomer: "this customer",
      yes: "Yes",
      saving: "Saving...",

      // CUSTOMERS - DELETE CONFIRMATION
      customerDeleteTitle: "Delete Customer?",
      customerDeleteQuestion:
        "Are you sure you want to delete",
      customerDeleteWarning:
        "Deleted customer data cannot be recovered.",
      deleting: "Deleting...",
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: defaultLanguage,
  fallbackLng: "en",
  supportedLngs: ["id", "en"],
  interpolation: {
    escapeValue: false,
  },
});

i18n.on("languageChanged", (language) => {
  localStorage.setItem(STORAGE_KEY, language);
  document.documentElement.lang = language;
});

document.documentElement.lang = i18n.language;

export default i18n;

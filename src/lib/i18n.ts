export type SupportedLanguage = "en" | "ta" | "kn" | "te";

export const LANGUAGE_OPTIONS: Array<{ code: SupportedLanguage; label: string; nativeLabel: string }> = [
  { code: "en", label: "English (Primary)", nativeLabel: "English" },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "kn", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
  { code: "te", label: "Telugu", nativeLabel: "తెలుగు" },
];

const COPY: Record<
  SupportedLanguage,
  {
    greeting: string;
    workspaceSubtitle: string;
    bookCare: string;
    browseServices: string;
    exploreTitle: string;
  }
> = {
  en: {
    greeting: "Namaste",
    workspaceSubtitle: "Your family's care, organised in one place.",
    bookCare: "Book Care",
    browseServices: "Browse Services",
    exploreTitle: "Explore Care, Health, Travel & Assisted Technology",
  },
  ta: {
    greeting: "வணக்கம்",
    workspaceSubtitle: "உங்கள் குடும்பத்தின் பராமரிப்பு சேவைகள் அனைத்தும் ஒரே இடத்தில்.",
    bookCare: "சேவை முன்பதிவு",
    browseServices: "சேவைகளைப் பார்க்க",
    exploreTitle: "முதியோர், மருத்துவம், பயணம் மற்றும் உதவித் தொழில்நுட்ப சேவைகள்",
  },
  kn: {
    greeting: "ನಮಸ್ಕಾರ",
    workspaceSubtitle: "ನಿಮ್ಮ ಕುಟುಂಬದ ಆರೈಕೆ ಸೇವೆಗಳು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ.",
    bookCare: "ಸೇವೆ ಕಾಯ್ದಿರಿಸಿ",
    browseServices: "ಸೇವೆಗಳನ್ನು ನೋಡಿ",
    exploreTitle: "ಹಿರಿಯರ ಆರೈಕೆ, ಆರೋಗ್ಯ, ಪ್ರಯಾಣ ಮತ್ತು ಸಹಾಯಕ ತಂತ್ರಜ್ಞಾನ",
  },
  te: {
    greeting: "నమస్కారం",
    workspaceSubtitle: "మీ కుటుంబ సంరక్షణ సేవలు అన్నీ ఒకే చోట.",
    bookCare: "సేవ బుక్ చేయండి",
    browseServices: "సేవలను చూడండి",
    exploreTitle: "వృద్ధుల సంరక్షణ, ఆరోగ్యం, ప్రయాణం మరియు సహాయక సాంకేతికత",
  },
};

export function getUiCopy(lang: string | undefined | null) {
  const code = (lang || "en").toLowerCase().slice(0, 2) as SupportedLanguage;
  return COPY[code] || COPY.en;
}

import { field, type Infer } from "@glasshome/widget-sdk";

const TIME_FORMATS = ["auto", "24", "12"] as const;
const DATE_FORMATS = ["auto", "MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"] as const;

export type ClockSize = "small" | "medium" | "large";
export type ClockPreset = "modern" | "classic" | "minimal" | "bold";

export const settings = {
  clockStyle: field.choice(["digital", "analog", "square"], {
    title: "Clock Style",
    default: "digital",
    labels: { digital: "Digital", analog: "Analog", square: "Square (edge ticks)" },
  }),
  clockSize: field.choice(["small", "medium", "large"], {
    title: "Clock Size",
    default: "small",
    when: { key: "clockStyle", eq: "analog" },
    labels: { small: "Small", medium: "Medium", large: "Large" },
  }),
  showSeconds: field.toggle({ title: "Show Seconds", default: false }),
  timeFormat: field.choice([...TIME_FORMATS], {
    title: "Time Format",
    default: "auto",
    labels: { auto: "Automatic", "24": "24-hour", "12": "12-hour" },
  }),
  timeZone: field.text({
    title: "Timezone",
    description: "e.g. America/New_York (leave empty for local)",
  }),
  preset: field.choice(["modern", "classic", "minimal", "bold"], {
    title: "Theme Preset",
    default: "modern",
    labels: { modern: "Modern", classic: "Classic", minimal: "Minimal", bold: "Bold" },
  }),
  showDate: field.toggle({ title: "Show Date", default: false }),
  dateFormat: field.choice([...DATE_FORMATS], {
    title: "Date Format",
    default: "auto",
    when: { key: "showDate", eq: true },
    labels: {
      auto: "Automatic",
      "MM/DD/YYYY": "MM/DD/YYYY",
      "DD/MM/YYYY": "DD/MM/YYYY",
      "YYYY-MM-DD": "YYYY-MM-DD",
    },
  }),
  fontSize: field.choice(["small", "medium", "large"], {
    title: "Font Size",
    default: "medium",
    when: { key: "clockStyle", eq: "digital" },
    labels: { small: "Small", medium: "Medium", large: "Large" },
  }),
  layout: field.choice(["auto", "horizontal", "stacked"], {
    title: "Layout",
    default: "auto",
    labels: { auto: "Auto (based on widget shape)", horizontal: "Horizontal", stacked: "Stacked" },
    when: { key: "clockStyle", eq: "digital" },
  }),
  analogOptions: field.group(
    {
      border: field.toggle({ title: "Show Border", default: false }),
      ticks: field.choice(["none", "quarter", "hour", "minute"], {
        title: "Tick Marks",
        default: "hour",
        labels: { none: "None", quarter: "Quarter hours", hour: "Hours", minute: "Minutes" },
      }),
    },
    { title: "Analog Options", when: { key: "clockStyle", oneOf: ["analog", "square"] } },
  ),
};

export type ClockConfig = Infer<typeof settings>;
export type AnalogOptions = ClockConfig["analogOptions"];

export interface AnalogPresetTheme {
  faceColor: string;
  handColor: string;
  accentColor: string;
  tickColor: string;
}

interface DigitalPresetTheme {
  fontFamily: string;
  fontWeight: string;
  letterSpacing: string;
  textColor: string;
  glowColor?: string;
  secondsColor?: string;
  dayColor?: string;
}

export interface ClockPresetTheme {
  digital: DigitalPresetTheme;
  analog: AnalogPresetTheme;
}

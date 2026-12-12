import { field, type Infer } from "@glasshome/widget-sdk";

const TIME_FORMATS = ["auto", "24", "12"] as const;
const DATE_FORMATS = ["auto", "MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"] as const;

export type ClockSize = "small" | "medium" | "large";
export type ClockPreset = "modern" | "classic" | "minimal" | "bold";

export const settings = {
  clockStyle: field.choice(["digital", "analog", "square"], {
    title: "Style",
    default: "digital",
    labels: { digital: "Digital", analog: "Analog", square: "Square (edge ticks)" },
  }),
  clockSize: field.choice(["small", "medium", "large"], {
    title: "Size",
    default: "small",
    when: { key: "clockStyle", eq: "analog" },
    labels: { small: "Small", medium: "Medium", large: "Large" },
  }),
  showSeconds: field.toggle({ title: "Show seconds", default: false }),
  timeFormat: field.choice([...TIME_FORMATS], {
    title: "Hours",
    default: "auto",
    labels: { auto: "Automatic", "24": "24-hour (14:30)", "12": "12-hour (2:30 PM)" },
  }),
  timeZone: field.text({
    title: "Time zone",
    description: "For another place's time, like Europe/Berlin.",
    placeholder: "This screen's",
    advanced: true,
  }),
  preset: field.choice(["modern", "classic", "minimal", "bold"], {
    title: "Look",
    default: "modern",
    advanced: true,
    labels: { modern: "Modern", classic: "Classic", minimal: "Minimal", bold: "Bold" },
  }),
  showDate: field.toggle({ title: "Show date", default: false }),
  dateFormat: field.choice([...DATE_FORMATS], {
    title: "Date",
    default: "auto",
    when: { key: "showDate", eq: true },
    labels: {
      auto: "Automatic",
      "MM/DD/YYYY": "MM/DD/YYYY",
      "DD/MM/YYYY": "DD/MM/YYYY",
      "YYYY-MM-DD": "YYYY-MM-DD",
    },
    advanced: true,
  }),
  fontSize: field.choice(["small", "medium", "large"], {
    title: "Text size",
    default: "medium",
    when: { key: "clockStyle", eq: "digital" },
    advanced: true,
    labels: { small: "Small", medium: "Medium", large: "Large" },
  }),
  layout: field.choice(["auto", "horizontal", "stacked"], {
    title: "Layout",
    default: "auto",
    labels: { auto: "Fit the widget", horizontal: "Side by side", stacked: "Stacked" },
    when: { key: "clockStyle", eq: "digital" },
    advanced: true,
  }),
  analogOptions: field.group(
    {
      border: field.toggle({ title: "Show border", default: false }),
      ticks: field.choice(["none", "quarter", "hour", "minute"], {
        title: "Marks",
        default: "hour",
        labels: {
          none: "None",
          quarter: "12, 3, 6 and 9",
          hour: "Every hour",
          minute: "Every minute",
        },
      }),
    },
    {
      title: "Analog clock",
      when: { key: "clockStyle", oneOf: ["analog", "square"] },
      advanced: true,
    },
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

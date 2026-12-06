export const clockMigrations = {
  2: (config: Record<string, unknown>): Record<string, unknown> => ({
    ...config,
    ...(config.dateFormat === "MM/DD/YYYY" && { dateFormat: "auto" }),
    ...(config.timeFormat === "24" && { timeFormat: "auto" }),
  }),
};

/** The name moved to dash; a stored title leaves with the config version that dropped the field. */
export const dropTitle = (config: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(config).filter(([key]) => key !== "title"));

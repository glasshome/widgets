export function greetingKey(
  hour: number,
): "greeting.night" | "greeting.morning" | "greeting.afternoon" | "greeting.evening" {
  if (hour < 5) return "greeting.night";
  if (hour < 12) return "greeting.morning";
  if (hour < 18) return "greeting.afternoon";
  return "greeting.evening";
}

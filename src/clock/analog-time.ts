import { useHome } from "@glasshome/widget-sdk";
import { createMemo } from "solid-js";

/** Hours (0-11), minutes and seconds of an instant in its zone, else the home's. */
export function useAnalogTime(at: () => { date: Date; timeZone?: string }) {
  const home = useHome();
  return createMemo(() => {
    const { hour, minute, second } = home().time(at().date, at().timeZone);
    return { hours: hour % 12, minutes: minute, seconds: second };
  });
}

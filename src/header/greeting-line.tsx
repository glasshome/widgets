import { useHome, useTranslation } from "@glasshome/widget-sdk";
import { createSignal, onSettled } from "solid-js";
import { greetingKey } from "./greeting";

export function GreetingLine(props: { name?: string | null }) {
  const { t } = useTranslation();
  const home = useHome();
  const [now, setNow] = createSignal(new Date());
  onSettled(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  });
  const hello = () => t(greetingKey(home().time(now()).hour));
  return (
    <span class="header-greeting">
      {props.name ? t("header.greeting.named", { greeting: hello(), name: props.name }) : hello()}
    </span>
  );
}

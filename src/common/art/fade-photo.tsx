import { createMemo, Show } from "solid-js";

/** A photo layered over the base one that fades with data-visible. It loads the first time `load`
 *  (else `visible`) holds, never at mount, then stays so it can fade out. */
export function FadePhoto(props: {
  src: string | null | undefined;
  visible: boolean;
  load?: boolean;
  class: string;
}) {
  const came = createMemo((was?: boolean) => was === true || (props.load ?? props.visible));
  return (
    <Show when={came() && props.src}>
      {(src) => (
        <img
          src={src()}
          alt=""
          class={props.class}
          data-visible={props.visible ? "true" : undefined}
        />
      )}
    </Show>
  );
}

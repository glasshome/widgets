import { Icon, useTranslation, useWidget } from "@glasshome/widget-sdk";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Match, Show, Switch } from "solid-js";
import { BatteryPicture } from "../_energy-shared/battery";
import { PART_COLOURS } from "../_energy-shared/colors";
import { Bands, Picture, Words } from "../_energy-shared/draw";
import { PYLON } from "../_energy-shared/pylon";
import { PANELS } from "../_energy-shared/sources";
import { type HomeNow, shares, type Source } from "./home";
import { type At, type FlowPlan, layoutFlow, type Spot } from "./layout";
import { devicePicture, HOUSE } from "./pictures";
import { deviceWords, homeWords, lineWords, moreWords, type Said, sourceWords } from "./words";
import "./look.css";

const px = (value: number) => `${value}px`;

/** A house this narrow has no room for a dark upper half. */
const BARE_HOUSE = 66;

/** What reaches the house, by source, in the colours of the sources. */
function feeding(home: HomeNow, scheme: "dark" | "light") {
  const given = shares(home.sources).filter((share) => share.to === "home");
  return given.map(({ from, watts }) => {
    const part = home.sources.find((source) => source.id === from)?.part ?? "other";
    return { id: from, watts, colour: PART_COLOURS[part][scheme] };
  });
}

/** Side by side in their shares, each easing into the next. */
function blend(parts: ReturnType<typeof feeding>): string | undefined {
  const all = parts.reduce((sum, part) => sum + part.watts, 0);
  if (all <= 0) return undefined;
  let at = 0;
  const stops = parts.flatMap(({ watts, colour }) => {
    const middle = at + watts / 2;
    at += watts;
    return [middle - watts * 0.22, middle + watts * 0.22].map(
      (stop) => `${colour} ${Math.round((stop / all) * 100)}%`,
    );
  });
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

function Key(props: { icon: string; at: At; idle?: boolean }): JSX.Element {
  return (
    <div
      class="flow-key"
      data-idle={props.idle ? "true" : undefined}
      style={{
        left: px(props.at.x),
        top: px(props.at.y),
        width: px(props.at.w),
        height: px(props.at.h),
      }}
    >
      <Icon icon={props.icon} width={props.at.w * 0.66} height={props.at.w * 0.66} />
    </div>
  );
}

function Device(props: { icon: string; at: At; idle?: boolean }): JSX.Element {
  return (
    <Show
      when={devicePicture(props.icon)}
      fallback={<Key icon={props.icon} at={props.at} idle={props.idle} />}
    >
      {(picture) => (
        <Picture of={picture()} x={props.at.x} y={props.at.y} w={props.at.w} idle={props.idle} />
      )}
    </Show>
  );
}

function SourcePicture(props: { source: Source; at: At }): JSX.Element {
  const idle = () => !props.source.on;
  return (
    <Switch fallback={<Device icon={props.source.icon} at={props.at} idle={idle()} />}>
      <Match when={props.source.part === "sun"}>
        <Picture of={PANELS} x={props.at.x} y={props.at.y} w={props.at.w} idle={idle()} />
      </Match>
      <Match when={props.source.part === "grid"}>
        <div class="en-pylon">
          <Picture of={PYLON} x={props.at.x} y={props.at.y} w={props.at.w} idle={idle()} />
        </div>
      </Match>
      <Match when={props.source.part === "cell"}>
        <BatteryPicture
          x={props.at.x}
          y={props.at.y}
          w={props.at.w}
          level={props.source.level}
          idle={idle()}
        />
      </Match>
    </Switch>
  );
}

function Label(props: {
  said: Said;
  spot: Spot;
  size: FlowPlan["textSize"];
  idle: boolean;
}): JSX.Element {
  return (
    <Words
      value={props.said.value}
      unit={props.said.unit}
      lines={props.said.lines}
      x={props.spot.words.x}
      y={props.spot.words.y}
      side={props.spot.words.side}
      room={props.spot.words.room}
      size={props.size === "s" ? "s" : undefined}
      idle={props.idle}
    />
  );
}

function House(props: { plan: FlowPlan }): JSX.Element {
  const widget = useWidget();
  const at = () => props.plan.house;
  const light = () => blend(feeding(props.plan.home, widget.colorScheme()));
  return (
    <Picture of={HOUSE} x={at().x} y={at().y} w={at().w}>
      <Show when={light()}>
        {(background) => (
          <i
            class="flow-lit"
            data-bare={at().w < BARE_HOUSE ? "true" : undefined}
            style={{ background: background() }}
          />
        )}
      </Show>
    </Picture>
  );
}

function Sources(props: { plan: FlowPlan }): JSX.Element {
  const tools = useTranslation();
  const home = () => props.plan.home;
  const sourceOf = (spot: Spot) => home().sources.find((source) => source.id === spot.id);
  return (
    <For each={props.plan.sources} keyed={(spot) => spot.id}>
      {(spot) => (
        <Show when={sourceOf(spot())}>
          {(source) => (
            <>
              <Show when={spot().at.w > 0}>
                <SourcePicture source={source()} at={spot().at} />
              </Show>
              <Label
                said={sourceWords(tools, source(), {
                  tier: props.plan.tier,
                  clean: home().clean,
                  room: spot().words.room / props.plan.scale,
                })}
                spot={spot()}
                size={props.plan.textSize}
                idle={!source().on}
              />
            </>
          )}
        </Show>
      )}
    </For>
  );
}

function Scene(props: { plan: FlowPlan; box: { w: number; h: number } }): JSX.Element {
  const tools = useTranslation();
  const home = () => props.plan.home;
  const house = () => props.plan.house;
  const said = createMemo(() => homeWords(tools, home()));
  const useOf = (id: string) => home().uses.find((use) => use.id === id);
  const small = () => house().w / props.plan.scale < 100;
  return (
    <>
      <Bands bands={props.plan.bands} w={props.box.w} h={props.box.h} />
      <Sources plan={props.plan} />
      <House plan={props.plan} />
      <Words
        class="flow-home"
        side="mid"
        size={small() ? "home-s" : "home"}
        value={said().value}
        unit={said().unit}
        lines={said().lines}
        x={house().x}
        y={house().y + house().h * 0.07}
      />
      <For each={props.plan.uses} keyed={(spot) => spot.id}>
        {(spot) => (
          <Show when={useOf(spot().id)}>
            {(use) => (
              <>
                <Device icon={use().icon} at={spot().at} idle={!use().on} />
                <Label
                  said={deviceWords(tools, use())}
                  spot={spot()}
                  size={props.plan.textSize}
                  idle={!use().on}
                />
              </>
            )}
          </Show>
        )}
      </For>
      <Show when={props.plan.more}>
        {(more) => (
          <>
            <For each={more().pictures}>
              {(one) => <Device icon={one.icon} at={one.at} idle={!one.on} />}
            </For>
            <Label
              said={moreWords(tools, more())}
              spot={more().spot}
              size={props.plan.textSize}
              idle={more().watts <= 0}
            />
          </>
        )}
      </Show>
    </>
  );
}

function Line(props: { plan: FlowPlan; bar: NonNullable<FlowPlan["bar"]> }): JSX.Element {
  const tools = useTranslation();
  const widget = useWidget();
  const said = createMemo(() => homeWords(tools, props.plan.home));
  return (
    <>
      <div
        class="flow-line"
        data-narrow={props.bar.narrow ? "true" : undefined}
        style={{ left: px(props.bar.x), width: px(props.bar.w) }}
      >
        <div class="en-t" data-size="home-s">
          <span>{said().value}</span>
          <Show when={said().unit}>{(unit) => <b>{unit()}</b>}</Show>
        </div>
        <p>{props.plan.sources.length > 0 ? said().lines[0] : lineWords(tools, props.plan.home)}</p>
        <div class="flow-bar" aria-hidden="true">
          <For each={feeding(props.plan.home, widget.colorScheme())} keyed={(part) => part.id}>
            {(part) => <i style={{ flex: `${part().watts} 0 0`, background: part().colour }} />}
          </For>
        </div>
      </div>
      <Sources plan={props.plan} />
      <House plan={props.plan} />
    </>
  );
}

/** Where the home's power comes from and goes to, drawn for the box it has. */
export function FlowFace(props: { home: HomeNow; box: { w: number; h: number } }): JSX.Element {
  const tools = useTranslation();
  const plan = createMemo(() =>
    props.box.w > 0 && props.box.h > 0 ? layoutFlow(props.home, props.box, tools) : undefined,
  );
  return (
    <Show when={plan()}>
      {(drawn) => (
        <div
          class="en-face"
          style={{
            "--en-s": drawn().scale,
            "--flow-home": px(Math.min(37 * drawn().scale, drawn().house.w * 0.29)),
          }}
        >
          <Show when={drawn().bar} fallback={<Scene plan={drawn()} box={props.box} />}>
            {(bar) => <Line plan={drawn()} bar={bar()} />}
          </Show>
        </div>
      )}
    </Show>
  );
}

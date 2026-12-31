import { createFileRoute } from "@tanstack/react-router";
import { Activity, Airplay } from "vadivam-react";
import { House } from "vadivam-react/duotone";
import { DynamicIcon } from "vadivam-react/dynamic";
import PersonWheelchairMobility from "vadivam-react/icons/person-wheelchair-mobility";
import AArrowDown from "vadivam-react/a-arrow-down";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <main>
      <h1>vadivam-react · tanstack start</h1>
      <Activity size={32} color="currentColor" title="Activity" />
      <Airplay size="2em" strokeWidth={1.5} />
      <PersonWheelchairMobility absoluteStrokeWidth size={48} />
      <House secondaryColor="gold" secondaryOpacity={1} />
      <AArrowDown size={20} />
      <DynamicIcon
        name="activity"
        size={40}
        color="blue"
        fallback={<span>…</span>}
      />
    </main>
  );
}

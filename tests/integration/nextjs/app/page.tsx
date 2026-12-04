// Server component (App Router) rendering icons through the named export, the
// ./icons/* subpath and the ./* alias. Forwarding-ref SVG components render
// fine as React Server Components.
import { Activity, Airplay } from "vadivam-react";
import PersonWheelchairMobility from "vadivam-react/icons/person-wheelchair-mobility";
import AArrowDown from "vadivam-react/a-arrow-down";
import DynamicDemo from "./dynamic-demo";

export default function Page() {
  return (
    <main>
      <h1>vadivam-react · next.js</h1>
      <Activity size={32} color="currentColor" title="Activity" />
      <Airplay size="2em" strokeWidth={1.5} />
      <PersonWheelchairMobility absoluteStrokeWidth size={48} />
      <AArrowDown size={20} />
      <DynamicDemo />
    </main>
  );
}

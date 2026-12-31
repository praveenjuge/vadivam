// Every name is a `--pastel-*` and a `--deep-*` color in theme.css.
export type Tint =
  | "sand"
  | "rose"
  | "peach"
  | "butter"
  | "leaf"
  | "sea"
  | "sky"
  | "lilac"
  | "pink"
  | "grey";

export const iconTints = {
  sand: "croissant cookie sandwich donut popcorn dices drum briefcase package door-open guitar footprints squirrel paperclip coffee sofa armchair",
  rose: "apple cherry pizza soup rocket mic target heart map-pin tent joystick shopping-bag gift alarm-clock",
  peach:
    "carrot cat flame hammer puzzle shell snail ticket palette store fan egg",
  butter:
    "sun star trophy medal crown lamp key bell lightbulb pencil ruler folder bus zap key-round lock sparkles",
  leaf: "tree-palm sprout leaf turtle bug mountain gamepad-2 frame shield wallet credit-card hop battery-charging",
  sea: "fish bath washing-machine refrigerator compass camera globe anchor feather database server",
  sky: "bird cloud snowflake droplet umbrella plane ship sailboat train-front car mail inbox send message-circle message-square download upload image volume-2",
  lilac:
    "moon ghost headphones pen-tool video wine gem swords bed layers component play shuffle repeat",
  pink: "ice-cream-cone cake flower rabbit paintbrush calendar scissors bookmark user users",
  grey: "panda bot wrench dumbbell microwave printer calculator laptop glasses file-text house search settings phone archive share-2 code terminal book-open watch plug cpu link eye milk shopping-cart sliders-horizontal",
};

export const categoryTints = {
  sky: "accessibility communication mail transportation travel weather",
  pink: "account people social time",
  lilac: "ai design multimedia science",
  peach: "animals shapes",
  grey: "arrows buildings cursors development devices layout math text tools letters-digits",
  sea: "charts connectivity photography",
  sand: "education home logistics food-beverage",
  butter: "emoji files notifications security",
  leaf: "finance gaming nature sustainability",
  rose: "medical navigation shopping sports",
};

const byName = (tints: Record<string, string>) =>
  new Map(
    Object.entries(tints).flatMap(([tint, names]) =>
      names.split(" ").map((name) => [name, tint as Tint]),
    ),
  );

const tintOfIcon = byName(iconTints);
const tintOfCategory = byName(categoryTints);

export const iconTint = (name: string, category: string): Tint =>
  tintOfIcon.get(name) ?? tintOfCategory.get(category) ?? "grey";

export const cardTints: Record<string, Tint> = {
  react: "sky",
  "react-native": "lilac",
  vue: "leaf",
  svelte: "peach",
  solid: "sky",
  angular: "rose",
  astro: "pink",
  preact: "lilac",
  qwik: "sky",
  lit: "lilac",
  html: "peach",
  core: "sand",
  flutter: "sea",
  compose: "leaf",
  swift: "peach",
  "figma-plugin": "butter",
};

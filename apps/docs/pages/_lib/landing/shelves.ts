const rows: [title: string, names: string][] = [
  [
    "Snacks",
    "carrot apple cherry pizza croissant ice-cream-cone cake cookie soup sandwich donut popcorn",
  ],
  [
    "Creatures",
    "cat fish bird bug turtle rabbit squirrel panda snail shell ghost bot",
  ],
  [
    "Outdoors",
    "tent mountain tree-palm sprout leaf flower sun cloud snowflake flame droplet umbrella",
  ],
  [
    "On the move",
    "plane car train-front bus ship sailboat rocket anchor map-pin compass footprints feather",
  ],
  [
    "Making things",
    "scissors hammer wrench paintbrush pen-tool ruler palette camera video mic guitar drum",
  ],
  [
    "At play",
    "dices gamepad-2 joystick puzzle trophy medal crown target dumbbell swords ticket headphones",
  ],
  [
    "At home",
    "house sofa armchair lamp bed bath key door-open washing-machine refrigerator microwave fan",
  ],
  [
    "At work",
    "briefcase calendar mail folder file-text printer paperclip pencil inbox calculator laptop glasses",
  ],
];

export const shelves = rows.map(([title, names]) => ({
  title,
  names: names.split(" "),
}));

export const shelfIcons = shelves.flatMap(({ names }) => names);

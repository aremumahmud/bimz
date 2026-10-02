export type Texture =
  | "Silky straight"
  | "Yaki straight"
  | "Kinky straight"
  | "Body wave"
  | "Deep wave"
  | "Curly";

export type Colour =
  | "Natural 1B"
  | "Jet black"
  | "Dark brown"
  | "Chestnut"
  | "Honey blonde"
  | "Ash blonde"
  | "Reddish blonde"
  | "Salt & pepper"
  | "Grey";

export type Highlights = "None" | "Subtle" | "Balayage" | "Money piece";

export interface ApprovedImage {
  id: string;
  imageUrl: string;
  texture: Texture;
  colour: Colour;
  highlights: Highlights;
  lengthInches: number;
  view: "front" | "side";
  approved: boolean;
  note: string;
}

/**
 * Bimz-approved image library. Every entry below points at a sample image in
 * public/wigs/ so the prototype can be walked end to end; real Bimz
 * photographs replace the files under the same names.
 */
export const approvedImages: ApprovedImage[] = [
  {
    id: "base_natural_straight",
    imageUrl: "/wigs/base_natural_straight.jpg",
    texture: "Silky straight",
    colour: "Natural 1B",
    highlights: "None",
    lengthInches: 14,
    view: "front",
    approved: true,
    note: "House base unit — natural 1B silky straight, 14 inches",
  },
  {
    id: "base_natural_straight_side",
    imageUrl: "/wigs/base_natural_straight_side.jpg",
    texture: "Silky straight",
    colour: "Natural 1B",
    highlights: "None",
    lengthInches: 14,
    view: "side",
    approved: true,
    note: "House base unit — side profile",
  },
  {
    id: "base_dark_straight",
    imageUrl: "/wigs/base_dark_straight.jpg",
    texture: "Silky straight",
    colour: "Dark brown",
    highlights: "None",
    lengthInches: 24,
    view: "front",
    approved: true,
    note: "Dark brown silky straight, 24 inches",
  },
  {
    id: "base_dark_straight_side",
    imageUrl: "/wigs/base_dark_straight_side.jpg",
    texture: "Silky straight",
    colour: "Dark brown",
    highlights: "None",
    lengthInches: 24,
    view: "side",
    approved: true,
    note: "Dark brown silky straight — side profile",
  },
  {
    id: "blonde_straight",
    imageUrl: "/wigs/blonde_straight.jpg",
    texture: "Silky straight",
    colour: "Honey blonde",
    highlights: "None",
    lengthInches: 24,
    view: "front",
    approved: true,
    note: "Honey blonde silky straight, hand-tied unit",
  },
  {
    id: "blonde_wavy",
    imageUrl: "/wigs/blonde_wavy.jpg",
    texture: "Body wave",
    colour: "Honey blonde",
    highlights: "None",
    lengthInches: 24,
    view: "front",
    approved: false,
    note: "Honey blonde body wave",
  },
  {
    id: "brown_highlighted_wavy",
    imageUrl: "/wigs/brown_highlighted_wavy.jpg",
    texture: "Body wave",
    colour: "Chestnut",
    highlights: "Balayage",
    lengthInches: 22,
    view: "front",
    approved: true,
    note: "Chestnut body wave with hand-painted balayage",
  },
  {
    id: "darkbrown_auburn_wavy",
    imageUrl: "/wigs/darkbrown_auburn_wavy.jpg",
    texture: "Body wave",
    colour: "Dark brown",
    highlights: "Subtle",
    lengthInches: 24,
    view: "front",
    approved: true,
    note: "Dark brown body wave with subtle auburn lights",
  },
  {
    id: "black_highlighted_wavy",
    imageUrl: "/wigs/black_highlighted_wavy.jpg",
    texture: "Body wave",
    colour: "Jet black",
    highlights: "Subtle",
    lengthInches: 20,
    view: "front",
    approved: false,
    note: "Jet black body wave with subtle lights",
  },
  {
    id: "black_wavy",
    imageUrl: "/wigs/black_wavy.jpg",
    texture: "Body wave",
    colour: "Jet black",
    highlights: "None",
    lengthInches: 20,
    view: "front",
    approved: true,
    note: "Jet black body wave",
  },
  {
    id: "saltpepper_bob",
    imageUrl: "/wigs/saltpepper_bob.jpg",
    texture: "Silky straight",
    colour: "Salt & pepper",
    highlights: "None",
    lengthInches: 8,
    view: "front",
    approved: true,
    note: "Salt & pepper silky straight bob",
  },
  {
    id: "yaki_natural_18",
    imageUrl: "/wigs/yaki_natural_18.jpg",
    texture: "Yaki straight",
    colour: "Natural 1B",
    highlights: "None",
    lengthInches: 18,
    view: "front",
    approved: true,
    note: "Natural 1B yaki straight, relaxed-hair texture",
  },
  {
    id: "kinky_darkbrown_14",
    imageUrl: "/wigs/kinky_darkbrown_14.jpg",
    texture: "Kinky straight",
    colour: "Dark brown",
    highlights: "None",
    lengthInches: 14,
    view: "front",
    approved: true,
    note: "Dark brown kinky straight with a blown-out finish",
  },
  {
    id: "deepwave_black_18",
    imageUrl: "/wigs/deepwave_black_18.jpg",
    texture: "Deep wave",
    colour: "Jet black",
    highlights: "None",
    lengthInches: 18,
    view: "front",
    approved: false,
    note: "Jet black deep wave",
  },
  {
    id: "curly_natural_14",
    imageUrl: "/wigs/curly_natural_14.jpg",
    texture: "Curly",
    colour: "Natural 1B",
    highlights: "None",
    lengthInches: 14,
    view: "front",
    approved: true,
    note: "Natural 1B curly, defined spiral pattern",
  },
  {
    id: "curly_reddish_18",
    imageUrl: "/wigs/curly_reddish_18.jpg",
    texture: "Curly",
    colour: "Reddish blonde",
    highlights: "Balayage",
    lengthInches: 18,
    view: "front",
    approved: false,
    note: "Reddish blonde curly with balayage",
  },
  {
    id: "grey_straight_18",
    imageUrl: "/wigs/grey_straight_18.jpg",
    texture: "Silky straight",
    colour: "Grey",
    highlights: "None",
    lengthInches: 18,
    view: "front",
    approved: true,
    note: "Soft grey silky straight",
  },
  {
    id: "straight_chestnut_30",
    imageUrl: "/wigs/straight_chestnut_30.jpg",
    texture: "Silky straight",
    colour: "Chestnut",
    highlights: "Money piece",
    lengthInches: 30,
    view: "front",
    approved: false,
    note: "Chestnut silky straight with a money piece, 30 inches",
  },
  {
    id: "bodywave_ashblonde_30",
    imageUrl: "/wigs/bodywave_ashblonde_30.jpg",
    texture: "Body wave",
    colour: "Ash blonde",
    highlights: "Subtle",
    lengthInches: 30,
    view: "front",
    approved: true,
    note: "Ash blonde body wave, 30 inches",
  },
  {
    id: "deepwave_chestnut_24",
    imageUrl: "/wigs/deepwave_chestnut_24.jpg",
    texture: "Deep wave",
    colour: "Chestnut",
    highlights: "None",
    lengthInches: 24,
    view: "front",
    approved: true,
    note: "Chestnut deep wave, 24 inches",
  },
  {
    id: "yaki_saltpepper_14",
    imageUrl: "/wigs/yaki_saltpepper_14.jpg",
    texture: "Yaki straight",
    colour: "Salt & pepper",
    highlights: "None",
    lengthInches: 14,
    view: "front",
    approved: true,
    note: "Salt & pepper yaki straight, 14 inches",
  },
  {
    id: "kinky_grey_8",
    imageUrl: "/wigs/kinky_grey_8.jpg",
    texture: "Kinky straight",
    colour: "Grey",
    highlights: "None",
    lengthInches: 8,
    view: "front",
    approved: false,
    note: "Grey kinky straight cropped cut",
  },
];

/** Every sample image is generated for the prototype, not a Bimz product photo. */
export const usingSampleImages = true;

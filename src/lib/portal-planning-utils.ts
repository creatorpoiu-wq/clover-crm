export interface TimelineBlock {
  id: string;
  time: string;
  title: string;
  location: string;
  notes: string;
}

export interface ShotListItem {
  id: string;
  group: string;
  title: string;
  people: string;
  checked: boolean;
}

export const SHOT_LIST_GROUPS = [
  "Getting Ready & Details",
  "Couple Portraits",
  "Wedding Party",
  "Immediate Family",
  "Ceremony & Reception",
] as const;

export const DEFAULT_WEDDING_TIMELINE: TimelineBlock[] = [
  {
    id: "tl-1",
    time: "12:00 PM",
    title: "Getting Ready & Flat-Lay Details",
    location: "Bridal Suite / Hotel",
    notes: "Rings, invitation suite, bouquet, dress, shoes, vows.",
  },
  {
    id: "tl-2",
    time: "2:00 PM",
    title: "First Look & Private Vows",
    location: "Garden / Courtyard",
    notes: "Quiet shaded spot away from arriving guests.",
  },
  {
    id: "tl-3",
    time: "2:30 PM",
    title: "Couple & Wedding Party Portraits",
    location: "Venue Grounds",
    notes: "Full wedding party + individual side photos.",
  },
  {
    id: "tl-4",
    time: "4:00 PM",
    title: "Ceremony",
    location: "Main Ceremony Space",
    notes: "Processional, vows, ring exchange, first kiss, recessional.",
  },
  {
    id: "tl-5",
    time: "4:45 PM",
    title: "Family Formals",
    location: "Ceremony Backdrop",
    notes: "Immediate families first so grandparents can head to cocktail hour.",
  },
  {
    id: "tl-6",
    time: "5:30 PM",
    title: "Golden Hour Sunset Portraits",
    location: "Overlook / Lawn",
    notes: "15–20 minutes of relaxed golden-hour portraits.",
  },
  {
    id: "tl-7",
    time: "6:15 PM",
    title: "Grand Entrance, Toasts & First Dance",
    location: "Reception Hall",
    notes: "Coordinate with DJ/band 5 minutes before entrances.",
  },
  {
    id: "tl-8",
    time: "8:30 PM",
    title: "Cake Cutting & Open Dance Floor",
    location: "Reception Hall",
    notes: "Sparkler or grand exit scheduled at 9:45 PM.",
  },
];

export const DEFAULT_SHOT_LIST: ShotListItem[] = [
  {
    id: "sh-1",
    group: "Getting Ready & Details",
    title: "Wedding dress / attire & accessories flat-lay",
    people: "Rings, invitation, shoes, perfume, florals",
    checked: false,
  },
  {
    id: "sh-2",
    group: "Couple Portraits",
    title: "First look reaction & private vows",
    people: "Couple",
    checked: false,
  },
  {
    id: "sh-3",
    group: "Wedding Party",
    title: "Full wedding party group + individual pairs",
    people: "Bridesmaids, Groomsmen, Honor Attendants",
    checked: false,
  },
  {
    id: "sh-4",
    group: "Immediate Family",
    title: "Couple with Partner A's parents & siblings",
    people: "Parents, Siblings",
    checked: false,
  },
  {
    id: "sh-5",
    group: "Immediate Family",
    title: "Couple with Partner B's parents & siblings",
    people: "Parents, Siblings",
    checked: false,
  },
  {
    id: "sh-6",
    group: "Immediate Family",
    title: "Couple with Grandparents",
    people: "All attending grandparents",
    checked: false,
  },
  {
    id: "sh-7",
    group: "Ceremony & Reception",
    title: "Empty reception room & table centerpieces before guests enter",
    people: "Decor & Lighting",
    checked: false,
  },
];

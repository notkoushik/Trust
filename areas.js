// What each part of the website is called in the admin, where it shows, and
// what to know before changing it
import {
  CalendarDays,
  DoorOpen,
  Eye,
  Globe,
  Heart,
  HeartHandshake,
  History,
  House,
  Image,
  Images,
  Link,
  MapPin,
  MessageSquareQuote,
  Phone,
  Share2,
  ShieldCheck,
  Type,
  UserRound,
  Users,
} from "lucide";

import { general, network } from "./social";

export const pages = {
  "": "Home page",
  programmes: "Programmes page",
  gallery: "Gallery page",
  visit: "Visit page",
};

// `route` is the page to show beside it. `groups` are the single fields worth
// seeing at once; the rest fold away. `shown` are its switches, and `start` is
// what to show first if not the whole part.
export const areas = {
  overview: { name: "Start here", symbol: House },
  reviews: {
    name: "Reviews",
    symbol: MessageSquareQuote,
    route: "",
    about:
      "What devotees say about the Ashram. Please publish only words you have permission to use.",
    shown: ["reviews"],
    groups: [["Heading above the reviews", ["title"]]],
  },
  gallery: {
    name: "Gallery photos",
    symbol: Images,
    route: "",
    about:
      "These photos show on the home page and on the Gallery page, in this order.",
    shown: ["gallery"],
  },
  programmes: {
    name: "Events & festivals",
    symbol: CalendarDays,
    route: "",
    start: "programmes.eventsTitle",
    about:
      "Upcoming events, spiritual activities and festivals. Each one can have one or two posters. An event leaves the website by itself once its date has passed.",
    shown: ["events", "activities", "festivals"],
    groups: [["Picture at the top of the Programmes page", ["image", "focus"]]],
  },
  contact: {
    name: "Contact & timings",
    symbol: Phone,
    route: "",
    start: "contact.title",
    about: "Used everywhere on the website. Change it once, here.",
    groups: [
      ["Opening times", ["days", "hours", "note"]],
      ["Phone and email", ["phone", "email"]],
      ["Address and map", ["address", "mapUrl"]],
    ],
  },
  social: {
    name: "Social media",
    symbol: Share2,
    route: "",
    start: "social.title",
    about:
      "These links are at the bottom of every page. Paste the link of an account, and the website adds the right logo and name by itself.",
    groups: [["Heading above the links", ["title"]]],
  },
  homepage: {
    name: "Main pictures",
    symbol: DoorOpen,
    route: "",
    start: "homepage.slides.0.image",
    about:
      "The large pictures on the home page. The first one is seen through the temple doorway. Wide pictures of at least 2000 pixels look best.",
  },
  founder: {
    name: "Founder & welcome",
    symbol: UserRound,
    route: "",
    about:
      "The website prints the portrait in one warm colour, so upload a normal photo.",
    shown: ["about"],
    groups: [
      ["The founder", ["image", "alt", "name", "role"]],
      ["The welcome", ["quote", "title", "description"]],
    ],
  },
  seva: {
    name: "Seva",
    symbol: HeartHandshake,
    route: "",
    about: "The kinds of seva, and the photos beside them.",
    shown: ["seva"],
  },
  trust: {
    name: "Trust & registrations",
    symbol: ShieldCheck,
    route: "",
    about:
      "Donors rely on these legal details. Please check every number before publishing.",
    shown: ["trust"],
    groups: [["About the trust", ["title", "description", "image"]]],
  },
  visit: {
    name: "Visitor guide",
    symbol: MapPin,
    route: "visit",
    start: "visit.title",
    about: "The page for people planning to come.",
    groups: [["Top of the page", ["title", "description", "image", "focus"]]],
  },
  donations: {
    name: "Donate window",
    symbol: Heart,
    route: "",
    about:
      "This window opens from every Donate button. Its phone and email come from Contact & timings.",
    groups: [
      ["Donation QR code", ["image", "scan", "save", "saveHint"]],
      ["Words in the window", ["title", "description", "emailLabel"]],
    ],
  },
  identity: {
    name: "Name & logo",
    symbol: Globe,
    route: "",
    start: "identity.name",
    about: "The Ashram’s name, logo and mantra, and what Google shows.",
    groups: [
      ["Name and logo", ["name", "suffix", "telugu", "logo"]],
      ["Sacred words", ["mantra", "motto"]],
      ["In Google search", ["pageTitle", "description"]],
    ],
  },
  navigation: {
    name: "Menu words",
    symbol: Type,
    route: "",
    about: "The words in the menu at the top.",
    groups: [
      [
        "",
        [
          "about",
          "programmes",
          "seva",
          "trust",
          "gallery",
          "visit",
          "donate",
          "home",
          "back",
        ],
      ],
    ],
  },
  shortcuts: {
    name: "Quick links",
    symbol: Link,
    route: "",
    about: "The dark strip of four links under the main picture.",
    shown: ["hours"],
    groups: [
      ["Timings", ["hours"]],
      ["Activities", ["activities", "activitiesText"]],
      ["Seva", ["seva", "sevaText"]],
      ["Directions", ["directions", "location"]],
    ],
  },
  sections: {
    name: "Show or hide parts",
    symbol: Eye,
    route: "",
    about:
      "Switch parts of the home page off. What is in them is kept, so you can switch them on again.",
  },
  library: { name: "Photo library", symbol: Image },
  history: { name: "Earlier versions", symbol: History },
  people: { name: "People & password", symbol: Users },
};
export const menu = {
  "": ["overview"],
  "Update often": ["reviews", "gallery", "programmes", "contact", "social"],
  "Other parts": [
    "homepage",
    "founder",
    "seva",
    "trust",
    "visit",
    "donations",
  ],
  "Whole website": ["identity", "navigation", "shortcuts", "sections"],
  Manage: ["library", "history", "people"],
};
// The part of the page that each switch controls
export const switches = {
  hours: "shortcuts",
  events: "programmes.events",
  about: "founder",
  activities: "programmes.activities",
  festivals: "programmes.festivals",
  seva: "seva",
  trust: "trust",
  gallery: "gallery",
  reviews: "reviews",
};
// Kept in the content but not shown to visitors anywhere
export const unused = ["reviews.label", "visit.label", "contact.hoursTitle"];

const labels = {
  image: "Photo",
  poster: "Poster",
  poster2: "Second poster",
  alt: "What the photo shows",
  focus: "Part of the photo in view",
  title: "Heading",
  description: "Text",
  mapUrl: "Google Maps link",
  url: "Link to the account",
  link: "Words on the link",
  empty: "Shown when there are no upcoming events",
  telugu: "Name in Telugu",
  season: "Time of year",
  festivalsTitle: "Heading above the festivals",
  festivalsNote: "Note about the festival dates",
  eventsTitle: "Heading above the events",
  questionsTitle: "Heading above the questions",
  label: "Small heading",
  name: "Name",
  "identity.name": "First part of the name",
  "identity.suffix": "Second part of the name",
  "identity.telugu": "Full name in Telugu",
  "identity.motto": "Motto under the seal",
  "identity.pageTitle": "Title in Google",
  "identity.description": "Description in Google",
  "homepage.explore": "Link under the doorway",
  "homepage.visit": "First button",
  "homepage.slides.title": "Words on the picture",
  "homepage.slides.description": "Smaller text",
  "contact.days": "Days open",
  "contact.hours": "Opening hours",
  "contact.volunteer": "Volunteer link",
  "contact.directions": "Directions link",
  "contact.addressTitle": "Heading above the address",
  "contact.contactTitle": "Heading above the phone number",
  "founder.role": "What they are called",
  "founder.quote": "Large quote",
  "programmes.call": "Words on the call link",
  "programmes.activities.title": "Name of the activity",
  "programmes.events.title": "Name of the event",
  "programmes.events.location": "Place",
  "programmes.festivals.title": "Name of the festival",
  "seva.services.title": "Name of the seva",
  "trust.image": "Seal",
  "trust.registrations.title": "Number or name",
  "trust.registrations.description": "What it is",
  "reviews.reviews.quote": "What they said",
  "reviews.reviews.name": "Their name",
  "reviews.reviews.location": "Where they are from",
  "visit.questions.title": "Question",
  "visit.questions.description": "Answer",
  "donations.image": "QR code",
  "donations.scan": "Words above the code",
  "donations.save": "Words on the save link",
  "donations.saveHint": "Help for people on a phone",
  "donations.emailLabel": "Words on the email link",
  "navigation.home": "Home link",
  "navigation.donate": "Donate button",
  "navigation.back": "Link at the very bottom",
  "shortcuts.hours": "Heading",
  "shortcuts.activities": "Heading",
  "shortcuts.activitiesText": "Text",
  "shortcuts.seva": "Heading",
  "shortcuts.sevaText": "Text",
  "shortcuts.directions": "Heading",
  "shortcuts.location": "Text",
  "sections.hours": "Quick links",
  "sections.events": "Upcoming events",
  "sections.about": "Founder & welcome",
  "sections.activities": "Spiritual activities",
  "sections.festivals": "Festival year",
  "sections.seva": "Seva",
  "sections.trust": "Trust & registrations",
  "sections.gallery": "Gallery photos",
  "sections.reviews": "Reviews",
};
const hints = {
  url: "Open the Ashram’s profile in the app, choose Share, then Copy link, and paste it here.",
  alt: "Read aloud to people who cannot see the photo.",
  "seva.photos.alt": "Shown under the photo.",
  "gallery.photos.alt": "Shown when someone opens the photo.",
  "contact.hours":
    "Write it like 5 AM – 9 PM, so the website can show “Open now”.",
  "contact.mapUrl": "In Google Maps choose Share, then Copy link.",
  "donations.image":
    "Donations go to the account in this code. If you replace it, scan it from the website beside this and check the name before you publish.",
  "homepage.slides.title": "Press Enter where the line should break.",
  "identity.description": "One or two sentences.",
};
const words = (key) =>
  key[0].toUpperCase() +
  key.slice(1).replace(/[A-Z]/g, (m) => " " + m.toLowerCase());
// "programmes.events.0.title" is looked up in full, then as programmes.title,
// then as title
function named(table, path) {
  const [group, ...rest] = path.split(".").filter((part) => !/^\d+$/.test(part));
  const key = rest.at(-1);
  return table[[group, ...rest].join(".")] ?? table[`${group}.${key}`] ?? table[key];
}
export const label = (path) =>
  named(labels, path) ?? words(path.split(".").at(-1));
export const hint = (path) => named(hints, path);

// One of each list, and many
export const kinds = {
  activities: ["activity", "Spiritual activities"],
  slides: ["picture", "Pictures"],
  services: ["seva", "Kinds of seva"],
  photos: ["photo", "Photos"],
  reviews: ["review", "Reviews"],
  questions: ["question", "Questions and answers"],
  accounts: ["account", "Accounts"],
  events: ["event", "Upcoming events"],
  festivals: ["festival", "Festivals"],
  registrations: ["registration", "Registrations"],
};
const scenes = [
  "In the temple doorway",
  "Above Spiritual Activities",
  "Above Seva",
];
export const day = (date) =>
  new Date(date + "T12:00").toLocaleDateString("en-IN", { dateStyle: "long" });
// How an entry is recognised in a list: its main words, then a detail
export function summary(list, item, i) {
  const main =
    list === "photos"
      ? item.alt
      : list === "reviews"
        ? item.quote && `“${item.quote}”`
        : list === "accounts"
          ? network(item.url).name
          : item.title;
  const detail = {
    slides: () => scenes[i] ?? "Before the gallery",
    events: () => (item.date ? day(item.date) : "No date yet"),
    reviews: () => [item.name, item.location].filter(Boolean).join(", "),
    accounts: () =>
      general(item.url)
        ? "Not the Ashram’s account yet. Paste its link here."
        : item.url.replace(/^https:\/\/(www\.)?/, ""),
    festivals: () => item.season,
    photos: () => "",
  }[list];
  return [
    (main || (list === "photos" ? "No description" : `New ${kinds[list][0]}`)).replace(/\s+/g, " "),
    (detail ? detail() : item.description) || "",
  ];
}

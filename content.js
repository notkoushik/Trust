export const eventTemplate = {
  title: "",
  date: "",
  poster: "",
  poster2: "",
  time: "",
  location: "",
  description: "",
};
export const defaults = {
  // Parts of the home page that can be switched off
  sections: {
    hours: "on",
    events: "on",
    about: "on",
    activities: "on",
    festivals: "on",
    seva: "on",
    trust: "on",
    gallery: "on",
    reviews: "on",
  },
  identity: {
    name: "Sri Lalitha Maheshwari",
    suffix: "Ashram",
    telugu: "శ్రీ లలితా మహేశ్వరి ఆశ్రమం",
    logo: "/emblem.webp",
    mantra: "శ్రీ మాత్రే నమః",
    motto: "సర్వజన హితం సనాతన భారతం",
    pageTitle: "Sri Lalitha Maheshwari Ashram | Nellore, Andhra Pradesh",
    description:
      "Explore Sri Lalitha Maheshwari Ashram in Indukuru Peta, Nellore. Learn about worship, meditation, charitable seva and how to visit the trust.",
  },
  navigation: {
    home: "Home",
    about: "About",
    programmes: "Programmes",
    seva: "Seva",
    gallery: "Gallery",
    visit: "Visit Us",
    trust: "The Trust",
    donate: "Donate",
    back: "Back to top",
  },
  homepage: {
    explore: "Enter the Ashram",
    visit: "Plan Your Visit",
    slides: [
      {
        image: "/devotion.webp",
        focus: "71 50",
        alt: "Sri Lalitha Maheshwari Devi seated on a lotus",
        title: "Sri Lalitha\nMaheshwari Ashram",
        description:
          "A sacred space for devotion, selfless service\nand the timeless wisdom of Sanatana Dharma.",
      },
      {
        image: "/slide0.webp",
        focus: "81 50",
        alt: "A traditional deepam surrounded by lotus blossoms",
        title: "The Light\nof Devotion",
        description:
          "Gather for prayer, Sri Vidya Sadhana and the daily\npractice of honouring the Divine Mother.",
      },
      {
        image: "/slide1.webp",
        focus: "81 50",
        alt: "Illustration of a temple beside a sacred lake at dawn",
        title: "The Path\nof Selfless Service",
        description:
          "From sharing meals to organising health camps,\ndiscover how you can serve alongside us.",
      },
    ],
  },
  shortcuts: {
    hours: "Ashram Timings",
    activities: "Spiritual Activities",
    activitiesText: "Puja, yoga & meditation",
    seva: "Seva & Charity",
    sevaText: "Serve the community",
    directions: "How to Reach",
    location: "Nellore, Andhra Pradesh",
  },
  founder: {
    image: "/founder-portrait.jpg",
    alt: "Portrait of Sri Ramayanam Mahesh Swamy",
    name: "Sri Ramayanam Mahesh Swamy",
    role: "Founder & Spiritual Guide",
    label: "About the trust",
    title: "Welcome to the Ashram",
    quote: "Service to Humanity is Service to Divinity.",
    description:
      "In Indukuru Peta, near Nellore, Sri Ramayanam Mahesh Swamy founded Sri Lalitha Maheshwari Ashram as a place of worship devoted to Sri Lalitha Maheshwari Devi.\n\nAs a public religious and charitable trust, the Ashram brings spiritual practice into everyday life. Devotees gather for Sri Vidya Sadhana and Vedic rituals, share meals through Annadanam and help bring medical care to the community.",
    link: "Discover our activities",
  },
  programmes: {
    image: "/slide0.webp",
    focus: "78 50",
    label: "Life at the Ashram",
    title: "Spiritual Activities",
    link: "View programmes & events",
    call: "Call for programme timings",
    activities: [
      {
        title: "Puja & Vedic Rituals",
        description:
          "Join the community in worship of Sri Lalitha Maheshwari Devi through prayer, offerings and traditional ceremonies.",
      },
      {
        title: "Sri Vidya Sadhana",
        description:
          "Explore the Ashram’s tradition of devotion to the Divine Mother through guided spiritual study and practice.",
      },
      {
        title: "Yoga & Meditation",
        description:
          "Make time for quiet reflection, mindful breathing and movement through the Ashram’s yoga and meditation practices.",
      },
    ],
    festivalsTitle: "The festival year",
    festivalsNote:
      "Festival days follow the Telugu panchangam. Please call the Ashram for this year’s dates and puja timings.",
    festivals: [
      {
        title: "Maha Shivaratri",
        telugu: "మహా శివరాత్రి",
        season: "February – March",
        description: "Abhishekam, bhajans and prayers.",
      },
      {
        title: "Ugadi",
        telugu: "ఉగాది",
        season: "March – April",
        description: "The Telugu new year, welcomed with prayer.",
      },
      {
        title: "Devi Navaratri",
        telugu: "దేవీ నవరాత్రులు",
        season: "September – October",
        description: "Nine nights in honour of the Divine Mother.",
      },
    ],
    eventsTitle: "Upcoming Events",
    empty: "Please call the Ashram for the next gathering and festival dates.",
    events: [],
  },
  seva: {
    label: "Seva & charity",
    title: "Service to Humanity",
    link: "Support a Seva",
    services: [
      {
        title: "Annadanam",
        description:
          "Meals prepared and shared with devotees and with families in need.",
      },
      {
        title: "Dhanya Danam",
        description:
          "Rice, groceries and essential food supplies for underprivileged households.",
      },
      {
        title: "Goshala",
        description:
          "Feeding, shelter and care for cows as the Ashram’s goshala develops.",
      },
      {
        title: "Medical camps",
        description:
          "Health check-ups and medicines brought to rural communities.",
      },
      {
        title: "Education",
        description:
          "Learning materials and support that help students continue their studies.",
      },
      {
        title: "Animals, birds & trees",
        description:
          "Rescue and compassionate care, bird protection and tree planting.",
      },
    ],
    photos: [
      { image: "/hero-temple-3.jpg", alt: "Community medical camp" },
      {
        image: "/hero-temple-1.jpg",
        alt: "Children and families at the Ashram",
      },
      { image: "/gallery-4.jpg", alt: "Community health programme" },
    ],
  },
  trust: {
    image: "/emblem.webp",
    label: "Legal status",
    title: "A registered public trust",
    description:
      "The Ashram is a public religious and charitable trust. These registrations govern how it receives and uses every contribution.",
    link: "Support the trust",
    registrations: [
      {
        title: "No. 10/2021",
        description: "Trust registration, Indukurupeta, SPSR Nellore district.",
      },
      {
        title: "12A",
        description: "Registered with the Income Tax Department as a charitable trust.",
      },
      {
        title: "80G",
        description: "Approved, so donors in India can ask for a tax deduction receipt.",
      },
      {
        title: "FCRA",
        description: "Registered for contributions from outside India.",
      },
      {
        title: "NGO Darpan",
        description: "Listed on the Government of India’s NGO portal.",
      },
    ],
  },
  gallery: {
    image: "/gallery-8.jpg",
    focus: "78 50",
    label: "Photo gallery",
    title: "Moments at the Ashram",
    link: "View All Photos",
    photos: [
      ["gallery-9", "Devotees in a festive procession"],
      ["hero-temple-1", "Children and families at an Ashram gathering"],
      ["gallery-8", "Devotees gathered for worship"],
      ["gallery-4", "Community health programme"],
      ["gallery-3", "Honouring a guest at the Ashram"],
      ["hero-temple-2", "Community members at the Ashram"],
      ["gallery-1", "Children in traditional dress"],
      ["gallery-2", "Participants holding certificates"],
      ["gallery-5", "Families at a cultural event"],
      ["hero-temple-3", "Health camp organised by the trust"],
    ].map(([id, alt]) => ({ image: "/" + id + ".jpg", alt })),
  },
  reviews: {
    label: "In their words",
    title: "Devotee Reflections",
    reviews: [
      {
        quote:
          "Being a part of this spiritual family has brought immense peace to my life.",
        name: "Smt. Lakshmi Devi",
        location: "Andhra Pradesh",
      },
      {
        quote:
          "The ashram's charitable work has transformed many lives in our community.",
        name: "Sri Ramakrishna Rao",
        location: "Andhra Pradesh",
      },
      {
        quote:
          "The medical camps provided by the ashram are making a real difference.",
        name: "Sri Venkata Subbaiah",
        location: "Andhra Pradesh",
      },
    ],
  },
  visit: {
    image: "/slide1.webp",
    focus: "78 50",
    label: "Visitor guide",
    title: "Plan Your Visit",
    description:
      "Find us in Indukuru Peta, near Nellore. For group visits or to take part in a particular puja, please contact the trust before travelling.",
    questionsTitle: "Before You Arrive",
    questions: [
      {
        title: "When is the Ashram open?",
        description:
          "You can visit during the opening hours listed below. Please call ahead on festival days to confirm the schedule.",
      },
      {
        title: "How can I take part in worship?",
        description:
          "Contact the Ashram for the next puja or meditation session and ask about any preparations for your visit.",
      },
      {
        title: "Can I volunteer during my visit?",
        description:
          "Email the trust with your dates, the size of your group and the seva you would like to support.",
      },
    ],
  },
  contact: {
    label: "Contact & directions",
    title: "Plan Your Visit",
    addressTitle: "Visit the Ashram",
    address:
      "Kothuru Main Road 11, Indukuru Peta,\nSPSR Nellore, Andhra Pradesh 524314",
    directions: "Get directions",
    mapUrl:
      "https://www.google.com/maps/dir/?api=1&destination=14.4704049,80.0963757",
    hoursTitle: "Opening Hours",
    days: "Daily",
    hours: "5 AM – 9 PM",
    note: "Please call ahead for festival timings.",
    contactTitle: "Get in Touch",
    phone: "+91 94903 22088",
    email: "srilalithamaheshwariashram@gmail.com",
    volunteer: "Volunteer with us",
  },
  social: {
    title: "Follow the Ashram",
    accounts: [
      { url: "https://www.youtube.com/@srilalithamaheswariashram" },
      { url: "https://www.instagram.com/" },
      { url: "https://www.linkedin.com/" },
    ],
  },
  donations: {
    image: "/donation-qr.jpg",
    title: "Support the Ashram",
    description:
      "Your gift supports Annadanam, medical camps and the Ashram’s other seva. For a receipt, please contact the trust with your payment details.",
    scan: "Scan with any UPI app",
    save: "Save the QR code",
    saveHint:
      "Giving on this phone? Save the code, then choose it from your photos in your UPI app.",
    emailLabel: "Email the trust",
  },
};
export const template = (group, key) => {
  if (key === "events") return eventTemplate;
  const [sample] = defaults[group][key];
  if (group !== "programmes") return sample;
  const { description, ...rest } = sample;
  return { ...rest, poster: "", poster2: "", description };
};
// Fields that hold the address of a picture
export const pictured = (key) =>
  ["image", "logo", "poster", "poster2"].includes(key);
// The posters an entry has, in order
export const posters = (item) =>
  ["poster", "poster2"].filter((key) => item[key]);
export const optional = (key) =>
  ["events", "reviews", "festivals", "accounts"].includes(key);
// Details that may be left empty. The page leaves out the line they would fill.
export const blank = (group, key) =>
  [
    "alt",
    "focus",
    "time",
    "location",
    "season",
    "festivalsNote",
    "poster",
    "poster2",
  ].includes(key) ||
  // A poster often says it all
  ["programmestelugu", "programmesdescription"].includes(group + key);
// Version 1 means nothing has been published from the admin yet, so the site
// shows the shipped text. After that, saved text wins and only gaps are filled.
export function complete({ version, content }) {
  if (version === 1) return defaults;
  const all = Object.fromEntries(
    Object.entries(defaults).map(([group, fields]) => [
      group,
      { ...fields, ...content[group] },
    ]),
  );
  if (all.donations.description === beforeCode)
    all.donations.description = defaults.donations.description;
  return all;
}
// The first shipped wording, from before the window had a code to scan
const beforeCode =
  "To contribute to Annadanam, medical camps or another seva, contact the trust directly for donation instructions and a receipt.";
const forms = {
  image: /^\/(uploads\/)?[a-z0-9-]+\.(jpg|webp|svg)$/,
  focus: /^\d{1,3} \d{1,3}$/,
  url: /^https:\/\/[\w-]+(\.[\w-]+)+(\/[^\s"<>]*)?$/,
  mapUrl: /^https:\/\/[^\s]+$/,
  email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  phone: /^\+?[\d ()-]{7,24}$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
};
forms.logo = forms.poster = forms.poster2 = forms.image;
// Throws at the first problem. `at` is the path to it, so the admin can open
// the right field.
export function validate(content) {
  const fail = (...at) => {
    const [group, ...rest] = at;
    throw Object.assign(Error(`Please check ${group} / ${rest.join(" / ")}`), {
      at,
    });
  };
  for (const [group, fields] of Object.entries(defaults)) {
    const check = (value, key, ...at) => {
      if ((value === undefined || value === "") && blank(group, key)) return;
      if (
        typeof value !== "string" ||
        !value.trim() ||
        value.length > 5000 ||
        (forms[key] && !forms[key].test(value)) ||
        (group === "sections" && !["on", "off"].includes(value))
      )
        fail(group, ...at, key);
    };
    for (const [key, sample] of Object.entries(fields)) {
      const v = content?.[group]?.[key];
      if (!Array.isArray(sample)) check(v, key);
      else {
        if (
          !Array.isArray(v) ||
          (!optional(key) && !v.length) ||
          v.length > 200
        )
          fail(group, key);
        v.forEach((item, i) => {
          for (const name of Object.keys(template(group, key)))
            check(item?.[name], name, key, i);
          check(item?.focus, "focus", key, i);
        });
      }
    }
  }
}

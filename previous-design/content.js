export const eventTemplate = {
  title: "",
  date: "",
  time: "",
  location: "",
  description: "",
};
export const defaults = {
  identity: {
    name: "Sri Lalitha Maheshwari",
    suffix: "Ashram",
    logo: "/lotus.svg",
    mantra: "॥ श्री मात्रे नमः ॥",
    pageTitle: "Sri Lalitha Maheshwari Ashram | Nellore, Andhra Pradesh",
    description:
      "Explore Sri Lalitha Maheshwari Ashram in Indukuru Peta, Nellore. Learn about worship, meditation, charitable seva and how to visit the trust.",
  },
  navigation: {
    home: "Home",
    about: "About Us",
    programmes: "Programmes",
    seva: "Seva",
    gallery: "Gallery",
    visit: "Visit Us",
    donate: "Donate",
    back: "Back to top",
  },
  homepage: {
    explore: "Explore Ashram",
    visit: "Plan Your Visit",
    slides: [
      {
        image: "/devotion.webp",
        alt: "Sri Lalitha Maheshwari Devi seated on a lotus",
        title: "Sri Lalitha\nMaheshwari Ashram",
        description:
          "A sacred space for devotion, selfless service\nand the timeless wisdom of Sanatana Dharma.",
      },
      {
        image: "/slide0.webp",
        alt: "A traditional deepam surrounded by lotus blossoms",
        title: "The Light\nof Devotion",
        description:
          "Gather for prayer, Sri Vidya Sadhana and the daily\npractice of honouring the Divine Mother.",
      },
      {
        image: "/slide1.webp",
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
    description:
      "In Indukuru Peta, near Nellore, Sri Ramayanam Mahesh Swamy founded Sri Lalitha Maheshwari Ashram as a place of worship devoted to Sri Lalitha Maheshwari Devi.\n\nAs a public religious and charitable trust, the Ashram brings spiritual practice into everyday life. Devotees gather for Sri Vidya Sadhana and Vedic rituals, share meals through Annadanam and help bring medical care to the community.",
    link: "Discover our activities",
  },
  programmes: {
    image: "/slide0.webp",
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
        title: "Annadanam & Dhanya Danam",
        description:
          "The trust serves meals and distributes grain to help families meet their daily food needs.",
      },
      {
        title: "Healthcare & Education",
        description:
          "Medical camps bring consultations to the community. Educational assistance helps students continue their studies.",
      },
      {
        title: "Animal Welfare & Nature",
        description:
          "Support the development of the goshala, the care of animals and birds, and the conservation of the local environment.",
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
  gallery: {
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
      "Kothuru Main Road 11, Indukuru Peta,\nSPSR Nellore, Andhra Pradesh",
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
  donations: {
    title: "Support the Ashram",
    description:
      "To contribute to Annadanam, medical camps or another seva, contact the trust directly for donation instructions and a receipt.",
    emailLabel: "Email the trust",
  },
};
export const template = (group, key) =>
  key === "events" ? eventTemplate : defaults[group][key][0];
export const optional = (key) => key === "events" || key === "reviews";
export function validate(content) {
  for (const [group, fields] of Object.entries(defaults)) {
    const check = (value, key) => {
      const fail = () => {
        throw Error("Please check " + group + " / " + key);
      };
      if (typeof value !== "string" || !value.trim() || value.length > 5000)
        fail();
      if (
        ["image", "logo"].includes(key) &&
        !/^\/(uploads\/)?[a-z0-9-]+\.(jpg|webp|svg)$/.test(value)
      )
        fail();
      if (key === "mapUrl" && !/^https:\/\/[^\s]+$/.test(value)) fail();
      if (key === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) fail();
      if (key === "phone" && !/^\+?[\d ()-]{7,24}$/.test(value)) fail();
      if (key === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail();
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
          throw Error("Please check " + key);
        for (const item of v)
          for (const name of Object.keys(template(group, key)))
            check(item?.[name], name);
      }
    }
  }
}

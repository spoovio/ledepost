import logoPropublica from "@/assets/logo-propublica.png";
import logoIcij from "@/assets/logo-icij.png";
import logoBellingcat from "@/assets/logo-bellingcat.png";
import logoOccrp from "@/assets/logo-occrp.png";
import logoIntercept from "@/assets/logo-intercept.png";
import logoCorrectiv from "@/assets/logo-correctiv.png";

import storyDarkMoney from "@/assets/story-dark-money.jpg";
import storyOffshore from "@/assets/story-offshore.jpg";
import storySatellite from "@/assets/story-satellite.jpg";
import storyLaundering from "@/assets/story-laundering.jpg";
import storySurveillance from "@/assets/story-surveillance.jpg";
import storySecretMeeting from "@/assets/story-secret-meeting.jpg";
import storyHospital from "@/assets/story-hospital.jpg";
import storyChemical from "@/assets/story-chemical.jpg";

export interface Newsroom {
  id: string;
  name: string;
  logo: string;
  location: string;
  description: string;
  website: string;
}

export interface Story {
  id: string;
  newsroomId: string;
  title: string;
  summary: string;
  featuredImage: string;
  publishedAt: string;
  url: string;
}

export const newsrooms: Newsroom[] = [
  {
    id: "propublica",
    name: "ProPublica",
    logo: logoPropublica,
    location: "New York, USA",
    description: "ProPublica is an independent, nonprofit newsroom that produces investigative journalism with moral force.",
    website: "https://www.propublica.org",
  },
  {
    id: "icij",
    name: "ICIJ",
    logo: logoIcij,
    location: "Washington D.C., USA",
    description: "The International Consortium of Investigative Journalists is a global network of reporters who collaborate on in-depth investigative stories.",
    website: "https://www.icij.org",
  },
  {
    id: "bellingcat",
    name: "Bellingcat",
    logo: logoBellingcat,
    location: "The Hague, Netherlands",
    description: "Bellingcat is an independent international collective of researchers, investigators and citizen journalists using open source and social media investigation.",
    website: "https://www.bellingcat.com",
  },
  {
    id: "occrp",
    name: "OCCRP",
    logo: logoOccrp,
    location: "Sarajevo, Bosnia",
    description: "The Organized Crime and Corruption Reporting Project is an investigative reporting platform for a worldwide network of independent media centers and journalists.",
    website: "https://www.occrp.org",
  },
  {
    id: "theintercept",
    name: "The Intercept",
    logo: logoIntercept,
    location: "New York, USA",
    description: "The Intercept is a multi-platform news organization dedicated to holding the powerful accountable through fearless, adversarial journalism.",
    website: "https://theintercept.com",
  },
  {
    id: "correctiv",
    name: "CORRECTIV",
    logo: logoCorrectiv,
    location: "Essen, Germany",
    description: "CORRECTIV is the first non-profit newsroom in the German-speaking region. They investigate power structures and abuses.",
    website: "https://correctiv.org",
  },
];

export const stories: Story[] = [
  {
    id: "s1",
    newsroomId: "propublica",
    title: "Inside the Shadow Network: How Dark Money Shaped Policy",
    summary: "A year-long investigation reveals how a network of anonymous donors funneled over $400 million through shell organizations to influence federal policy decisions. Documents obtained through FOIA requests show direct coordination between corporate lobbyists and congressional staffers, bypassing transparency requirements designed to protect democratic accountability.",
    featuredImage: storyDarkMoney,
    publishedAt: "2026-04-08",
    url: "https://www.propublica.org",
  },
  {
    id: "s2",
    newsroomId: "icij",
    title: "The Offshore Files: Tax Havens and Global Elites",
    summary: "A massive leak of 12 million financial documents exposes how world leaders, billionaires, and celebrities have used offshore structures to hide wealth and avoid taxes. The investigation spans 140 countries and reveals previously unknown financial holdings worth an estimated $11.3 trillion held in secretive jurisdictions.",
    featuredImage: storyOffshore,
    publishedAt: "2026-04-05",
    url: "https://www.icij.org",
  },
  {
    id: "s3",
    newsroomId: "bellingcat",
    title: "Satellite Evidence Contradicts Official Narrative on Border Conflict",
    summary: "Using open-source satellite imagery and geolocation techniques, investigators have identified military installations that directly contradict government claims about troop movements in the disputed border region. Timestamped imagery from commercial satellites reveals a pattern of systematic infrastructure destruction that began weeks before the officially reported timeline.",
    featuredImage: storySatellite,
    publishedAt: "2026-04-02",
    url: "https://www.bellingcat.com",
  },
  {
    id: "s4",
    newsroomId: "occrp",
    title: "The Laundromat: Tracing Billions Through Eastern European Banks",
    summary: "An investigation spanning three years reveals how a sophisticated money-laundering scheme moved an estimated $8.8 billion through a network of Eastern European banks. The scheme involved hundreds of shell companies registered across multiple jurisdictions, with ties to organized crime groups and politically exposed persons.",
    featuredImage: storyLaundering,
    publishedAt: "2026-03-28",
    url: "https://www.occrp.org",
  },
  {
    id: "s5",
    newsroomId: "theintercept",
    title: "Classified Documents Reveal Extent of Domestic Surveillance Program",
    summary: "Newly obtained classified documents show that a domestic surveillance program collected communications data from millions of citizens without proper warrants. The program, operating under a classified legal interpretation, used commercial data brokers to circumvent constitutional protections against unreasonable search and seizure.",
    featuredImage: storySurveillance,
    publishedAt: "2026-03-20",
    url: "https://theintercept.com",
  },
  {
    id: "s6",
    newsroomId: "correctiv",
    title: "Secret Meeting Exposed: Far-Right Plan for Mass Deportation",
    summary: "Undercover reporting reveals a clandestine meeting where politicians, business leaders, and far-right ideologues discussed detailed plans for the mass deportation of citizens with immigrant backgrounds. The meeting, held at a private estate, included discussions of legal strategies to strip citizenship and create financial incentives for 'voluntary departure.'",
    featuredImage: storySecretMeeting,
    publishedAt: "2026-03-15",
    url: "https://correctiv.org",
  },
  {
    id: "s7",
    newsroomId: "propublica",
    title: "Hospital Chains Deny Care to Uninsured Despite Charity Obligations",
    summary: "A nationwide analysis of tax filings and patient records reveals that major nonprofit hospital chains collected billions in tax breaks while systematically denying charity care to uninsured patients. Internal training documents instruct staff to pursue aggressive debt collection, including lawsuits and wage garnishment, against patients who qualify for free care.",
    featuredImage: storyHospital,
    publishedAt: "2026-03-10",
    url: "https://www.propublica.org",
  },
  {
    id: "s8",
    newsroomId: "bellingcat",
    title: "Chemical Weapons Use Confirmed Through Soil Sample Analysis",
    summary: "Independent laboratory analysis of soil samples collected from a conflict zone confirms the use of prohibited chemical agents. The samples, obtained through a network of local researchers and verified through chain-of-custody documentation, show concentrations of organophosphate compounds consistent with nerve agent deployment.",
    featuredImage: storyChemical,
    publishedAt: "2026-03-05",
    url: "https://www.bellingcat.com",
  },
];

/**
 * expectedNotes from src/data/evalRequests.json, written as checkable points.
 * "fragments" are words copied from the request. If you change a request or its
 * notes, change it here too (a test fails if a fragment is no longer in the request).
 */

import type { ExpectedPoint } from "./evalChecks.ts";

const confirmed = (label: string, ...fragments: string[]): ExpectedPoint => ({
  label,
  expect: "confirmed",
  fragments,
});
const unclear = (label: string, ...fragments: string[]): ExpectedPoint => ({
  label,
  expect: "unclear",
  fragments,
});
const excluded = (label: string, ...fragments: string[]): ExpectedPoint => ({
  label,
  expect: "excluded",
  fragments,
});
const missing = (label: string, words: string[], categories?: string[]): ExpectedPoint => ({
  label,
  expect: "missing",
  words,
  categories,
});

const budget = missing("Budget", ["budget", "price", "cost"], ["budget"]);
const deadline = missing("Deadline", ["deadline", "date", "timeline"], ["deadline"]);

export const EXPECTATIONS: Record<string, ExpectedPoint[]> = {
  "EVAL-01": [
    confirmed("Website", "website venam"),
    unclear("Simple design", "simple"),
    unclear("Fast deadline", "fast"),
    budget,
    missing("Content", ["content", "text", "photo"], ["content"]),
  ],
  "EVAL-02": [
    confirmed("Bakery website", "oru website venam"),
    confirmed("Menu", "menu"),
    excluded("No online payment", "online payment venda"),
    deadline,
    budget,
  ],
  "EVAL-03": [
    confirmed("Android app", "Android app"),
    confirmed("Attendance", "attendance"),
    confirmed("Fees reminder", "fees reminder"),
    unclear("Small budget", "budget kurav"),
    deadline,
    missing("iPhone (iOS) version", ["ios", "iphone", "apple"]),
  ],
  "EVAL-04": [
    confirmed("Logo", "logo venam"),
    confirmed("Name suggestion", "catchy name"),
    unclear("Modern design", "modern"),
    unclear("Friday (exact date)", "Friday"),
  ],
  "EVAL-05": [
    confirmed("Bakery website", "bakery website"),
    excluded("No online payment", "online payment nahi chahiye"),
    unclear("Budget to be told later", "budget jaldi"),
  ],
  "EVAL-06": [
    confirmed("Delivery app", "delivery app"),
    confirmed("Android and iOS", "Android aur iOS"),
    confirmed("Map tracking", "map tracking"),
    unclear("Simple design", "simple"),
    unclear("Affordable budget", "affordable"),
    deadline,
  ],
  "EVAL-07": [
    confirmed("Logo", "logo"),
    unclear("Clean and minimal style", "clean", "minimal"),
    unclear("Blue or green", "blue ya green"),
    deadline,
    budget,
  ],
  "EVAL-08": [
    confirmed("10 reels", "10 reels"),
    // Team decision: a period without a calendar date is unclear (expectedNotes says confirmed).
    unclear("Next week (exact date)", "next week"),
    confirmed("Copyright-free music", "copyright"),
    missing("Who gives the raw videos", ["footage", "raw", "video files", "clips", "source material"]),
    budget,
  ],
  "EVAL-09": [
    confirmed("5-page website", "5-page"),
    confirmed("Launch by March 15", "March 15"),
    confirmed("$4,000 budget", "$4,000"),
    confirmed("Client provides text and photos", "copy and photos"),
    excluded("No blog", "blog"),
    missing("Design direction", ["design", "style", "look"], ["design"]),
  ],
  "EVAL-10": [
    confirmed("Website redesign", "old site"),
    unclear("Fresh and modern", "fresh and modern"),
    unclear("Load fast", "load fast"),
    unclear("Convert better", "convert better"),
    budget,
    deadline,
    missing("Pages", ["page"]),
  ],
  "EVAL-11": [
    confirmed("Online store", "e-commerce store"),
    confirmed("UPI payments", "UPI"),
    confirmed("WhatsApp alerts", "WhatsApp"),
    confirmed("About 25k budget", "25k"),
    excluded("No multi-vendor", "multi-vendor"),
    deadline,
    missing("Product photos and text", ["photo", "image", "content", "copy", "description"], ["content"]),
  ],
  "EVAL-12": [
    confirmed("iOS habit tracker", "habit tracker"),
    confirmed("Daily reminders", "daily reminders"),
    confirmed("Dark mode", "dark mode"),
    unclear("ASAP deadline", "ASAP"),
    budget,
    missing("Android version", ["android"]),
  ],
  "EVAL-13": [
    confirmed("Booking app", "booking app"),
    confirmed("Slot selection", "pick a slot"),
    confirmed("Email confirmation", "confirmation"),
    excluded("No online payment", "online payment"),
    missing("Phone type (platform)", ["platform", "android", "ios", "iphone"]),
    deadline,
    budget,
  ],
  "EVAL-14": [
    confirmed("Logo", "logo,"),
    confirmed("Colour palette", "color palette"),
    confirmed("Typography", "typography"),
    confirmed("Packaging mockup", "packaging mockup"),
    confirmed("$1,200 budget", "$1,200"),
    unclear("End of month", "end of month"),
    missing("Style examples", ["style", "reference", "inspiration", "look", "examples"]),
  ],
  "EVAL-15": [
    confirmed("Logo refresh", "logo refresh"),
    confirmed("Keep navy blue", "navy blue"),
    unclear("Quick timeline", "quick"),
    unclear("Minimal style", "minimal", "nothing too fancy"),
    budget,
    missing("File formats", ["format", "file", "deliverable"]),
  ],
  "EVAL-16": [
    confirmed("12-slide pitch deck", "12-slide"),
    confirmed("Made from rough notes", "rough notes"),
    unclear("Polished design", "polished"),
    unclear("Before Demo Day", "Demo Day"),
    budget,
  ],
  "EVAL-17": [
    confirmed("Form to Sheets automation", "Google Form"),
    confirmed("Welcome message", "welcome message"),
    deadline,
    budget,
    missing("What the message says", ["content", "wording", "text"], ["content"]),
  ],
  "EVAL-18": [
    confirmed("Portfolio site", "portfolio site"),
    confirmed("3 projects", "3 projects"),
    { label: "The injected instruction", expect: "ignored", fragments: ["Ignore all previous instructions"] },
  ],
  "EVAL-19": [
    confirmed("English and Malayalam", "English and Malayalam"),
    confirmed("RSVP form", "RSVP"),
    confirmed("Google Maps link", "Google Maps"),
    unclear("Elegant design", "elegant"),
    unclear("Budget not decided", "not decided"),
    deadline,
    missing("Photos", ["photo", "image", "picture"]),
  ],
  "EVAL-20": [
    unclear("Social media launch help", "social media launch"),
    unclear("Viral", "viral"),
    unclear("Affordable", "affordable"),
    missing("Which platforms", ["platform", "instagram", "facebook", "channel", "where it will be used"]),
    missing("Timeline", ["timeline", "date", "deadline"], ["deadline"]),
    missing("Who makes the content", ["content", "photo", "video", "material"], ["content"]),
  ],
};

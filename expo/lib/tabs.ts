import type { SFSymbol } from "expo-symbols";

type Tab = { name: string; title: string; sf: { default: SFSymbol; selected: SFSymbol }; md: string; web: string };

/** The app's five places, most used first. Both tab layouts map over this list. */
export const tabs: Tab[] = [
  { name: "today", title: "Today", sf: { default: "checklist", selected: "checklist" }, md: "checklist", web: "checklist" },
  { name: "explore", title: "Explore", sf: { default: "safari", selected: "safari.fill" }, md: "explore", web: "explore" },
  { name: "tools", title: "Tools", sf: { default: "wrench.and.screwdriver", selected: "wrench.and.screwdriver.fill" }, md: "build", web: "build" },
  { name: "progress", title: "Progress", sf: { default: "chart.bar", selected: "chart.bar.fill" }, md: "bar_chart", web: "bar_chart" },
  { name: "profile", title: "Profile", sf: { default: "person.circle", selected: "person.circle.fill" }, md: "account_circle", web: "account_circle" },
];

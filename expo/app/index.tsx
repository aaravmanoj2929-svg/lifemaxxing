import { Redirect } from "expo-router";

import { useAppState } from "@/lib/store";

export default function Index() {
  const { onboarded } = useAppState();
  return <Redirect href={onboarded ? "/today" : "/onboarding"} />;
}

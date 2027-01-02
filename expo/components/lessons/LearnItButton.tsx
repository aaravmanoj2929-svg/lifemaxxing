import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { T } from "@/components/T";
import { tick } from "@/lib/haptics";
import { getLessonForActivity, getLessonForDomain } from "@/lib/lessons/data";
import { useLessonReviewed } from "@/lib/lessons/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type LearnItButtonProps = {
  domainId?: string;
  activityId?: string;
};

/**
 * Small "Learn it" entry button rendered ONLY when a matching lesson exists.
 * Shows a quiet Reviewed check locally after completion (zero XP or habit logs).
 */
export function LearnItButton({ domainId, activityId }: LearnItButtonProps) {
  const c = useThemeColors();
  const lesson = activityId ? getLessonForActivity(activityId) : getLessonForDomain(domainId);
  const reviewed = useLessonReviewed(lesson?.id);

  if (!lesson) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Learn it: ${lesson.title}${reviewed ? ", reviewed" : ""}, ${lesson.estimatedMinutes}`}
      onPress={() => {
        tick();
        router.push({ pathname: "/lesson/[id]", params: { id: lesson.id } });
      }}
      className="min-h-[44px] flex-row items-center rounded-full bg-secondary px-3.5 active:opacity-75"
      style={{ gap: 7, alignSelf: "flex-start", borderWidth: 0.5, borderColor: c.border }}
    >
      <SymbolView
        {...symbolProps(reviewed ? "checkmark.circle.fill" : "book")}
        size={15}
        tintColor={c.primary}
      />
      <T size={14} weight="600" tone="primary">
        Learn it
      </T>
      <View style={{ width: 1, height: 12, backgroundColor: c.border }} />
      <T size={12.5} tone="muted">
        {reviewed ? "Reviewed" : lesson.estimatedMinutes}
      </T>
    </Pressable>
  );
}

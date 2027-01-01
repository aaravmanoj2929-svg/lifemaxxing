import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Meter } from "@/components/native";
import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import {
  formatCents,
  monthlySpendingTotals,
  parseMoneyToCents,
  savingsProgress,
  SPENDING_CATEGORIES,
} from "@/lib/money";
import { addSpendingEntry, clearSavingsGoal, deleteSpendingEntry, saveSavingsGoal } from "@/lib/store";
import { isValidDateKey } from "@/lib/study";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";

export default function MoneyPlanner() {
  const { p, today } = useDay();
  const c = useThemeColors();
  const burnt = useBurnt();
  const cardSurface = useCardSurface();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const header = useHeaderHeight();
  const top = Platform.OS === "ios" ? 8 : header + 8;

  const entries = p.spendingEntries ?? [];
  const monthKey = today.slice(0, 7);
  const summary = useMemo(() => monthlySpendingTotals(entries, monthKey), [entries, monthKey]);
  const goal = p.savingsGoal ?? null;
  const progress = savingsProgress(goal);

  // Add spending state
  const [amountInput, setAmountInput] = useState("");
  const [category, setCategory] = useState<string>(SPENDING_CATEGORIES[0]);
  const [dateInput, setDateInput] = useState(today);
  const [noteInput, setNoteInput] = useState("");
  const [spendError, setSpendError] = useState("");

  // Savings goal state
  const [goalName, setGoalName] = useState(goal?.name ?? "");
  const [targetInput, setTargetInput] = useState(goal ? (goal.targetCents / 100).toFixed(2) : "");
  const [savedInput, setSavedInput] = useState(goal ? (goal.savedCents / 100).toFixed(2) : "");
  const [goalError, setGoalError] = useState("");

  const submitSpending = () => {
    const cents = parseMoneyToCents(amountInput);
    if (cents == null) {
      setSpendError("Enter a positive amount like 12.50.");
      return;
    }
    const cleanDate = dateInput.trim();
    if (!isValidDateKey(cleanDate)) {
      setSpendError("Use YYYY-MM-DD for the date.");
      return;
    }
    setSpendError("");
    addSpendingEntry({
      amountCents: cents,
      category,
      date: cleanDate,
      note: noteInput.trim() || undefined,
    });
    setAmountInput("");
    setNoteInput("");
  };

  const submitGoal = () => {
    const name = goalName.trim();
    const targetCents = parseMoneyToCents(targetInput);
    const savedCents = parseMoneyToCents(savedInput, true);
    if (!name) {
      setGoalError("Give your savings goal a name.");
      return;
    }
    if (targetCents == null) {
      setGoalError("Enter a positive target amount.");
      return;
    }
    if (savedCents == null) {
      setGoalError("Enter an amount saved (0 or more).");
      return;
    }
    setGoalError("");
    saveSavingsGoal({ name, targetCents, savedCents });
  };

  const confirmDeleteSpending = (id: string) => {
    Alert.alert("Delete spending entry?", "This removes it from your monthly totals.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteSpendingEntry(id) },
    ]);
  };

  const cardStyle = {
    backgroundColor: cardSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.border,
    padding: 18,
    gap: 12,
  };

  const inputStyle = {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: c.secondary,
    color: c.foreground,
    fontSize: 16,
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Money planner", headerTransparent: true }} />
      <Wash />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: 20,
            paddingTop: top,
            paddingBottom: clearance + insets.bottom + 32,
            gap: 16,
          },
        ]}
      >
        {/* Monthly total */}
        <View style={cardStyle}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
            {monthKey} TOTAL
          </T>
          <T size={34} display tabular accessibilityRole="header" style={{ color: burnt }}>
            {formatCents(summary.totalCents)}
          </T>
          <T size={14} tone="muted">
            {summary.count} {summary.count === 1 ? "entry" : "entries"} stored locally as exact cents. No bank links or investment advice.
          </T>
          {summary.byCategory.length > 0 ? (
            <View style={{ gap: 8, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
              {summary.byCategory.map((row) => (
                <View key={row.category} className="flex-row items-center justify-between">
                  <T size={15}>{row.category}</T>
                  <T size={15} weight="600" tabular>
                    {formatCents(row.cents)}
                  </T>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* Add spending */}
        <View style={cardStyle}>
          <T size={22} display style={{ color: burnt }}>
            Add spending
          </T>
          <View className="flex-row" style={{ gap: 8 }}>
            <TextInput
              accessibilityLabel="Amount"
              value={amountInput}
              onChangeText={setAmountInput}
              keyboardType="decimal-pad"
              placeholder="Amount (e.g. 12.50)"
              placeholderTextColor={c.mutedForeground}
              style={[inputStyle, { flex: 1 }]}
            />
            <TextInput
              accessibilityLabel="Date YYYY-MM-DD"
              value={dateInput}
              onChangeText={setDateInput}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={c.mutedForeground}
              style={[inputStyle, { width: 132 }]}
            />
          </View>
          <View className="flex-row flex-wrap" style={{ gap: 6 }}>
            {SPENDING_CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <Pressable
                  key={cat}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setCategory(cat)}
                  style={{
                    minHeight: 38,
                    paddingHorizontal: 12,
                    borderRadius: 999,
                    justifyContent: "center",
                    backgroundColor: selected ? c.primary : c.secondary,
                  }}
                >
                  <T size={13} weight={selected ? "600" : "400"} tone={selected ? "onPrimary" : "default"}>
                    {cat}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            accessibilityLabel="Optional note"
            value={noteInput}
            onChangeText={setNoteInput}
            placeholder="Optional note"
            placeholderTextColor={c.mutedForeground}
            style={inputStyle}
          />
          {spendError ? (
            <T size={14} tone="destructive">
              {spendError}
            </T>
          ) : null}
          <PrimaryButton label="Save spending" icon="plus" onPress={submitSpending} />
        </View>

        {/* Single savings goal */}
        <View style={cardStyle}>
          <T size={22} display style={{ color: burnt }}>
            Savings goal
          </T>
          {goal ? (
            <View style={{ gap: 8 }}>
              <Meter
                label={goal.name}
                value={goal.savedCents}
                max={Math.max(1, goal.targetCents)}
                valueText={`${formatCents(goal.savedCents)} / ${formatCents(goal.targetCents)}`}
              />
              <T size={14} tone="muted">
                {progress.percent}% saved · {formatCents(progress.remainingCents)} remaining
              </T>
            </View>
          ) : (
            <T size={14} tone="muted">
              Track one focused savings goal at a time.
            </T>
          )}
          <TextInput
            accessibilityLabel="Savings goal name"
            value={goalName}
            onChangeText={setGoalName}
            placeholder="Goal name (e.g. Emergency cushion)"
            placeholderTextColor={c.mutedForeground}
            style={inputStyle}
          />
          <View className="flex-row" style={{ gap: 8 }}>
            <TextInput
              accessibilityLabel="Target amount"
              value={targetInput}
              onChangeText={setTargetInput}
              keyboardType="decimal-pad"
              placeholder="Target (e.g. 500)"
              placeholderTextColor={c.mutedForeground}
              style={[inputStyle, { flex: 1 }]}
            />
            <TextInput
              accessibilityLabel="Amount saved"
              value={savedInput}
              onChangeText={setSavedInput}
              keyboardType="decimal-pad"
              placeholder="Saved (e.g. 120)"
              placeholderTextColor={c.mutedForeground}
              style={[inputStyle, { flex: 1 }]}
            />
          </View>
          {goalError ? (
            <T size={14} tone="destructive">
              {goalError}
            </T>
          ) : null}
          <QuietButton label={goal ? "Update savings goal" : "Set savings goal"} icon="checkmark" onPress={submitGoal} />
          {goal ? (
            <Pressable
              onPress={() => {
                clearSavingsGoal();
                setGoalName("");
                setTargetInput("");
                setSavedInput("");
              }}
              className="min-h-[36px] justify-center"
            >
              <T size={14} tone="muted">
                Clear savings goal
              </T>
            </Pressable>
          ) : null}
        </View>

        {/* Recent entries */}
        {entries.length > 0 ? (
          <View style={cardStyle}>
            <T size={20} display style={{ color: burnt }}>
              Recent spending
            </T>
            {entries.slice(0, 12).map((entry) => (
              <View
                key={entry.id}
                style={{
                  borderTopWidth: 1,
                  borderColor: c.border,
                  paddingTop: 10,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <T size={16} weight="600" tabular>
                    {formatCents(entry.amountCents)} · {entry.category}
                  </T>
                  <T size={13} tone="muted">
                    {entry.date}
                    {entry.note ? ` · ${entry.note}` : ""}
                  </T>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete spending entry"
                  onPress={() => confirmDeleteSpending(entry.id)}
                  className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
                >
                  <SymbolView {...symbolProps("trash")} size={16} tintColor={c.destructive} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

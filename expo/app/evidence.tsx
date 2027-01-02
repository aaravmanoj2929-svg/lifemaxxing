import * as WebBrowser from "expo-web-browser";

import { Group, Row } from "@/components/parts";
import { Block, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { sources } from "@/lib/domains";

export default function Evidence() {
  return (
    <Screen>
      <T size={28} display accessibilityRole="header">Build a better life, one meaningful action at a time.</T>
      <T tone="muted" style={{ marginTop: 8 }}>You decide what better means. Nothing here is mandatory, and rest counts as progress.</T>

      <Block title="How suggestions are chosen">
        <T>Your daily plan follows simple on-device rules, not an AI model. An activity ranks higher when it is in an area you chose, matches the level you set, fits your time and effort sliders, suits what motivates you, and has not been done in the last day.</T>
        <T>For learning and practice areas, something you did three or more days ago is nudged back up, because spaced practice works better than cramming.</T>
        <T>Every suggestion says why it is there. You can replace it, hide it for good, or ignore it. Your goals never change unless you change them.</T>
      </Block>

      <Block title="Optional AI and camera tools">
        <T>AI tools in the Tools tab are optional and ask for your consent before the first live request. Only the text you type or the single photo you take or choose right then is sent — never your photo library, GPS routes, reflections, health logs, or money records.</T>
        <T>Photos are shrunk on your phone in memory before sending, never added to your gallery, and cleared as soon as you remove them or close the tool. Prompts are not logged, and every suggestion stays editable until you approve it.</T>
      </Block>

      <Block title="XP, levels and streaks">
        <T>XP comes only from finishing a step: longer and more demanding ones earn more. Opening the app earns nothing.</T>
        <T>A streak counts your active days and treats up to the number of rest days you choose as part of it. A longer gap starts a new streak and removes nothing. There is no overall life score.</T>
      </Block>

      <Block title="Care">
        <T>LifeMaxxing does not diagnose or treat any condition, and offers no diets, supplement plans or personalised financial advice. If something feels serious, please talk to a qualified professional or a trusted adult.</T>
      </Block>

      <Block title="Your data">
        <T>Your plan, progress, logs, checklists, and GPS routes stay on this phone by default. Signing in is optional and is only needed to run live AI suggestions. GPS routes stay off CSV and JSON exports unless you choose to include them.</T>
      </Block>

      <Block title="On your phone">
        <T>The tab bar, switches and sheets are the phone's own, so on iPhone they use Apple's Liquid Glass where the system has it, and on Android they follow Material design. Small taps of haptic feedback happen on a phone only.</T>
      </Block>

      <Block title="Evidence behind the activities">
        <Group>
          {Object.entries(sources).map(([id, s]) => (
            <Row key={id} title={s.title} detail={s.by} onPress={() => WebBrowser.openBrowserAsync(s.url)} />
          ))}
        </Group>
      </Block>
    </Screen>
  );
}

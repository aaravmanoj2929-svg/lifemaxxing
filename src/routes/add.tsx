import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import {
  Chip,
  PageHeader,
  PrimaryButton,
  SegmentedControl,
  SliderField,
} from "@/components/lifemaxxing/primitives";
import { domains as allDomains } from "@/lib/domains";
import { addCustomActivity, domainOf, useProfile } from "@/lib/store";

export const Route = createFileRoute("/add")({
  component: AddActivityPage,
});

function AddActivityPage() {
  const navigate = useNavigate();
  const p = useProfile();
  const choices = p.prefs.domains.length ? p.prefs.domains : allDomains.map((d) => d.id);
  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState(p.prefs.primary || choices[0] || "growth");
  const [minutes, setMinutes] = useState(15);
  const [effort, setEffort] = useState<"1" | "2" | "3">("1");

  return (
    <div className="space-y-6">
      <PageHeader backTo="/" title="Add your own" />

      <div className="space-y-5 rounded-[20px] border border-border bg-card p-5">
        <div className="space-y-2">
          <label htmlFor="add-title" className="text-sm font-medium text-muted-foreground">
            What will you do?
          </label>
          <input
            id="add-title"
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Call grandma, practise scales, tidy the bike"
            className="w-full rounded-xl bg-secondary px-4 py-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>

        <div className="space-y-2">
          <span className="text-sm font-medium text-muted-foreground">Area</span>
          <div className="flex flex-wrap gap-2">
            {choices.map((id) => (
              <Chip
                key={id}
                label={domainOf(p, id).short}
                selected={domain === id}
                onClick={() => setDomain(id)}
              />
            ))}
          </div>
        </div>

        <SliderField
          label="How long"
          value={minutes}
          min={5}
          max={90}
          step={5}
          format={(v) => `${v} min`}
          onChange={setMinutes}
        />

        <div className="space-y-2">
          <span className="text-sm font-medium text-muted-foreground">Effort</span>
          <SegmentedControl
            options={[
              { label: "Gentle", value: "1" },
              { label: "Moderate", value: "2" },
              { label: "Demanding", value: "3" },
            ]}
            value={effort}
            onChange={setEffort}
          />
        </div>

        <PrimaryButton
          label="Add to today"
          disabled={!title.trim()}
          onClick={() => {
            const a = addCustomActivity({
              title,
              domain: domain || choices[0] || "growth",
              minutes,
              effort: Number(effort) as 1 | 2 | 3,
            });
            toast(`${a.title} added to today`);
            navigate({ to: "/" });
          }}
        />
      </div>
    </div>
  );
}

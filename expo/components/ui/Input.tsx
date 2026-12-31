import type { Ref } from "react";
import { TextInput, type TextInputInstance, type TextInputProps } from "react-native";

import { radius } from "@/lib/radius";
import { cn } from "@/lib/utils";

interface InputProps extends TextInputProps {
  className?: string;
  ref?: Ref<TextInputInstance>;
}

export function Input({ className, ref, ...props }: InputProps) {
  return (
    <TextInput
      ref={ref}
      className={cn(
        "min-h-[44px] rounded-control bg-input px-4 py-3 text-base text-foreground placeholder:text-muted-foreground",
        className,
      )}
      {...props}
      style={[{ borderRadius: radius.control }, props.style]}
    />
  );
}

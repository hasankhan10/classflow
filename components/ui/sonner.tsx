"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "light" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position="top-right"
      offset={64}
      toastOptions={{
        classNames: {
          toast:
            "group toast bg-surface text-foreground border border-border shadow-popover rounded-lg font-sans text-xs",
          title: "font-semibold text-foreground",
          description: "text-muted-foreground",
          actionButton:
            "bg-brand text-brand-foreground rounded-md px-2.5 py-1 text-xs font-medium",
          cancelButton:
            "bg-muted text-muted-foreground rounded-md px-2.5 py-1 text-xs font-medium",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };

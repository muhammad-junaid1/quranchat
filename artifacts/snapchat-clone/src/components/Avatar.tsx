import { cn } from "@/lib/utils";
import type { ApiUser } from "@/lib/api";

interface AvatarProps {
  user?: ApiUser | null;
  name?: string;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  showOnline?: boolean;
  isOnline?: boolean;
}

const sizes = {
  xs: "w-6 h-6 text-[9px]",
  sm: "w-8 h-8 text-[11px]",
  md: "w-10 h-10 text-sm",
  lg: "w-12 h-12 text-base",
  xl: "w-16 h-16 text-xl",
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export default function Avatar({ user, name, color, size = "md", className, showOnline, isOnline }: AvatarProps) {
  const displayName = user?.name ?? name ?? "?";
  const bgColor = color ?? user?.colorTheme ?? "#666";
  const initials = getInitials(displayName);
  const online = isOnline ?? user?.isOnline ?? false;

  return (
    <div className={cn("relative flex-shrink-0", className)}>
      <div
        className={cn(
          "rounded-full flex items-center justify-center font-bold text-white select-none",
          sizes[size]
        )}
        style={{ backgroundColor: bgColor }}
      >
        {initials}
      </div>
      {showOnline && online && (
        <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-background" />
      )}
    </div>
  );
}

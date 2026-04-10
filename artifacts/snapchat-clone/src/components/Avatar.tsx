import { cn, generateAvatarColor, getInitials } from "@/lib/utils";
import type { User } from "@/lib/store";

interface AvatarProps {
  user?: User;
  name?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  showOnline?: boolean;
}

const sizes = {
  xs: "w-6 h-6 text-[9px]",
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-12 h-12 text-base",
  xl: "w-16 h-16 text-xl",
};

export default function Avatar({ user, name, size = "md", className, showOnline }: AvatarProps) {
  const displayName = user?.name ?? name ?? "?";
  const seed = user?.id ?? displayName;
  const color = user?.bitmoji ?? generateAvatarColor(seed);
  const initials = getInitials(displayName);

  return (
    <div className={cn("relative flex-shrink-0", className)}>
      <div
        className={cn(
          "rounded-full flex items-center justify-center font-bold text-white select-none",
          sizes[size]
        )}
        style={{ backgroundColor: color }}
      >
        {initials}
      </div>
      {showOnline && user?.isOnline && (
        <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-background" />
      )}
    </div>
  );
}

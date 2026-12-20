import { cn } from "~/lib/utils";

interface SkeletonProps {
  className?: string;
  height?: number | string;
  width?: number | string;
  radius?: string;
  variant?: "text" | "circle" | "avatar" | "chart";
}

export function Skeleton({
  className,
  height,
  width,
  radius = "rounded-xl",
  variant = "text",
}: SkeletonProps) {
  const base = "animate-pulse bg-neutral-800 border border-neutral-700";

  const v = {
    text: { h: height ?? "h-6", w: width ?? "w-full" },
    circle: { h: height ?? "h-12 w-12", w: "shrink-0", r: "rounded-full" },
    avatar: { h: height ?? "h-10 w-10", w: "shrink-0", r: "rounded-full" },
    chart: { h: height ?? "h-[2532px] w-[1170px]", w: "w-full shrink-0", r: "rounded-[2rem]" },
  }[variant];

  return (
    <div
      className={cn(
        base,
        v.r ?? radius,
        className,
        height ? `h-[${typeof height === "number" ? height + "px" : height}]` : v.h,
        width ? `w-[${typeof width === "number" ? width + "px" : width}]` : v.w,
      )}
    />
  );
}

export default Skeleton;

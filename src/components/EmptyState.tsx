import { cn } from "~/lib/utils";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 p-8 sm:p-12 text-center",
        className,
      )}
    >
      {icon && <div className="mb-2 text-gold/50">{icon}</div>}
      <h3 className="text-lg font-semibold text-bone">{title}</h3>
      {description && (
        <p className="text-mute/70 text-sm sm:text-base max-w-xs leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export default EmptyState;

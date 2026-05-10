interface Props {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function EmptyState({ message, actionLabel, onAction }: Props) {
  return (
    <div className="text-center py-12 px-4 border border-dashed border-neutral-300 dark:border-neutral-700 rounded">
      <p className="text-neutral-500 dark:text-neutral-400 mb-3">{message}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="px-3 py-1.5 rounded bg-runway-green text-white text-sm"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

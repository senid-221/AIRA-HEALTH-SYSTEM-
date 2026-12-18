import { cn } from '@/src/lib/utils';
import type { AssistantProfile } from '@/src/data/assistants';

interface AssistantAvatarProps {
  assistant: AssistantProfile;
  size?: number;
  className?: string;
}

/** Round avatar for an assistant: photo when available, gradient icon otherwise. */
export function AssistantAvatar({ assistant, size = 44, className }: AssistantAvatarProps) {
  const style = { width: size, height: size };

  if (assistant.avatarUrl) {
    return (
      <img
        src={assistant.avatarUrl}
        alt=""
        aria-hidden="true"
        style={style}
        className={cn('rounded-2xl object-cover shrink-0', className)}
      />
    );
  }

  const Icon = assistant.icon;
  return (
    <span
      aria-hidden="true"
      style={style}
      className={cn(
        'rounded-2xl bg-gradient-to-br flex items-center justify-center text-white shrink-0',
        assistant.accent,
        className,
      )}
    >
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  );
}

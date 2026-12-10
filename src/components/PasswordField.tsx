import { useI18n } from "@/lib/i18n";
import type { StringKey } from "@/lib/strings";
import { Icon } from "./Icon";

/**
 * A password input with an eye button that shows what was typed. The eye sits
 * inside the field's right edge as a 44px tap target; the field keeps room for
 * it so long passwords never run underneath.
 */
export function PasswordField({
  id,
  label,
  value,
  onChange,
  visible,
  onToggle,
  autoComplete,
  autoFocus,
  describedBy,
}: {
  id: string;
  label: StringKey;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  autoComplete: "current-password" | "new-password";
  autoFocus?: boolean;
  describedBy?: string;
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-sm">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {t(label)}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={8}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={describedBy}
          className="box-control h-cta w-full pl-md pr-2xl text-base"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={visible}
          aria-label={t(visible ? "passwordHide" : "passwordShow")}
          title={t(visible ? "passwordHide" : "passwordShow")}
          className="absolute inset-y-0 right-0 flex w-2xl items-center justify-center rounded-(--radius-control) text-muted transition-colors duration-150 hover:text-ink"
        >
          <Icon name={visible ? "eyeOff" : "eye"} size={20} />
        </button>
      </div>
    </div>
  );
}

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

export function Password({
  confirm = false,
  login = false,
}: {
  confirm?: boolean;
  login?: boolean;
}) {
  const [visible, setVisible] = useState(false),
    [value, setValue] = useState("");
  const id = confirm ? "confirmation" : "password";
  const label = confirm ? "Confirm password" : "Password";
  const score = value.length < 12 ? 0 : value.length >= 16 ? 2 : 1;
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="secret">
        <input
          required
          id={id}
          placeholder={
            login
              ? "Enter your password"
              : confirm
                ? "Repeat password"
                : "At least 12 characters"
          }
          name={confirm ? "confirmPassword" : "password"}
          type={visible ? "text" : "password"}
          autoComplete={login ? "current-password" : "new-password"}
          minLength={login ? 1 : 12}
          maxLength={72}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          type="button"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {!login && !confirm && (
        <small className="strength" data-strength={score} aria-live="polite">
          <i aria-hidden="true" />
          {
            [
              "Try a unique passphrase.",
              "Minimum length met. A longer phrase is stronger.",
              "Good length. Use a unique passphrase.",
            ][score]
          }
        </small>
      )}
    </div>
  );
}
export function Details({
  user,
}: {
  user?: {
    fullName: string;
    department: string;
    branch: string;
    graduationYear?: number;
  };
}) {
  return (
    <>
      <label>
        Full name
        <input
          required
          name="fullName"
          autoFocus
          maxLength={100}
          autoComplete="name"
          defaultValue={user?.fullName}
        />
      </label>
      <label>
        Department
        <input
          required
          name="department"
          maxLength={80}
          defaultValue={user?.department}
        />
      </label>
      <div className="pair">
        <label>
          Branch
          <input
            required
            name="branch"
            maxLength={80}
            defaultValue={user?.branch}
          />
        </label>
        <label>
          Graduation year
          <input
            required
            type="number"
            name="graduationYear"
            min={2000}
            max={2200}
            defaultValue={user?.graduationYear}
          />
        </label>
      </div>
    </>
  );
}

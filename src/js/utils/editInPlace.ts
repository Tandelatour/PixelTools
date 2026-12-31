/**
 * Put a text field in place of an element, to rename what it shows. Enter or
 * leaving the field keeps the new name, Escape or an empty name the old one.
 */
export const editInPlace = function (
  element: HTMLElement,
  value: string,
  onChange: (value: string) => void
): void {
  if (element.hidden) {
    return;
  }
  const input = document.createElement("input");
  input.type = "text";
  input.className = "edit-in-place";
  input.value = value;
  input.autocomplete = "off";
  element.hidden = true;
  element.after(input);

  let isDone = false;
  const finish = (keep: boolean) => {
    if (isDone) {
      return;
    }
    isDone = true;
    const name = input.value.trim();
    input.remove();
    element.hidden = false;
    if (keep && name && name !== value) {
      onChange(name);
    }
  };
  input.addEventListener("keydown", (evt) => {
    // The shortcuts of the editor must not hear what is typed.
    evt.stopPropagation();
    if (evt.key === "Enter") {
      finish(true);
    } else if (evt.key === "Escape") {
      finish(false);
    }
  });
  input.addEventListener("click", (evt) => evt.stopPropagation());
  input.addEventListener("blur", () => finish(true));
  input.focus();
  input.select();
};

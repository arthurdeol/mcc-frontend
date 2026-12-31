import { useRef } from "react";
import { Action } from "./styles";

/**
 * Changes a picture (name: which one) for one of this computer; once changed, also goes back to
 * the usual one. Locked while the slides are on the projector, so a wrong click changes nothing there.
 */
export default function PictureButton({ name, chosen, locked, onFile, onReset }) {
  const input = useRef(null);
  const lock = { disabled: locked, title: locked ? "Close the slides to change it" : undefined };
  return (
    <>
      <Action type="button" {...lock} onClick={() => input.current.click()}>Change {name}</Action>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={`File of the ${name}`}
        onChange={(event) => {
          const [file] = event.target.files;
          event.target.value = ""; // so the same picture can be chosen again
          if (file) onFile(file);
        }}
      />
      {chosen && (
        <Action type="button" {...lock} onClick={onReset}>Reset {name}</Action>
      )}
    </>
  );
}

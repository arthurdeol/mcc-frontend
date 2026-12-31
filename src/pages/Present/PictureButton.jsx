import { useRef } from "react";
import { Action } from "./styles";

/** Chooses a picture of this computer; once there is one, also goes back to the usual one. */
export default function PictureButton({ name, chosen, onFile, onReset }) {
  const input = useRef(null);
  return (
    <>
      <Action type="button" onClick={() => input.current.click()}>{name}</Action>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={`${name} file`}
        onChange={(event) => {
          const [file] = event.target.files;
          event.target.value = ""; // so the same picture can be chosen again
          if (file) onFile(file);
        }}
      />
      {chosen && (
        <Action type="button" onClick={onReset}>Reset {name.toLowerCase()}</Action>
      )}
    </>
  );
}

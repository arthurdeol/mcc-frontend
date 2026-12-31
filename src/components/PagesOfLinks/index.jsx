import { Fragment, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { nativeApp, pageOfLink } from "../../services/nativeApp";

/** In the iPhone app, a link of a song or of a list opens its page, new even if one is already open. */
export default function PagesOfLinks({ children }) {
  const navigate = useNavigate();
  const [opened, setOpened] = useState(0);
  useEffect(
    () =>
      nativeApp()?.onLink((url) => {
        const page = pageOfLink(url);
        if (!page) return;
        navigate(page);
        setOpened((count) => count + 1);
      }),
    [navigate]
  );
  return <Fragment key={opened}>{children}</Fragment>;
}

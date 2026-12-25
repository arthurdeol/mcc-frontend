import React from "react";
import RoutesApp from "./routes";
import DevSiteBadge from "./components/DevSiteBadge";
import "./styles/global.css";

function App() {
  return (
    <>
      <RoutesApp />
      <DevSiteBadge />
    </>
  );
}

export default App;

import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/cairo";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/source-sans-3";
import "./styles/tokens.css";
import "./styles/global.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Missing #root mount element.");
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

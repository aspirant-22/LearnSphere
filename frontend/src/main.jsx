/**
 * @AUTHOR: Garima Mittal
 * @FILE: main.jsx
 * @RESPONSIBILITY: Bootstraps the React 18 root and loads global Tailwind styles for LearnSphere.
 * @DEPENDENCIES: react, react-dom/client, App, index.css
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AppProvider } from "./state/app";
import { PhotoProvider } from "./state/photo";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProvider>
      <PhotoProvider>
        <App />
      </PhotoProvider>
    </AppProvider>
  </StrictMode>
);

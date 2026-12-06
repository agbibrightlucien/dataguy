import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import "./index.css";
import App from "./App.jsx";
import { registerServiceWorker } from "./utils/pushNotifications";
import { initPwaInstallListener } from "./utils/pwaInstall";

registerServiceWorker();
initPwaInstallListener();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);

import React from "react";
import ReactDOM from "react-dom/client";
import { init } from "@neutralinojs/lib";
import App from "./App";
import { isNeutralinoApp } from "./lib/neutralino";
import { startWheelController } from "./lib/wheelController";
import "./App.css";

// The wheel sits under the cursor while a file is dragged over it. Swallow the
// browser's own drop handling so WebView2 never tries to open/navigate to the file.
for (const type of ["dragenter", "dragover", "drop"] as const) {
  window.addEventListener(type, (e) => {
    e.preventDefault();
    if (e instanceof DragEvent && e.dataTransfer) e.dataTransfer.dropEffect = "none";
  });
}

async function bootstrap() {
  if (isNeutralinoApp()) {
    await init();
    await startWheelController();
  }

  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void bootstrap();
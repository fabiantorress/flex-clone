import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { loadConfig } from "./config/config";
import { createExtensions } from "./core/extensions";
import "@fontsource-variable/inter";
import "./index.css";
import { callCentreModule } from "./modules/callcentre";
import { applyTheme } from "./theme/applyTheme";
import { applyThemeMode, readThemeMode } from "./theme/mode";

applyThemeMode(readThemeMode());
const root = createRoot(document.getElementById("root")!);

try {
  const config = await loadConfig();
  applyTheme(config);
  const extensions = createExtensions([callCentreModule]);
  root.render(
    <StrictMode>
      <App config={config} extensions={extensions} />
    </StrictMode>,
  );
} catch (error) {
  root.render(
    <div style={{ padding: 32, fontFamily: "system-ui" }}>
      <h1 style={{ fontSize: 18 }}>La app no está configurada</h1>
      <p>{(error as Error).message}</p>
    </div>,
  );
}

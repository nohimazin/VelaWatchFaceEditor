import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "misans/lib/Latin/MiSansLatinVF.min.css";
import "misans/lib/Normal/MiSansVF.min.css";
import "misans/lib/TC/MiSansTCVF.min.css";
import "@fontsource/noto-sans/index.css";
import { App } from "./App";
import { initializeI18n } from "./i18n";
import { useEditorStore } from "./store/editorStore";
import "./styles.css";

async function bootstrap(): Promise<void> {
  await initializeI18n();
  // 言語初期化前に生成された空プロジェクトの既定名を、確定した言語で作り直す。
  useEditorStore.getState().resetProject();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();

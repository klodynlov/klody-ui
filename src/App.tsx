import { Studio } from "./components/studio/Studio";
import { MusicWorkspace } from "./components/music/MusicWorkspace";
import "./index.css";
import { useCallback, useEffect, useState } from "react";
import { useAgent } from "./hooks/useAgent";
import { Header } from "./components/Header";
import { Sidebar } from "./components/Sidebar";
import { ChatPanel } from "./components/ChatPanel";
import { InputBar } from "./components/InputBar";
import { ProposalCards } from "./components/ProposalCards";
import { SettingsPanel } from "./components/SettingsPanel";
import { BackendBanner } from "./components/BackendBanner";
import { useBackendSelfHeal } from "./hooks/useBackendSelfHeal";
import { colors } from "./theme";

type SidebarTab = "sessions" | "memory" | "project";

// Reconnexion WS : useAgent retente toutes les 3 s. Tant que la relance auto du
// backend (LaunchAgent com.klody.api : ThrottleInterval 30 s + reload MLX) peut
// encore aboutir, on n'affiche qu'un bandeau sobre « Reconnexion… ». Au-delà de
// ce seuil (~30 s de coupure continue), la relance auto a vraisemblablement
// échoué → on escalade vers le bandeau rouge avec la commande kickstart manuelle.
const RECONNECT_ESCALATE_ATTEMPTS = 10;

function AgentApp() {
  const {
    messages,
    status,
    reconnectAttempts,
    sessions,
    availableModels,
    memories,
    projectInfo,
    sendMessage,
    uploadImage,
    prepareCollaboration,
    changeModel,
    newSession,
    loadSession,
    deleteSession,
    renameSession,
    archiveSession,
    stopGeneration,
    respondApproval,
    respondQuestion,
    operationError,
    dismissOperationError,
    forgetMemory,
    addMemory,
    fetchSkills,
    notify,
  } = useAgent();

  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("sessions");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Auto-remédiation supervisée : passé le palier d'escalade, le cockpit relance
  // lui-même l'API (action réversible) au lieu de demander la commande à l'humain.
  const heal = useBackendSelfHeal({
    connected: status.connected,
    reconnectAttempts,
    escalateAt: RECONNECT_ESCALATE_ATTEMPTS,
  });

  // Exécution des commandes "/" (famille Mémoire & projet) — actions
  // déterministes via REST/onglets, sans round-trip LLM.
  const handleCommand = useCallback(
    async (name: string, args: string) => {
      switch (name) {
        case "remember": {
          const t = args.trim();
          const sp = t.indexOf(" ");
          const content = sp >= 1 ? t.slice(sp + 1).trim() : "";
          if (sp < 1 || !content) {
            notify("⚠ Usage : /remember <clé> <fait…>");
            return;
          }
          const res = await addMemory(t.slice(0, sp), content);
          notify(res.ok ? `✓ ${res.message}` : `⚠ ${res.message}`);
          setSidebarTab("memory");
          break;
        }
        case "forget": {
          const key = args.trim();
          if (!key) {
            notify("⚠ Usage : /forget <clé>");
            return;
          }
          if (await forgetMemory(key)) notify(`✓ Oublié : ${key}`);
          setSidebarTab("memory");
          break;
        }
        case "skills": {
          const list = await fetchSkills();
          if (list.length === 0) {
            notify("Aucune compétence enregistrée.");
            break;
          }
          const lines = list
            .map(s => `- **${s.name}** (\`${s.slug}\`) — ${s.description}`)
            .join("\n");
          notify(`**${list.length} compétence(s) :**\n${lines}`);
          break;
        }
        case "project":
          setSidebarTab("project");
          break;
      }
    },
    [addMemory, forgetMemory, fetchSkills, notify],
  );

  // Cmd+K (Mac) / Ctrl+K → nouvelle session
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        newSession();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [newSession]);

  return (
    <div
      style={{
        height: "100dvh",
        display: "flex",
        flexDirection: "column",
        background: colors.bg,
        color: colors.text,
        overflow: "hidden",
      }}
    >
      <Header
        status={status}
        availableModels={availableModels}
        onModelChange={changeModel}
        onNewSession={newSession}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <button className="sidebar-toggle" aria-controls="app-sidebar" aria-expanded={sidebarOpen}
        onClick={() => setSidebarOpen(value => !value)}>{sidebarOpen ? "Fermer la navigation" : "Sessions, mémoire et projet"}</button>
      <div style={{ flex: 1, display: "flex", overflow: "hidden", position: "relative" }}>
        {sidebarOpen && <button className="sidebar-backdrop" aria-label="Fermer la navigation" onClick={() => setSidebarOpen(false)} />}
        <div id="app-sidebar" className={`app-sidebar${sidebarOpen ? " is-open" : ""}`}>
        <Sidebar
          sessions={sessions}
          currentSessionId={status.sessionId}
          memories={memories}
          projectInfo={{
            ...projectInfo,
            backend: status.backend,
            model: status.model,
            mcp_server_active: status.mcpServerActive,
          }}
          tab={sidebarTab}
          onTabChange={setSidebarTab}
          onLoad={id => { loadSession(id); setSidebarOpen(false); }}
          onDelete={deleteSession}
          onRename={renameSession}
          onArchive={archiveSession}
          onForget={forgetMemory}
        />
        </div>

        <main
          style={{
            minWidth: 0,
            flex: 1,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            background: colors.bg,
          }}
        >
          {!status.connected && (
            <BackendBanner
              escalated={reconnectAttempts >= RECONNECT_ESCALATE_ATTEMPTS}
              heal={heal}
            />
          )}

          {status.connected && <ProposalCards onAccept={sendMessage} />}

          {operationError && <div role="alert" className="operation-error">
            <span>{operationError}</span>
            <button onClick={dismissOperationError} aria-label="Masquer l'erreur">✕</button>
          </div>}

          <ChatPanel
            messages={messages}
            status={status}
            sessions={sessions}
            onSend={sendMessage}
            onLoad={loadSession}
            onApproval={respondApproval}
            onQuestion={respondQuestion}
          />
          <InputBar
            sessionId={status.sessionId}
            disabled={!status.connected}
            thinking={status.thinking || messages.some(m => m.questionState === "pending" || m.approvalState === "pending")}
            onPrepare={status.model === "auto" && messages.length === 0 &&
              availableModels.includes("Collaboration · Qwen + Nano") ? prepareCollaboration : undefined}
            onSend={sendMessage}
            onUploadImage={uploadImage}
            onStop={stopGeneration}
            onCommand={handleCommand}
          />
        </main>
      </div>

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

// The Studio owns its local engine; mounting it does not start agent reconnects.
export default function App() {
  const [route, setRoute] = useState(() => window.location.hash);
  useEffect(() => {
    const update = () => setRoute(window.location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route.startsWith("#music") ? <MusicWorkspace /> : route.startsWith("#studio") ? <Studio key={route} /> : <AgentApp />;
}

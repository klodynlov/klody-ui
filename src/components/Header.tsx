import type { AgentStatus } from "../hooks/useAgent";
import { alpha, colors, radii, shadows } from "../theme";
import { ThemeToggle } from "./ThemeToggle";

interface Props {
  status: AgentStatus;
  availableModels: string[];
  onModelChange: (m: string) => void;
  onNewSession: () => void;
  onOpenSettings: () => void;
}

// ── Status dot (vert/rouge selon connecté) ───────────────────────────────────

function StatusDot({ active, label, color = colors.success }: { active: boolean; label: string; color?: string }) {
  return (
    <div
      title={`${label} ${active ? "actif" : "hors ligne"}`}
      style={{ display: "flex", alignItems: "center", gap: "6px" }}
    >
      <div
        style={{
          width: "7px",
          height: "7px",
          borderRadius: radii.pill,
          background: active ? color : colors.textSoft,
          boxShadow: active ? `0 0 0 3px ${alpha(color, 13)}` : "none",
          transition: "all 0.15s",
        }}
      />
      <span style={{ color: colors.textMuted, fontSize: "11.5px" }}>{label}</span>
    </div>
  );
}

// Tronque un nom de modèle (ex: "mlx-community/Qwen3-Coder-30B-…") en truc lisible
function shortModel(model: string): string {
  if (!model) return "";
  // "auto" = mode routage automatique (le serveur choisit brain/coder par tâche).
  if (model === "auto") return "🔀 Auto";
  // Garde la partie après le dernier "/" puis tronque
  const last = model.split("/").pop() ?? model;
  return last.length > 32 ? last.slice(0, 32) + "…" : last;
}

// Jauge de contexte : tokens utilisés / fenêtre du modèle (couleur selon remplissage).
function ContextGauge({ used, window: win }: { used: number; window: number }) {
  const pct = Math.min(100, Math.round((used / win) * 100));
  const tone = pct < 60 ? colors.success : pct < 85 ? colors.warning : colors.danger;
  const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`);
  return (
    <div
      title={`Contexte : ${used.toLocaleString("fr-FR")} / ${win.toLocaleString("fr-FR")} tokens (${pct}%)`}
      style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", color: colors.textMuted, flexShrink: 0 }}
    >
      <span style={{ fontFamily: "var(--font-mono)" }}>{k(used)}/{k(win)}</span>
      <div className="header-gauge-bar" style={{ width: "46px", height: "5px", borderRadius: radii.pill, background: colors.bgMuted, overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: tone, transition: "width 0.3s, background 0.3s" }} />
      </div>
    </div>
  );
}

export function Header({ status, availableModels, onModelChange, onNewSession, onOpenSettings }: Props) {
  return (
    <header
      className="app-header"
      style={{
        background: colors.bg,
        borderBottom: `1px solid ${colors.border}`,
        boxShadow: shadows.sm,
        padding: "0 24px",
        height: "52px",
        display: "flex",
        alignItems: "center",
        gap: "20px",
        flexShrink: 0,
      }}
    >
      {/* Wordmark — plus discret */}
      <div style={{ display: "flex", alignItems: "baseline", gap: "6px", flexShrink: 0 }}>
        <span
          style={{
            fontSize: "17px",
            fontWeight: 400,
            letterSpacing: "0.12em",
            color: colors.text,
            fontFamily: "Georgia, 'Times New Roman', serif",
          }}
        >
          Klody
        </span>
        <span
          style={{
            fontSize: "9px",
            color: colors.textSoft,
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            fontWeight: 500,
          }}
        >
          AI
        </span>
      </div>

      <a href="#music" style={{ color: colors.primary, fontSize: "12px", textDecoration: "none", padding: "6px 10px", border: `1px solid ${colors.border}`, borderRadius: radii.md, flexShrink: 0 }}>♫ Atelier musique</a>
      <a href="#studio" style={{ color: colors.primary, fontSize: "12px", textDecoration: "none", padding: "6px 10px", border: `1px solid ${colors.border}`, borderRadius: radii.md }}>✳ Studio des modèles</a>

      <div className="header-spacer" style={{ flex: 1 }} />

      <StatusDot active={status.ollama || (status.backend === "mlx")}
                 label={status.backend === "mlx" ? "MLX" : "Ollama"}
                 color={status.backend === "mlx" ? colors.primary : colors.success} />
      <StatusDot active={status.libraryBrain} label="📚 LibraryBrain" color={colors.accentViolet} />

      {/* Sélecteur de thème clair / auto / sombre */}
      <ThemeToggle />

      {/* Paramètres (réglages moteur à chaud) */}
      <button
        onClick={onOpenSettings}
        title="Paramètres"
        style={{ background: "transparent", border: `1px solid ${colors.border}`, color: colors.textMuted, fontSize: "14px", width: "30px", height: "30px", borderRadius: radii.md, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.15s", flexShrink: 0, fontFamily: "inherit" }}
        onMouseEnter={(e) => { const t = e.currentTarget as HTMLButtonElement; t.style.color = colors.primary; t.style.borderColor = colors.primary; }}
        onMouseLeave={(e) => { const t = e.currentTarget as HTMLButtonElement; t.style.color = colors.textMuted; t.style.borderColor = colors.border; }}
      >
        ⚙
      </button>

      {/* Model selector — Bootstrap-like select compact */}
      {availableModels.length >= 1 ? (
        <select
          aria-label="Modèle d'IA"
          value={status.model || "auto"}
          onChange={(e) => onModelChange(e.target.value)}
          title={
            (status.model || "auto") === "auto"
              ? "Auto : Klody choisit brain/coder selon la tâche. Choisir un modèle l'épingle."
              : `Épinglé : ${status.model}`
          }
          style={{
            background: colors.bgAlt,
            border: `1px solid ${colors.border}`,
            color: colors.text,
            fontSize: "11.5px",
            padding: "5px 10px",
            borderRadius: radii.md,
            cursor: "pointer",
            fontFamily: "inherit",
            fontWeight: 500,
            maxWidth: "260px",
          }}
        >
          {["auto", ...availableModels.filter((m) => m !== "auto")].map((m) => (
            <option key={m} value={m}>{shortModel(m)}</option>
          ))}
        </select>
      ) : (
        <span
          title={status.model}
          style={{
            color: colors.textMuted,
            fontSize: "11.5px",
            background: colors.bgAlt,
            padding: "4px 10px",
            borderRadius: radii.md,
            border: `1px solid ${colors.border}`,
          }}
        >
          {shortModel(status.model)}
        </span>
      )}

      {/* Session compteur (sans hex) */}
      {status.messageCount > 0 && (
        <span className="header-count" style={{ color: colors.textMuted, fontSize: "11.5px" }}>
          {status.messageCount} {status.messageCount === 1 ? "message" : "messages"}
        </span>
      )}

      {/* Jauge de contexte (tokens réels du dernier échange) */}
      {!!status.contextTokens && !!status.contextWindow && (
        <ContextGauge used={status.contextTokens} window={status.contextWindow} />
      )}

      {/* New session — primary button compact */}
      <button
        onClick={onNewSession}
        style={{
          background: colors.primary,
          border: "none",
          color: colors.textInvert,
          fontSize: "12px",
          fontWeight: 500,
          padding: "7px 14px",
          borderRadius: radii.md,
          cursor: "pointer",
          transition: "background 0.15s",
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = colors.primaryHover;
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = colors.primary;
        }}
      >
        + Nouvelle
        <span className="header-shortcut" style={{ opacity: 0.7, fontSize: "10px" }}>⌘K</span>
      </button>

      {/* Connection dot */}
      <div
        title={status.connected ? "Connecté au backend" : "Backend déconnecté"}
        style={{
          width: "8px",
          height: "8px",
          borderRadius: radii.pill,
          background: status.connected ? colors.success : colors.danger,
          boxShadow: status.connected ? `0 0 0 3px ${alpha(colors.success, 13)}` : `0 0 0 3px ${alpha(colors.danger, 13)}`,
          transition: "all 0.15s",
        }}
      />
    </header>
  );
}

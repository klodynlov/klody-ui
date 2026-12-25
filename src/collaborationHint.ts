// Indice local pour préparer le premier modèle. Seul le serveur décide du routage à l'envoi.
export function suggestsCollaboration(draft: string): boolean {
  if (draft.length < 80 || draft.length > 1600 || draft.trimStart().startsWith("/") ||
      draft.includes("```")) return false;
  const text = draft.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (!/\b(?:sans (?:[^.!?;]{0,80} ni )?(?:(?:appeler|utiliser) (?:d['’]|les )?|aucun )?outils?|without (?:using )?(?:any )?tools?)\b/.test(text) ||
      !/\b(analyse[rz]?|compare[rz]?|evalue[rz]?|analyze|evaluate)\b/.test(text) ||
      /\b(code|script|python|sql|depot|medical|juridique|securite|security|preuve|proof)\b/.test(text)) return false;
  return [
    /\b(risques?|risks?|panne|failure)\b/,
    /\b(couts?|budget|cost|capacite|capacity|dimensionnement)\b/,
    /\b(contraintes|dependances|constraints|dependencies)\b/,
    /\b(strategie|plan|architecture|strategy|solution)\b/,
    /\b(validation|tests|verification|monitoring)\b/,
  ].filter(pattern => pattern.test(text)).length >= 3;
}

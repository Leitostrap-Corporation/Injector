window.APP = (() => {
  const THEMES = [
    { id: "theme-christmas-static", label: "Christmas Classic", vars: { "--bg-rgb": "11,16,14", "--bg2-rgb": "16,23,20", "--surface-rgb": "21,30,26", "--surface2-rgb": "28,40,35", "--bg3": "#0e1512", "--border": "rgba(239,68,68,0.18)", "--border2": "rgba(34,197,94,0.30)", "--fg": "#f8faf9", "--fg2": "#cfe0d7", "--fg3": "#8ca699", "--accent": "#ef4444", "--accent2": "#22c55e", "--accent-fg": "#ffffff", "--accent-bg": "rgba(239,68,68,0.18)", "--hover": "rgba(255,255,255,0.06)", "--active": "rgba(239,68,68,0.15)", "--fill-btn-bg": "#ef4444", "--fill-btn-fg": "#ffffff" } },
    { id: "theme-dark", label: "Dark", vars: { "--bg-rgb": "13,14,14", "--bg2-rgb": "16,17,17", "--surface-rgb": "19,20,20", "--surface2-rgb": "24,25,25", "--bg3": "#111212", "--border": "rgba(255,255,255,0.08)", "--border2": "rgba(255,255,255,0.13)", "--fg": "#ececee", "--fg2": "#b6b6b9", "--fg3": "#96969a", "--accent": "#d4d4d8", "--accent2": "#e4e4e6", "--accent-fg": "#0d1418", "--accent-bg": "rgba(212,212,216,0.10)", "--hover": "rgba(255,255,255,0.055)", "--active": "rgba(255,255,255,0.095)", "--fill-btn-bg": "rgba(255,255,255,0.92)", "--fill-btn-fg": "#0d1418" } },
    { id: "theme-light", label: "Light", light: true, vars: { "--bg-rgb": "247,247,247", "--bg2-rgb": "255,255,255", "--surface-rgb": "255,255,255", "--surface2-rgb": "242,242,242", "--bg3": "#eeeeee", "--border": "rgba(0,0,0,0.12)", "--border2": "rgba(0,0,0,0.20)", "--fg": "#000000", "--fg2": "#3f3f3f", "--fg3": "#777777", "--accent": "#000000", "--accent2": "#222222", "--accent-fg": "#ffffff", "--accent-bg": "rgba(0,0,0,0.10)", "--hover": "rgba(0,0,0,0.055)", "--active": "rgba(0,0,0,0.10)", "--fill-btn-bg": "rgba(0,0,0,0.90)", "--fill-btn-fg": "#ffffff" } },
    { id: "theme-obsidian", label: "Obsidian", vars: { "--bg-rgb": "6,6,8", "--bg2-rgb": "10,10,13", "--surface-rgb": "14,14,18", "--surface2-rgb": "20,20,26", "--bg3": "#08080b", "--border": "rgba(255,255,255,0.07)", "--border2": "rgba(255,255,255,0.14)", "--fg": "#f4f4f6", "--fg2": "#b8b8c2", "--fg3": "#787885", "--accent": "#a1a1aa", "--accent2": "#d4d4d8", "--accent-fg": "#09090b", "--accent-bg": "rgba(161,161,170,0.14)", "--hover": "rgba(255,255,255,0.05)", "--active": "rgba(255,255,255,0.09)", "--fill-btn-bg": "#f4f4f5", "--fill-btn-fg": "#09090b" } },
    { id: "theme-slate", label: "Slate", vars: { "--bg-rgb": "15,23,42", "--bg2-rgb": "20,30,54", "--surface-rgb": "26,38,66", "--surface2-rgb": "34,49,82", "--bg3": "#121c33", "--border": "rgba(148,163,184,0.15)", "--border2": "rgba(148,163,184,0.26)", "--fg": "#f8fafc", "--fg2": "#cbd5e1", "--fg3": "#94a3b8", "--accent": "#60a5fa", "--accent2": "#93c5fd", "--accent-fg": "#0f172a", "--accent-bg": "rgba(96,165,250,0.16)", "--hover": "rgba(148,163,184,0.08)", "--active": "rgba(148,163,184,0.15)", "--fill-btn-bg": "#60a5fa", "--fill-btn-fg": "#0f172a" } },
    { id: "theme-ocean", label: "Ocean", vars: { "--bg-rgb": "10,18,28", "--bg2-rgb": "14,24,37", "--surface-rgb": "19,32,48", "--surface2-rgb": "25,42,63", "--bg3": "#0f1c2b", "--border": "rgba(90,200,250,0.14)", "--border2": "rgba(90,200,250,0.26)", "--fg": "#e8f4fc", "--fg2": "#9ec5de", "--fg3": "#6c93ad", "--accent": "#5ac8fa", "--accent2": "#7dd3fc", "--accent-fg": "#08121c", "--accent-bg": "rgba(90,200,250,0.16)", "--hover": "rgba(90,200,250,0.08)", "--active": "rgba(90,200,250,0.15)", "--fill-btn-bg": "#5ac8fa", "--fill-btn-fg": "#08121c" } },
    { id: "theme-nord", label: "Nord", vars: { "--bg-rgb": "24,28,36", "--bg2-rgb": "30,35,45", "--surface-rgb": "36,42,54", "--surface2-rgb": "46,52,64", "--bg3": "#1c212b", "--border": "rgba(136,192,208,0.15)", "--border2": "rgba(136,192,208,0.26)", "--fg": "#eceff4", "--fg2": "#d8dee9", "--fg3": "#8896ab", "--accent": "#88c0d0", "--accent2": "#81a1c1", "--accent-fg": "#181c24", "--accent-bg": "rgba(136,192,208,0.16)", "--hover": "rgba(136,192,208,0.08)", "--active": "rgba(136,192,208,0.15)", "--fill-btn-bg": "#88c0d0", "--fill-btn-fg": "#181c24" } },
    { id: "theme-catppuccin", label: "Catppuccin", vars: { "--bg-rgb": "24,24,37", "--bg2-rgb": "30,30,46", "--surface-rgb": "38,38,58", "--surface2-rgb": "49,50,68", "--bg3": "#1b1b29", "--border": "rgba(203,166,247,0.15)", "--border2": "rgba(203,166,247,0.26)", "--fg": "#cdd6f4", "--fg2": "#bac2de", "--fg3": "#7f849c", "--accent": "#cba6f7", "--accent2": "#f5c2e7", "--accent-fg": "#181825", "--accent-bg": "rgba(203,166,247,0.17)", "--hover": "rgba(203,166,247,0.09)", "--active": "rgba(203,166,247,0.16)", "--fill-btn-bg": "#cba6f7", "--fill-btn-fg": "#181825" } },
    { id: "theme-dracula", label: "Dracula", vars: { "--bg-rgb": "22,22,30", "--bg2-rgb": "28,29,40", "--surface-rgb": "35,37,51", "--surface2-rgb": "44,47,64", "--bg3": "#1d1e2b", "--border": "rgba(189,147,249,0.16)", "--border2": "rgba(189,147,249,0.28)", "--fg": "#f8f8f2", "--fg2": "#c6c5d9", "--fg3": "#8c8ba6", "--accent": "#bd93f9", "--accent2": "#ff79c6", "--accent-fg": "#16161e", "--accent-bg": "rgba(189,147,249,0.16)", "--hover": "rgba(189,147,249,0.09)", "--active": "rgba(189,147,249,0.16)", "--fill-btn-bg": "#bd93f9", "--fill-btn-fg": "#16161e" } },
    { id: "theme-indigo", label: "Indigo", vars: { "--bg-rgb": "13,14,24", "--bg2-rgb": "18,20,34", "--surface-rgb": "26,29,48", "--surface2-rgb": "34,38,62", "--bg3": "#161829", "--border": "rgba(154,162,242,0.16)", "--border2": "rgba(154,162,242,0.26)", "--fg": "#e2e4fb", "--fg2": "#a8adde", "--fg3": "#7c81ad", "--accent": "#9aa2f2", "--accent2": "#b6bcf6", "--accent-fg": "#0d0e18", "--accent-bg": "rgba(154,162,242,0.17)", "--hover": "rgba(154,162,242,0.08)", "--active": "rgba(154,162,242,0.15)", "--fill-btn-bg": "#9aa2f2", "--fill-btn-fg": "#0d0e18" } },
    { id: "theme-midnight", label: "Midnight", vars: { "--bg-rgb": "9,11,20", "--bg2-rgb": "13,16,29", "--surface-rgb": "18,22,39", "--surface2-rgb": "24,30,52", "--bg3": "#0b0e1a", "--border": "rgba(99,102,241,0.16)", "--border2": "rgba(99,102,241,0.28)", "--fg": "#eef2ff", "--fg2": "#a5b4fc", "--fg3": "#6366f1", "--accent": "#818cf8", "--accent2": "#38bdf8", "--accent-fg": "#090b14", "--accent-bg": "rgba(129,140,248,0.17)", "--hover": "rgba(129,140,248,0.08)", "--active": "rgba(129,140,248,0.15)", "--fill-btn-bg": "#818cf8", "--fill-btn-fg": "#090b14" } },
    { id: "theme-lavender", label: "Lavender", vars: { "--bg-rgb": "20,16,28", "--bg2-rgb": "27,22,38", "--surface-rgb": "35,28,49", "--surface2-rgb": "44,36,61", "--bg3": "#171222", "--border": "rgba(216,180,254,0.15)", "--border2": "rgba(216,180,254,0.26)", "--fg": "#faf5ff", "--fg2": "#d8b4fe", "--fg3": "#9c7fb8", "--accent": "#d8b4fe", "--accent2": "#f0abfc", "--accent-fg": "#14101c", "--accent-bg": "rgba(216,180,254,0.16)", "--hover": "rgba(216,180,254,0.08)", "--active": "rgba(216,180,254,0.15)", "--fill-btn-bg": "#d8b4fe", "--fill-btn-fg": "#14101c" } },
    { id: "theme-emerald", label: "Emerald", vars: { "--bg-rgb": "10,20,16", "--bg2-rgb": "14,27,22", "--surface-rgb": "19,36,29", "--surface2-rgb": "25,47,38", "--bg3": "#10211a", "--border": "rgba(52,211,153,0.15)", "--border2": "rgba(52,211,153,0.26)", "--fg": "#e8faf2", "--fg2": "#9ad8bd", "--fg3": "#679c84", "--accent": "#34d399", "--accent2": "#6ee7b7", "--accent-fg": "#081711", "--accent-bg": "rgba(52,211,153,0.16)", "--hover": "rgba(52,211,153,0.08)", "--active": "rgba(52,211,153,0.15)", "--fill-btn-bg": "#34d399", "--fill-btn-fg": "#081711" } },
    { id: "theme-teal", label: "Teal", vars: { "--bg-rgb": "10,20,22", "--bg2-rgb": "14,28,31", "--surface-rgb": "19,37,41", "--surface2-rgb": "26,48,53", "--bg3": "#102226", "--border": "rgba(45,212,191,0.15)", "--border2": "rgba(45,212,191,0.26)", "--fg": "#e7faf8", "--fg2": "#99dad3", "--fg3": "#669d97", "--accent": "#2dd4bf", "--accent2": "#5eead4", "--accent-fg": "#081816", "--accent-bg": "rgba(45,212,191,0.16)", "--hover": "rgba(45,212,191,0.08)", "--active": "rgba(45,212,191,0.15)", "--fill-btn-bg": "#2dd4bf", "--fill-btn-fg": "#081816" } },
    { id: "theme-cyan", label: "Cyan", vars: { "--bg-rgb": "9,19,24", "--bg2-rgb": "13,26,33", "--surface-rgb": "18,35,44", "--surface2-rgb": "24,46,57", "--bg3": "#0f2029", "--border": "rgba(34,211,238,0.15)", "--border2": "rgba(34,211,238,0.26)", "--fg": "#e7f9fd", "--fg2": "#97d9e6", "--fg3": "#639ca8", "--accent": "#22d3ee", "--accent2": "#67e8f9", "--accent-fg": "#07181d", "--accent-bg": "rgba(34,211,238,0.16)", "--hover": "rgba(34,211,238,0.08)", "--active": "rgba(34,211,238,0.15)", "--fill-btn-bg": "#22d3ee", "--fill-btn-fg": "#07181d" } },
    { id: "theme-rose", label: "Rose", vars: { "--bg-rgb": "29,18,27", "--bg2-rgb": "37,24,34", "--surface-rgb": "51,35,48", "--surface2-rgb": "65,46,61", "--bg3": "#322432", "--border": "rgba(213,157,184,0.16)", "--border2": "rgba(213,157,184,0.26)", "--fg": "#f5e7ee", "--fg2": "#c4a4b6", "--fg3": "#967d8e", "--accent": "#e0a9c4", "--accent2": "#eabbd1", "--accent-fg": "#0d1418", "--accent-bg": "rgba(224,169,196,0.17)", "--hover": "rgba(216,154,185,0.08)", "--active": "rgba(216,154,185,0.15)", "--fill-btn-bg": "#e0a9c4", "--fill-btn-fg": "#0d1418" } },
    { id: "theme-sunset", label: "Sunset", vars: { "--bg-rgb": "30,21,14", "--bg2-rgb": "40,28,19", "--surface-rgb": "56,39,28", "--surface2-rgb": "72,51,39", "--bg3": "#36281d", "--border": "rgba(217,164,120,0.15)", "--border2": "rgba(217,164,120,0.25)", "--fg": "#f5e8dc", "--fg2": "#c4a996", "--fg3": "#947b6b", "--accent": "#e0b28d", "--accent2": "#eac1a4", "--accent-fg": "#0d1418", "--accent-bg": "rgba(224,178,141,0.17)", "--hover": "rgba(216,167,125,0.08)", "--active": "rgba(216,167,125,0.15)", "--fill-btn-bg": "#e0b28d", "--fill-btn-fg": "#0d1418" } },
    { id: "theme-amber", label: "Amber", vars: { "--bg-rgb": "24,17,8", "--bg2-rgb": "33,23,11", "--surface-rgb": "45,32,16", "--surface2-rgb": "58,42,21", "--bg3": "#2a1e0f", "--border": "rgba(251,191,36,0.16)", "--border2": "rgba(251,191,36,0.27)", "--fg": "#fdf6e4", "--fg2": "#d6be8a", "--fg3": "#9e895c", "--accent": "#fbbf24", "--accent2": "#fcd34d", "--accent-fg": "#181108", "--accent-bg": "rgba(251,191,36,0.16)", "--hover": "rgba(251,191,36,0.08)", "--active": "rgba(251,191,36,0.15)", "--fill-btn-bg": "#fbbf24", "--fill-btn-fg": "#181108" } },
    { id: "theme-monokai", label: "Monokai", vars: { "--bg-rgb": "28,28,24", "--bg2-rgb": "36,36,31", "--surface-rgb": "44,44,38", "--surface2-rgb": "54,54,47", "--bg3": "#20201c", "--border": "rgba(166,226,46,0.14)", "--border2": "rgba(249,38,114,0.24)", "--fg": "#f8f8f2", "--fg2": "#cfcfc2", "--fg3": "#88887b", "--accent": "#a6e22e", "--accent2": "#f92672", "--accent-fg": "#1c1c18", "--accent-bg": "rgba(166,226,46,0.16)", "--hover": "rgba(255,255,255,0.06)", "--active": "rgba(166,226,46,0.14)", "--fill-btn-bg": "#a6e22e", "--fill-btn-fg": "#1c1c18" } },
    { id: "theme-red", label: "Crimson", vars: { "--bg-rgb": "26,11,13", "--bg2-rgb": "35,15,18", "--surface-rgb": "48,21,25", "--surface2-rgb": "62,28,33", "--bg3": "#2c1417", "--border": "rgba(248,113,113,0.16)", "--border2": "rgba(248,113,113,0.27)", "--fg": "#fdeaea", "--fg2": "#d9a2a5", "--fg3": "#a06d70", "--accent": "#f87171", "--accent2": "#fca5a5", "--accent-fg": "#1a0b0d", "--accent-bg": "rgba(248,113,113,0.16)", "--hover": "rgba(248,113,113,0.08)", "--active": "rgba(248,113,113,0.15)", "--fill-btn-bg": "#f87171", "--fill-btn-fg": "#1a0b0d" } },
    { id: "anim-christmas", label: "Christmas Snow", animated: true, vars: { "--bg-rgb": "8,15,17", "--bg2-rgb": "12,21,24", "--surface-rgb": "16,27,30", "--surface2-rgb": "22,36,40", "--bg3": "#0a1316", "--border": "rgba(255,255,255,0.10)", "--border2": "rgba(255,255,255,0.18)", "--fg": "#f5f7f8", "--fg2": "#cbd5d8", "--fg3": "#8ea0a6", "--accent": "#ef4444", "--accent2": "#22c55e", "--accent-fg": "#ffffff", "--accent-bg": "rgba(239,68,68,0.18)", "--hover": "rgba(255,255,255,0.065)", "--active": "rgba(255,255,255,0.11)", "--fill-btn-bg": "#ef4444", "--fill-btn-fg": "#ffffff" } },
    { id: "anim-blizzard", label: "Winter Blizzard", animated: true, vars: { "--bg-rgb": "8,13,20", "--bg2-rgb": "12,19,29", "--surface-rgb": "17,26,39", "--surface2-rgb": "24,36,52", "--bg3": "#0a1019", "--border": "rgba(186,230,253,0.15)", "--border2": "rgba(186,230,253,0.26)", "--fg": "#f0f9ff", "--fg2": "#bae6fd", "--fg3": "#7da1bd", "--accent": "#7dd3fc", "--accent2": "#e0f2fe", "--accent-fg": "#08101a", "--accent-bg": "rgba(125,211,252,0.16)", "--hover": "rgba(186,230,253,0.08)", "--active": "rgba(186,230,253,0.15)", "--fill-btn-bg": "#7dd3fc", "--fill-btn-fg": "#08101a" } },
    { id: "anim-aurora", label: "Northern Aurora", animated: true, vars: { "--bg-rgb": "6,14,18", "--bg2-rgb": "10,20,26", "--surface-rgb": "14,28,36", "--surface2-rgb": "20,38,48", "--bg3": "#081217", "--border": "rgba(52,211,153,0.16)", "--border2": "rgba(56,189,248,0.28)", "--fg": "#ecfdf5", "--fg2": "#a7f3d0", "--fg3": "#6ee7b7", "--accent": "#34d399", "--accent2": "#38bdf8", "--accent-fg": "#05140f", "--accent-bg": "rgba(52,211,153,0.16)", "--hover": "rgba(52,211,153,0.08)", "--active": "rgba(52,211,153,0.15)", "--fill-btn-bg": "#34d399", "--fill-btn-fg": "#05140f" } },
    { id: "anim-arctic", label: "Arctic Ice", animated: true, vars: { "--bg-rgb": "6,17,25", "--bg2-rgb": "10,24,35", "--surface-rgb": "15,34,49", "--surface2-rgb": "20,45,64", "--bg3": "#081520", "--border": "rgba(165,243,252,0.16)", "--border2": "rgba(165,243,252,0.28)", "--fg": "#ecfeff", "--fg2": "#a5f3fc", "--fg3": "#67b8c7", "--accent": "#22d3ee", "--accent2": "#a5f3fc", "--accent-fg": "#06151c", "--accent-bg": "rgba(34,211,238,0.16)", "--hover": "rgba(165,243,252,0.08)", "--active": "rgba(165,243,252,0.15)", "--fill-btn-bg": "#22d3ee", "--fill-btn-fg": "#06151c" } },
    { id: "anim-nebula", label: "Cosmic Nebula", animated: true, vars: { "--bg-rgb": "8,7,18", "--bg2-rgb": "13,11,28", "--surface-rgb": "19,16,38", "--surface2-rgb": "27,23,52", "--bg3": "#0b0918", "--border": "rgba(167,139,250,0.16)", "--border2": "rgba(167,139,250,0.28)", "--fg": "#f5f3ff", "--fg2": "#c4b5fd", "--fg3": "#8b7ec8", "--accent": "#a78bfa", "--accent2": "#f472b6", "--accent-fg": "#0d091a", "--accent-bg": "rgba(167,139,250,0.17)", "--hover": "rgba(167,139,250,0.09)", "--active": "rgba(167,139,250,0.16)", "--fill-btn-bg": "#a78bfa", "--fill-btn-fg": "#0d091a" } },
    { id: "anim-constellation", label: "Constellation", animated: true, vars: { "--bg-rgb": "7,9,20", "--bg2-rgb": "11,14,30", "--surface-rgb": "16,20,42", "--surface2-rgb": "22,28,56", "--bg3": "#090c1a", "--border": "rgba(129,140,248,0.16)", "--border2": "rgba(129,140,248,0.28)", "--fg": "#eef2ff", "--fg2": "#c7d2fe", "--fg3": "#818cf8", "--accent": "#818cf8", "--accent2": "#38bdf8", "--accent-fg": "#070918", "--accent-bg": "rgba(129,140,248,0.17)", "--hover": "rgba(129,140,248,0.08)", "--active": "rgba(129,140,248,0.15)", "--fill-btn-bg": "#818cf8", "--fill-btn-fg": "#070918" } },
    { id: "anim-plasma", label: "Plasma Pulse", animated: true, vars: { "--bg-rgb": "17,7,24", "--bg2-rgb": "24,11,34", "--surface-rgb": "33,15,46", "--surface2-rgb": "44,21,61", "--bg3": "#14091d", "--border": "rgba(244,114,182,0.18)", "--border2": "rgba(244,114,182,0.30)", "--fg": "#fdf2f8", "--fg2": "#f9a8d4", "--fg3": "#bd6d9b", "--accent": "#ec4899", "--accent2": "#8b5cf6", "--accent-fg": "#ffffff", "--accent-bg": "rgba(236,72,153,0.18)", "--hover": "rgba(244,114,182,0.09)", "--active": "rgba(244,114,182,0.16)", "--fill-btn-bg": "#ec4899", "--fill-btn-fg": "#ffffff" } },
    { id: "anim-ocean", label: "Deep Ocean", animated: true, vars: { "--bg-rgb": "6,15,23", "--bg2-rgb": "10,22,34", "--surface-rgb": "14,31,46", "--surface2-rgb": "20,42,62", "--bg3": "#08141f", "--border": "rgba(56,189,248,0.16)", "--border2": "rgba(56,189,248,0.28)", "--fg": "#f0f9ff", "--fg2": "#bae6fd", "--fg3": "#7dd3fc", "--accent": "#38bdf8", "--accent2": "#2dd4bf", "--accent-fg": "#06131f", "--accent-bg": "rgba(56,189,248,0.17)", "--hover": "rgba(56,189,248,0.08)", "--active": "rgba(56,189,248,0.15)", "--fill-btn-bg": "#38bdf8", "--fill-btn-fg": "#06131f" } },
    { id: "anim-emeraldwave", label: "Emerald Wave", animated: true, vars: { "--bg-rgb": "6,20,15", "--bg2-rgb": "10,28,21", "--surface-rgb": "14,39,29", "--surface2-rgb": "20,52,39", "--bg3": "#081812", "--border": "rgba(52,211,153,0.16)", "--border2": "rgba(52,211,153,0.28)", "--fg": "#ecfdf5", "--fg2": "#a7f3d0", "--fg3": "#6ee7b7", "--accent": "#10b981", "--accent2": "#6ee7b7", "--accent-fg": "#04160e", "--accent-bg": "rgba(16,185,129,0.17)", "--hover": "rgba(52,211,153,0.08)", "--active": "rgba(52,211,153,0.15)", "--fill-btn-bg": "#10b981", "--fill-btn-fg": "#04160e" } },
    { id: "anim-embers", label: "Floating Embers", animated: true, vars: { "--bg-rgb": "16,8,7", "--bg2-rgb": "24,12,10", "--surface-rgb": "34,17,14", "--surface2-rgb": "46,23,19", "--bg3": "#140a08", "--border": "rgba(251,146,60,0.16)", "--border2": "rgba(251,146,60,0.28)", "--fg": "#fff7ed", "--fg2": "#fed7aa", "--fg3": "#c28e67", "--accent": "#fb923c", "--accent2": "#ef4444", "--accent-fg": "#180a06", "--accent-bg": "rgba(251,146,60,0.18)", "--hover": "rgba(251,146,60,0.08)", "--active": "rgba(251,146,60,0.16)", "--fill-btn-bg": "#fb923c", "--fill-btn-fg": "#180a06" } },
    { id: "anim-equalizer", label: "Pulse Spectrum", animated: true, vars: { "--bg-rgb": "10,8,20", "--bg2-rgb": "15,12,29", "--surface-rgb": "21,17,40", "--surface2-rgb": "29,24,54", "--bg3": "#0d0a1a", "--border": "rgba(244,114,182,0.18)", "--border2": "rgba(56,189,248,0.30)", "--fg": "#fdf4ff", "--fg2": "#f5d0fe", "--fg3": "#c084fc", "--accent": "#a855f7", "--accent2": "#38bdf8", "--accent-fg": "#0b0716", "--accent-bg": "rgba(168,85,247,0.18)", "--hover": "rgba(168,85,247,0.09)", "--active": "rgba(168,85,247,0.16)", "--fill-btn-bg": "#a855f7", "--fill-btn-fg": "#ffffff" } },
    { id: "anim-golddust", label: "Golden Dust", animated: true, vars: { "--bg-rgb": "16,13,7", "--bg2-rgb": "23,19,10", "--surface-rgb": "32,26,14", "--surface2-rgb": "44,36,20", "--bg3": "#130f08", "--border": "rgba(250,204,21,0.16)", "--border2": "rgba(250,204,21,0.28)", "--fg": "#fefce8", "--fg2": "#fef08a", "--fg3": "#b8a656", "--accent": "#eab308", "--accent2": "#fde047", "--accent-fg": "#171206", "--accent-bg": "rgba(234,179,8,0.17)", "--hover": "rgba(250,204,21,0.08)", "--active": "rgba(250,204,21,0.15)", "--fill-btn-bg": "#eab308", "--fill-btn-fg": "#171206" } },
    { id: "anim-fireflies", label: "Forest Fireflies", animated: true, vars: { "--bg-rgb": "7,15,10", "--bg2-rgb": "11,22,15", "--surface-rgb": "16,31,21", "--surface2-rgb": "22,42,29", "--bg3": "#09130d", "--border": "rgba(163,230,53,0.16)", "--border2": "rgba(163,230,53,0.28)", "--fg": "#f7fee7", "--fg2": "#d9f99d", "--fg3": "#84a862", "--accent": "#a3e635", "--accent2": "#facc15", "--accent-fg": "#091407", "--accent-bg": "rgba(163,230,53,0.16)", "--hover": "rgba(163,230,53,0.08)", "--active": "rgba(163,230,53,0.15)", "--fill-btn-bg": "#a3e635", "--fill-btn-fg": "#091407" } },
    { id: "anim-rain", label: "Midnight Rain", animated: true, vars: { "--bg-rgb": "9,12,17", "--bg2-rgb": "13,17,24", "--surface-rgb": "18,24,33", "--surface2-rgb": "24,32,44", "--bg3": "#0b0e14", "--border": "rgba(148,163,184,0.15)", "--border2": "rgba(148,163,184,0.26)", "--fg": "#f1f5f9", "--fg2": "#cbd5e1", "--fg3": "#94a3b8", "--accent": "#93c5fd", "--accent2": "#cbd5e1", "--accent-fg": "#090d16", "--accent-bg": "rgba(147,197,253,0.16)", "--hover": "rgba(148,163,184,0.08)", "--active": "rgba(148,163,184,0.15)", "--fill-btn-bg": "#93c5fd", "--fill-btn-fg": "#090d16" } },
    { id: "anim-sakura", label: "Night Sakura", animated: true, vars: { "--bg-rgb": "18,10,16", "--bg2-rgb": "26,15,23", "--surface-rgb": "36,21,32", "--surface2-rgb": "48,28,43", "--bg3": "#160d14", "--border": "rgba(249,168,212,0.16)", "--border2": "rgba(249,168,212,0.28)", "--fg": "#fdf2f8", "--fg2": "#fbcfe8", "--fg3": "#be8ca8", "--accent": "#f472b6", "--accent2": "#f9a8d4", "--accent-fg": "#1a0913", "--accent-bg": "rgba(244,114,182,0.18)", "--hover": "rgba(244,114,182,0.09)", "--active": "rgba(244,114,182,0.16)", "--fill-btn-bg": "#f472b6", "--fill-btn-fg": "#1a0913" } },
    { id: "anim-cyber", label: "Neon Horizon", animated: true, vars: { "--bg-rgb": "10,7,20", "--bg2-rgb": "15,11,29", "--surface-rgb": "22,16,40", "--surface2-rgb": "30,22,54", "--bg3": "#0d0919", "--border": "rgba(192,132,252,0.18)", "--border2": "rgba(192,132,252,0.32)", "--fg": "#faf5ff", "--fg2": "#e9d5ff", "--fg3": "#a88bc9", "--accent": "#c084fc", "--accent2": "#38bdf8", "--accent-fg": "#0d0718", "--accent-bg": "rgba(192,132,252,0.18)", "--hover": "rgba(192,132,252,0.09)", "--active": "rgba(192,132,252,0.16)", "--fill-btn-bg": "#c084fc", "--fill-btn-fg": "#0d0718" } },
    { id: "anim-cybergrid", label: "Cyber Grid", animated: true, vars: { "--bg-rgb": "7,11,20", "--bg2-rgb": "11,17,30", "--surface-rgb": "16,24,42", "--surface2-rgb": "22,33,56", "--bg3": "#090f1b", "--border": "rgba(34,211,238,0.18)", "--border2": "rgba(34,211,238,0.30)", "--fg": "#ecfeff", "--fg2": "#a5f3fc", "--fg3": "#67b7c9", "--accent": "#22d3ee", "--accent2": "#3b82f6", "--accent-fg": "#06131c", "--accent-bg": "rgba(34,211,238,0.18)", "--hover": "rgba(34,211,238,0.09)", "--active": "rgba(34,211,238,0.16)", "--fill-btn-bg": "#22d3ee", "--fill-btn-fg": "#06131c" } },
    { id: "anim-starfield", label: "Starlight Drift", animated: true, vars: { "--bg-rgb": "6,7,10", "--bg2-rgb": "11,12,16", "--surface-rgb": "16,17,22", "--surface2-rgb": "22,24,31", "--bg3": "#08090d", "--border": "rgba(255,255,255,0.10)", "--border2": "rgba(255,255,255,0.18)", "--fg": "#f4f4f6", "--fg2": "#c4c4cc", "--fg3": "#8e8e98", "--accent": "#e4e4e7", "--accent2": "#a1a1aa", "--accent-fg": "#09090b", "--accent-bg": "rgba(255,255,255,0.12)", "--hover": "rgba(255,255,255,0.06)", "--active": "rgba(255,255,255,0.11)", "--fill-btn-bg": "#f4f4f5", "--fill-btn-fg": "#09090b" } },
    { id: "anim-matrix", label: "Digital Rain", animated: true, vars: { "--bg-rgb": "4,11,6", "--bg2-rgb": "7,17,10", "--surface-rgb": "11,24,15", "--surface2-rgb": "16,34,21", "--bg3": "#061009", "--border": "rgba(34,197,94,0.16)", "--border2": "rgba(34,197,94,0.28)", "--fg": "#ecfdf5", "--fg2": "#86efac", "--fg3": "#4ade80", "--accent": "#22c55e", "--accent2": "#86efac", "--accent-fg": "#041208", "--accent-bg": "rgba(34,197,94,0.18)", "--hover": "rgba(34,197,94,0.08)", "--active": "rgba(34,197,94,0.16)", "--fill-btn-bg": "#22c55e", "--fill-btn-fg": "#041208" } },
    { id: "anim-prism", label: "Silk Prism", animated: true, vars: { "--bg-rgb": "11,11,15", "--bg2-rgb": "16,16,22", "--surface-rgb": "22,22,30", "--surface2-rgb": "29,29,40", "--bg3": "#0d0d12", "--border": "rgba(255,255,255,0.11)", "--border2": "rgba(255,255,255,0.20)", "--fg": "#f5f5f7", "--fg2": "#c9c9d4", "--fg3": "#9191a0", "--accent": "#f472b6", "--accent2": "#60a5fa", "--accent-fg": "#0f0d14", "--accent-bg": "rgba(244,114,182,0.16)", "--hover": "rgba(255,255,255,0.065)", "--active": "rgba(255,255,255,0.11)", "--fill-btn-bg": "#ffffff", "--fill-btn-fg": "#0d0d12" } }
  ];

  const DEFAULTS = {
    setting_theme: "anim-christmas",
    setting_appFont: "Geist",
    setting_colorfulIcons: false,
    setting_colorfulIconHue: 0,
    setting_uiGridEnabled: false,
    setting_uiGridOpacity: 0.5,
    setting_activeBg: "none",
    setting_bgUrl: "",
    setting_bgScope: "app",
    setting_editorBgOpacity: 0.4,
    setting_bgBlur: 0,
    setting_bgSaturation: 100,
    setting_logoWatermark: false,
    setting_watermarkOpacity: 0.06,
    setting_windowOpacity: 100,
    setting_solidWhenFocused: false,
    setting_panelDepth: 1,
    setting_musicEnabled: false,
    setting_musicVolume: 40,
    setting_musicFocusedOnly: true,
    setting_musicLoopSingle: false,
    setting_musicVisualizer: true,
    setting_animationsEnabled: true,
    setting_animationSpeed: "slow",
    setting_uncapFps: "60",
    setting_uncapFpsCustom: "360",
    setting_uncapFpsApplied: false,
    setting_animationStyle: "smooth",
    setting_buttonSound: true,
    setting_customCssEnabled: false,
    setting_customCssText: "",
    setting_macosButtons: false,
    setting_titlebarVersion: false,
    setting_titlebarLogo: true,
    setting_titlebarText: true,
    setting_windowCornerRadius: 12,
    setting_windowBorderWidth: 1,
    setting_windowBorderColor: "",
    setting_windowBorderRainbow: false,
    setting_navLabelMode: "icon-only",
    setting_startupTab: "home",
    setting_navbarPosition: "top",
    setting_explorerSide: "left",
    setting_alwaysOnTop: false,
    setting_capturePrivacy: false,
    setting_saveWindowSize: false,
    setting_windowResizing: true,
    setting_systemTrayOnClose: true,
    setting_startOnBoot: false,
    setting_launchRobloxOnStart: false,
    setting_autoAttach: false,
    setting_autoAttachAllInstances: false,
    setting_autoAttachSequential: true,
    setting_skipVersionCheck: false,
    setting_attachTimeout: 30,
    setting_consoleRedirection: true,
    setting_consoleClearOn: "instance-close",
    setting_consoleRedirectionTypes: '["info","warn","print","error","runtime-error"]',
    setting_selectedLauncher: "roblox",
    setting_versionChannel: "supported",
    setting_customVersionHash: "",
    setting_minimap: false,
    setting_realLint: true,
    setting_folding: true,
    setting_smoothScroll: true,
    setting_stickyScroll: false,
    setting_scrollBeyondLastLine: false,
    setting_scriptTabPreview: true,
    setting_welcomeTab: true,
    setting_luauBlockIndent: true,
    setting_intelliSense: true,
    setting_luauLsp: true,
    setting_editorStatusBar: true,
    setting_statusBarFullPath: false,
    setting_dynamicTabs: true,
    setting_insertSpaces: true,
    setting_bracketColorization: true,
    setting_wordWrap: "off",
    setting_wordWrapColumn: 80,
    setting_minimapSide: "right",
    setting_cursorStyle: "line",
    setting_cursorBlinking: "smooth",
    setting_matchBrackets: "always",
    setting_editorFontSize: 13,
    setting_editorLineHeight: 20,
    setting_editorLigatures: true,
    setting_editorLetterSpacing: 0,
    setting_editorZoomMin: 50,
    setting_editorZoomMax: 200,
    setting_defaultTabContent: '{\n  "DFIntTaskSchedulerTargetFps": 240\n}',
    setting_hideTerminal: false,
    setting_autoOpenConsole: false,
    setting_pinTerminal: false,
    setting_terminalPinnedHeight: 180,
    setting_terminalOpacity: 100,
    setting_clearTerminalOnDisconnect: false,
    setting_maxOutputLines: 500,
    setting_streamerMode: false,
    setting_streamerModeAutoDetect: true,
    setting_autoSave: false,
    setting_confirmTabClose: true,
    setting_saveTabs: true,
    setting_restoreScroll: true,
    setting_confirmClear: true,
    setting_confirmFileDelete: true,
    setting_balanceExpiryWarn: true,
    setting_balanceExpiryWarnMinutes: 10,
    setting_notifications: true,
    setting_osNotifications: "off",
    setting_toastDuration: 3,
    setting_notificationSound: false,
    setting_notificationVolume: 80,
    setting_notificationSoundPreset: "default",
    setting_notifyTypes: '["info","success","warning","error"]',
    setting_toastSize: 2,
    setting_toastPosition: "bottom-right",
    setting_toggleKeybind: "Insert",
    setting_discordRpc: true,
    setting_discordRpcShowGame: true,
    setting_discordRpcShowFFlags: true,
    setting_discordRpcShowTime: true,
    setting_uninstallRealFilesOnClose: false,
    setting_mcpEnabled: false,
    overlay_enabled: false,
    overlay_keystrokes: true,
    overlay_stats: true,
    overlay_spotify: true,
    overlay_scale: 1.0,
    overlay_opacity: 0.90,
    overlay_accent: "#ef4444",
    overlay_bgHex: "#0e1014",
    overlay_font: "Segoe UI",
    overlay_anim: "pulse",
    overlay_editVk: 161,
    overlay_editKeyName: "RightShift"
  };

  function get(key, fallback) {
    const raw = localStorage.getItem(key);
    const def = fallback !== undefined ? fallback : DEFAULTS[key];
    if (raw === null) return def;
    if (typeof def === "boolean") return raw === "true";
    if (typeof def === "number") {
      const n = Number(raw);
      return Number.isFinite(n) ? n : def;
    }
    return raw;
  }

  function set(key, value) {
    const prev = localStorage.getItem(key);
    localStorage.setItem(key, String(value));
    window.dispatchEvent(new CustomEvent("leito:setting", { detail: { key, value } }));
    if (typeof value === "boolean" && key !== "setting_buttonSound" && prev !== String(value)) {
      if (window.SOUNDS) window.SOUNDS.play(value ? "toggleOn" : "toggleOff");
    }
    applyAppearance();
  }

  function getJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function setJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent("leito:setting", { detail: { key, value } }));
  }

  const host = window.chrome && window.chrome.webview ? window.chrome.webview : null;

  function sendHost(msg) {
    if (host) host.postMessage(msg);
  }

  function attachSmoothScroll(el) {
    if (!el || el.dataset.smoothBound === "1") return;
    el.dataset.smoothBound = "1";
    let targetY = el.scrollTop;
    let currentY = el.scrollTop;
    let rafId = 0;

    function step() {
      const maxY = Math.max(0, el.scrollHeight - el.clientHeight);
      if (targetY > maxY) targetY = maxY;
      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.4) {
        currentY = targetY;
        el.scrollTop = targetY;
        rafId = 0;
        return;
      }
      currentY += diff * 0.11;
      el.scrollTop = currentY;
      rafId = requestAnimationFrame(step);
    }

    el.addEventListener("wheel", (e) => {
      if (e.ctrlKey) return;
      const maxY = Math.max(0, el.scrollHeight - el.clientHeight);
      if (maxY <= 0) return;
      e.preventDefault();
      if (!rafId) {
        currentY = el.scrollTop;
        targetY = el.scrollTop;
      }
      const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY;
      targetY = Math.max(0, Math.min(maxY, targetY + delta));
      if (!rafId) rafId = requestAnimationFrame(step);
    }, { passive: false });

    el.addEventListener("scroll", () => {
      if (!rafId) {
        currentY = el.scrollTop;
        targetY = el.scrollTop;
      }
    }, { passive: true });
  }

  function attachHorizontalSmoothScroll(el) {
    if (!el || el.dataset.smoothHBound === "1") return;
    el.dataset.smoothHBound = "1";
    let targetX = el.scrollLeft;
    let currentX = el.scrollLeft;
    let rafId = 0;

    function step() {
      const maxX = Math.max(0, el.scrollWidth - el.clientWidth);
      if (targetX > maxX) targetX = maxX;
      const diff = targetX - currentX;
      if (Math.abs(diff) < 0.4) {
        currentX = targetX;
        el.scrollLeft = targetX;
        rafId = 0;
        return;
      }
      currentX += diff * 0.14;
      el.scrollLeft = currentX;
      rafId = requestAnimationFrame(step);
    }

    el.addEventListener("wheel", (e) => {
      const maxX = Math.max(0, el.scrollWidth - el.clientWidth);
      if (maxX <= 0) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      e.preventDefault();
      if (!rafId) {
        currentX = el.scrollLeft;
        targetX = el.scrollLeft;
      }
      const norm = e.deltaMode === 1 ? delta * 32 : delta;
      targetX = Math.max(0, Math.min(maxX, targetX + norm));
      if (!rafId) rafId = requestAnimationFrame(step);
    }, { passive: false });

    el.addEventListener("scroll", () => {
      if (!rafId) {
        currentX = el.scrollLeft;
        targetX = el.scrollLeft;
      }
    }, { passive: true });
  }

  let cachedUploadBgUrl = "";
  let uploadBgLoaded = false;

  function openBgDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("leito_bg_db", 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("media")) db.createObjectStore("media");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveCustomBgFile(file) {
    if (!file) return false;
    const db = await openBgDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("media", "readwrite");
      tx.objectStore("media").put(file, "custom_bg");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    if (cachedUploadBgUrl) URL.revokeObjectURL(cachedUploadBgUrl);
    cachedUploadBgUrl = URL.createObjectURL(file);
    uploadBgLoaded = true;
    localStorage.setItem("leito_bg_filename", file.name || "background");
    set("setting_activeBg", "upload");
    return true;
  }

  async function clearCustomBgFile() {
    try {
      const db = await openBgDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction("media", "readwrite");
        tx.objectStore("media").delete("custom_bg");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
    }
    if (cachedUploadBgUrl) URL.revokeObjectURL(cachedUploadBgUrl);
    cachedUploadBgUrl = "";
    uploadBgLoaded = false;
    localStorage.removeItem("leito_bg_filename");
    if (get("setting_activeBg") === "upload") set("setting_activeBg", "none");
  }

  async function loadCustomBgFile() {
    if (uploadBgLoaded) return cachedUploadBgUrl;
    uploadBgLoaded = true;
    try {
      const db = await openBgDb();
      const blob = await new Promise((resolve, reject) => {
        const tx = db.transaction("media", "readonly");
        const req = tx.objectStore("media").get("custom_bg");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (blob) {
        if (cachedUploadBgUrl) URL.revokeObjectURL(cachedUploadBgUrl);
        cachedUploadBgUrl = URL.createObjectURL(blob);
      }
    } catch {
    }
    return cachedUploadBgUrl;
  }

  function applyAppearance() {
    const root = document.documentElement;
    const themeId = get("setting_theme");
    const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];

    root.classList.toggle("theme-light", Boolean(theme.light));
    root.classList.toggle("has-animated-theme", Boolean(theme.animated));
    Object.entries(theme.vars).forEach(([k, v]) => root.style.setProperty(k, v));

    if (window.THEMES_FX) {
      window.THEMES_FX.startMain(theme.animated ? theme.id : "");
    }

    const font = get("setting_appFont");
    root.style.setProperty("--app-font", `"${font}", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif`);

    const colorful = get("setting_colorfulIcons");
    root.classList.toggle("colorful-icons", colorful);
    root.style.setProperty("--icon-hue-shift", `${get("setting_colorfulIconHue")}deg`);

    const gridOn = get("setting_uiGridEnabled");
    root.classList.toggle("has-ui-grid", gridOn);
    root.style.setProperty("--ui-grid-opacity", String(get("setting_uiGridOpacity")));

    const animOn = get("setting_animationsEnabled");
    root.classList.toggle("no-animations", !animOn);
    const speed = get("setting_animationSpeed");
    const mult = speed === "fast" ? 0.7 : speed === "normal" ? 1 : 1.35;
    root.style.setProperty("--ui-motion-fast", `${Math.round(220 * mult)}ms`);
    root.style.setProperty("--ui-motion-base", `${Math.round(360 * mult)}ms`);
    root.style.setProperty("--ui-motion-slow", `${Math.round(520 * mult)}ms`);

    const radius = get("setting_windowCornerRadius");
    root.style.setProperty("--ui-corner-radius", `${radius}px`);
    root.style.setProperty("--window-opacity", String(get("setting_windowOpacity") / 100));

    const bgMode = get("setting_activeBg");
    const bgUrl = get("setting_bgUrl");
    const bgEl = document.getElementById("appBgImg");
    const hasBgMedia = (bgMode === "url" && Boolean(bgUrl)) || (bgMode === "upload" && Boolean(cachedUploadBgUrl));
    root.classList.toggle("has-bg-media", hasBgMedia);
    if (bgEl) {
      if (bgMode === "upload") {
        if (cachedUploadBgUrl) {
          bgEl.style.backgroundImage = `url("${cachedUploadBgUrl}")`;
          bgEl.style.opacity = String(get("setting_editorBgOpacity"));
        } else {
          bgEl.style.backgroundImage = "none";
          bgEl.style.opacity = "0";
          loadCustomBgFile().then((u) => {
            if (u && get("setting_activeBg") === "upload") applyAppearance();
          });
        }
      } else if (bgMode === "url" && bgUrl) {
        bgEl.style.backgroundImage = `url("${bgUrl}")`;
        bgEl.style.opacity = String(get("setting_editorBgOpacity"));
      } else {
        bgEl.style.backgroundImage = "none";
        bgEl.style.opacity = "0";
      }
      bgEl.style.filter = `blur(${get("setting_bgBlur")}px) saturate(${get("setting_bgSaturation")}%)`;
    }

    const wm = document.getElementById("appWatermark");
    if (wm) {
      wm.style.display = get("setting_logoWatermark") ? "block" : "none";
      wm.style.opacity = String(get("setting_watermarkOpacity"));
    }

    const brandBlock = document.getElementById("brandBlock");
    const brandWord = document.getElementById("brandWord");
    const brandVer = document.getElementById("brandVer");
    const titlebar = document.getElementById("titlebar");
    const tabsEl = document.getElementById("tabs");
    if (brandBlock) {
      const mark = brandBlock.querySelector(".brand-mark");
      if (mark) mark.style.display = get("setting_titlebarLogo") ? "block" : "none";
    }
    if (brandWord) brandWord.style.display = get("setting_titlebarText") ? "inline" : "none";
    if (brandVer) brandVer.hidden = !get("setting_titlebarVersion");
    if (titlebar) titlebar.classList.toggle("macos-buttons", get("setting_macosButtons"));
    if (tabsEl) tabsEl.classList.toggle("labels-always", get("setting_navLabelMode") === "always");

    const customCss = document.getElementById("customUserCss");
    if (customCss) {
      customCss.textContent = get("setting_customCssEnabled") ? get("setting_customCssText") : "";
    }

    const streamer = get("setting_streamerMode");
    root.classList.toggle("streamer-mode", streamer);
  }

  function toast(title, desc = "", type = "info") {
    if (!get("setting_notifications")) return;
    const allowed = getJson("setting_notifyTypes", ["info", "success", "warning", "error"]);
    if (!allowed.includes(type)) return;
    const stack = document.getElementById("toastStack");
    if (!stack) return;

    const pos = get("setting_toastPosition");
    stack.dataset.pos = pos;
    stack.dataset.size = String(get("setting_toastSize"));

    const item = document.createElement("div");
    item.className = `toast-item toast-${type}`;
    const iconName = type === "success" ? "checkBadge" : type === "error" ? "xMark" : type === "warning" ? "bolt" : "info";
    item.innerHTML = `<span class="toast-ico">${window.ICONS[iconName]}</span><div class="toast-copy"><div class="toast-title"></div>${desc ? '<div class="toast-desc"></div>' : ""}</div>`;
    item.querySelector(".toast-title").textContent = title;
    if (desc) item.querySelector(".toast-desc").textContent = desc;
    stack.appendChild(item);
    requestAnimationFrame(() => item.classList.add("is-in"));

    const dur = Math.max(1.5, Number(get("setting_toastDuration"))) * 1000;
    setTimeout(() => {
      item.classList.remove("is-in");
      item.classList.add("is-out");
      setTimeout(() => item.remove(), 320);
    }, dur);
  }

  function openModal({ title, subtitle = "", bodyHtml = "", footerHtml = "", onMount }) {
    const root = document.getElementById("modalRoot");
    if (!root) return;
    root.hidden = false;
    root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-shell" role="dialog" aria-modal="true">
          <div class="modal-header">
            <div>
              <div class="modal-title"></div>
              ${subtitle ? '<div class="modal-subtitle"></div>' : ""}
            </div>
            <button type="button" class="modal-close" aria-label="Close">${window.ICONS.xMark}</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
        </div>
      </div>`;
    root.querySelector(".modal-title").textContent = title;
    if (subtitle) root.querySelector(".modal-subtitle").textContent = subtitle;
    root.querySelector(".modal-close").addEventListener("click", closeModal);
    root.querySelector(".modal-backdrop").addEventListener("pointerdown", (e) => {
      if (e.target === e.currentTarget) closeModal();
    });
    if (window.SOUNDS) window.SOUNDS.play("modal");
    if (onMount) onMount(root);
  }

  function closeModal() {
    const root = document.getElementById("modalRoot");
    if (!root) return;
    root.hidden = true;
    root.innerHTML = "";
  }

  function mountSidebar({ container, title, sectionIcon, storageKey, items, bottomLinks = [], activeId, onSelect, searchPlaceholder = "", onSearch, footerSlotHtml = "" }) {
    let collapsed = localStorage.getItem(storageKey) === "true";
    const sidebar = document.createElement("aside");
    sidebar.className = "section-sidebar" + (collapsed ? " is-collapsed" : "");
    sidebar.innerHTML = `
      <div class="sb-header">
        <span class="sb-title">${title}</span>
        <button type="button" class="sb-toggle" aria-label="${collapsed ? "Expand sidebar" : "Collapse sidebar"}">
          <span class="sb-ico-panel">${window.ICONS.sidebarPanel}</span>
          <span class="sb-ico-tab">${sectionIcon}</span>
          <span class="sb-ico-expand">${window.ICONS.chevronRight}</span>
        </button>
      </div>
      ${searchPlaceholder ? `
        <div class="sb-search-wrap">
          <div class="sb-search-box">
            <span class="sb-search-ico">${window.ICONS.search}</span>
            <input type="text" class="sb-search-input" placeholder="${searchPlaceholder}" autocomplete="off" spellcheck="false">
            <button type="button" class="sb-search-clear" hidden aria-label="Clear search">${window.ICONS.xMark}</button>
          </div>
          <button type="button" class="sb-search-collapsed-btn" aria-label="${searchPlaceholder}">${window.ICONS.search}</button>
        </div>` : ""}
      <nav class="sb-nav">
        <div class="sb-hover-pill" aria-hidden="true"></div>
        <div class="sb-pill" aria-hidden="true"></div>
        ${items.map((item) => `
          <button type="button" class="sb-item${item.id === activeId ? " is-active" : ""}" data-subtab="${item.id}" style="--icon-color:${item.color || "var(--accent)"}" aria-label="${item.label}">
            <span class="sb-item-ico">${item.icon}</span>
            <span class="sb-item-label">${item.label}</span>
          </button>`).join("")}
      </nav>
      ${bottomLinks.length ? `
        <div class="sb-divider" role="separator"></div>
        <div class="sb-links">
          ${bottomLinks.map((lnk) => `
            <button type="button" class="sb-link-btn" data-link="${lnk.id}" style="--icon-color:${lnk.color || "var(--accent)"}" aria-label="${lnk.label}">
              <span class="sb-item-ico">${lnk.icon}</span>
              <span class="sb-link-copy">
                <span class="sb-item-label">${lnk.label}</span>
                ${lnk.sub ? `<span class="sb-link-sub">${lnk.sub}</span>` : ""}
              </span>
            </button>`).join("")}
        </div>` : ""}
      ${footerSlotHtml}
    `;

    const nav = sidebar.querySelector(".sb-nav");
    const pill = sidebar.querySelector(".sb-pill");
    const hoverPill = sidebar.querySelector(".sb-hover-pill");
    const toggleBtn = sidebar.querySelector(".sb-toggle");

    function syncPill(instant) {
      const btn = nav.querySelector(".sb-item.is-active");
      if (!btn) {
        pill.style.opacity = "0";
        return;
      }
      if (instant) {
        pill.style.transition = "none";
        pill.style.transform = `translate3d(${btn.offsetLeft}px, ${btn.offsetTop}px, 0)`;
        pill.style.width = `${btn.offsetWidth}px`;
        pill.style.height = `${btn.offsetHeight}px`;
        pill.style.opacity = "1";
        void pill.offsetWidth;
        pill.style.transition = "";
      } else {
        pill.style.transform = `translate3d(${btn.offsetLeft}px, ${btn.offsetTop}px, 0)`;
        pill.style.width = `${btn.offsetWidth}px`;
        pill.style.height = `${btn.offsetHeight}px`;
        pill.style.opacity = "1";
      }
    }

    let hoverBtn = null;
    function syncHoverPill() {
      if (!hoverBtn || hoverBtn.classList.contains("is-active")) {
        hoverPill.style.opacity = "0";
        return;
      }
      hoverPill.style.transform = `translate3d(${hoverBtn.offsetLeft}px, ${hoverBtn.offsetTop}px, 0)`;
      hoverPill.style.width = `${hoverBtn.offsetWidth}px`;
      hoverPill.style.height = `${hoverBtn.offsetHeight}px`;
      hoverPill.style.opacity = "1";
    }

    nav.addEventListener("pointerover", (e) => {
      const btn = e.target.closest(".sb-item");
      if (!btn) return;
      hoverBtn = btn;
      syncHoverPill();
    });

    nav.addEventListener("pointerleave", () => {
      hoverBtn = null;
      hoverPill.style.opacity = "0";
    });

    const ro = new ResizeObserver(() => {
      syncPill(true);
      if (hoverBtn) syncHoverPill();
    });
    ro.observe(nav);

    toggleBtn.addEventListener("click", () => {
      collapsed = !collapsed;
      localStorage.setItem(storageKey, String(collapsed));
      sidebar.classList.toggle("is-collapsed", collapsed);
      toggleBtn.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
      hoverPill.style.opacity = "0";
    });

    nav.addEventListener("click", (e) => {
      const btn = e.target.closest(".sb-item");
      if (!btn) return;
      const id = btn.dataset.subtab;
      const wasActive = btn.classList.contains("is-active");
      nav.querySelectorAll(".sb-item").forEach((b) => b.classList.toggle("is-active", b === btn));
      hoverBtn = null;
      hoverPill.style.opacity = "0";
      syncPill(false);
      if (!wasActive && window.SOUNDS) window.SOUNDS.play("subtab");
      onSelect(id);
    });

    if (searchPlaceholder && onSearch) {
      const inp = sidebar.querySelector(".sb-search-input");
      const clr = sidebar.querySelector(".sb-search-clear");
      const colBtn = sidebar.querySelector(".sb-search-collapsed-btn");
      inp.addEventListener("input", () => {
        clr.hidden = !inp.value;
        onSearch(inp.value);
      });
      clr.addEventListener("click", () => {
        inp.value = "";
        clr.hidden = true;
        onSearch("");
        inp.focus();
      });
      colBtn.addEventListener("click", () => {
        if (collapsed) {
          collapsed = false;
          localStorage.setItem(storageKey, "false");
          sidebar.classList.remove("is-collapsed");
          setTimeout(() => inp.focus(), 120);
        }
      });
    }

    container.appendChild(sidebar);
    attachSmoothScroll(nav);
    requestAnimationFrame(() => syncPill(true));
    return {
      el: sidebar,
      setActive(id) {
        nav.querySelectorAll(".sb-item").forEach((b) => b.classList.toggle("is-active", b.dataset.subtab === id));
        syncPill(false);
      },
      repositionPill() {
        syncPill(true);
      }
    };
  }

  let activeDropdown = null;

  function closeAllDropdowns() {
    if (activeDropdown) {
      activeDropdown.wrap.classList.remove("is-open");
      activeDropdown.menu.classList.remove("is-open");
      const menuToRemove = activeDropdown.menu;
      setTimeout(() => {
        if (!menuToRemove.classList.contains("is-open") && menuToRemove.parentNode) {
          menuToRemove.parentNode.removeChild(menuToRemove);
        }
      }, 240);
      activeDropdown = null;
    }
  }

  document.addEventListener("pointerdown", (e) => {
    if (activeDropdown && !activeDropdown.wrap.contains(e.target) && !activeDropdown.menu.contains(e.target)) {
      closeAllDropdowns();
    }
  });

  window.addEventListener("resize", closeAllDropdowns);
  window.addEventListener("wheel", (e) => {
    if (activeDropdown && !activeDropdown.menu.contains(e.target)) {
      closeAllDropdowns();
    }
  }, { passive: true });

  function createCustomSelect({ options, value, width = "auto", onChange }) {
    const wrap = document.createElement("div");
    wrap.className = "cselect";
    if (width !== "auto") wrap.style.width = width;

    let current = value;
    const activeOpt = options.find((o) => String(o.value) === String(current)) || options[0];

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "cselect-trigger";
    trigger.innerHTML = `<span class="cselect-label"></span><span class="cselect-chev">${window.ICONS.chevronDown}</span>`;
    trigger.querySelector(".cselect-label").textContent = activeOpt ? activeOpt.label : "";

    const menu = document.createElement("div");
    menu.className = "cselect-menu";

    options.forEach((opt) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "cselect-item" + (String(opt.value) === String(current) ? " is-selected" : "");
      item.innerHTML = `<span class="cselect-item-text"></span><span class="cselect-check">${window.ICONS.check}</span>`;
      item.querySelector(".cselect-item-text").textContent = opt.label;
      item.addEventListener("click", (e) => {
        e.stopPropagation();
        current = opt.value;
        trigger.querySelector(".cselect-label").textContent = opt.label;
        menu.querySelectorAll(".cselect-item").forEach((el) => el.classList.toggle("is-selected", el === item));
        closeAllDropdowns();
        if (onChange) onChange(opt.value);
      });
      menu.appendChild(item);
    });

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !wrap.classList.contains("is-open");
      closeAllDropdowns();
      if (willOpen) {
        const rect = trigger.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom - 8;
        const estHeight = Math.min(240, options.length * 32 + 12);
        const openUp = spaceBelow < estHeight && rect.top > spaceBelow;
        menu.style.minWidth = `${Math.max(130, Math.round(rect.width))}px`;
        menu.style.left = `${Math.min(window.innerWidth - Math.max(140, rect.width) - 8, Math.max(8, rect.left))}px`;
        if (openUp) {
          menu.style.top = "auto";
          menu.style.bottom = `${window.innerHeight - rect.top + 6}px`;
          menu.classList.add("open-up");
        } else {
          menu.style.bottom = "auto";
          menu.style.top = `${rect.bottom + 6}px`;
          menu.classList.remove("open-up");
        }
        document.body.appendChild(menu);
        wrap.classList.add("is-open");
        requestAnimationFrame(() => menu.classList.add("is-open"));
        activeDropdown = { wrap, menu };
      }
    });

    wrap.appendChild(trigger);
    return wrap;
  }

  let robloxVersion = "Loading...";
  let robloxVersionsInfo = { latestVersion: "", fileVersion: "", installed: [], history: [] };
  let leaderboardData = { onlineMembers: 0, totalMembers: 0, accounts: [] };
  let fflagCount = 0;
  let offsetsData = { count: 0, clientVersion: "", items: [], loading: true };
  let trackedGamesData = { playingNow: false, games: [] };
  let communityFFlagsRows = null;

  function collectMergedFFlagsObject() {
    const out = {};
    const files = getJson("leito_editor_files", null);
    if (files && files.FFlags) {
      const ffKey = files.FFlags["FFlag-1.json"] != null
        ? "FFlag-1.json"
        : (files.FFlags["ClientAppSettings.json"] != null
          ? "ClientAppSettings.json"
          : Object.keys(files.FFlags)[0]);
      if (ffKey) {
        try {
          const parsed = JSON.parse(files.FFlags[ffKey]);
          if (parsed && typeof parsed === "object") Object.assign(out, parsed);
        } catch {
        }
      }
    }
    const sky = get("mod_activeSky", "");
    if (sky === "sky-clean-void") out.FFlagDebugSkyGray = true;
    else if (sky) out.FFlagDebugSkyGray = false;

    const amb = get("mod_ambient_preset", "competitive");
    const weather = get("mod_ambient_weather", "none");
    const shadows = get("mod_ambient_shadows", false);
    if (weather === "thunder" || weather === "heavyrain" || weather === "blizzard" || weather === "fog") {
      out.FFlagDisablePostFx = false;
      out.FIntRenderShadowIntensity = shadows ? 1 : 0;
    } else if (amb === "competitive") {
      out.FIntRenderShadowIntensity = 0;
      out.FFlagDisablePostFx = true;
    } else if (!shadows) {
      out.FIntRenderShadowIntensity = 0;
    } else {
      delete out.FIntRenderShadowIntensity;
    }
    return out;
  }

  function syncClientSettingsToHost() {
    const json = JSON.stringify(collectMergedFFlagsObject(), null, 2);
    sendHost({ type: "applyClientSettings", fflags: json });
  }

  // Re-sends everything the mods tabs have chosen once the UI is up, so a
  // live Roblox client (or the next one to open) matches the saved state
  // without the user re-clicking. Each key is gated on localStorage
  // existence: an untouched control never reaches the DLLs.
  function pushModStateToHost() {
    try {
      const skyId = get("mod_activeSky", "");
      const skyModeRaw = localStorage.getItem("mod_activeSkyMode");
      const skyMode = Number(skyModeRaw);
      if (skyId && skyModeRaw !== null && Number.isFinite(skyMode)) {
        sendHost({ type: "setSkyMode", mode: skyMode, id: skyId });
      }

      if (localStorage.getItem("mod_ambient_weather") !== null) {
        sendHost({ type: "setWeather", value: get("mod_ambient_weather", "none") });
      }
      if (localStorage.getItem("mod_ambient_fogHex") !== null) {
        sendHost({ type: "setFogColor", value: get("mod_ambient_fogHex", "#ffffff") });
      }
      if (localStorage.getItem("mod_ambient_fog") !== null) {
        sendHost({ type: "setFogDistance", value: get("mod_ambient_fog", 10000) });
      }
      if (localStorage.getItem("mod_ambient_brightness") !== null) {
        sendHost({ type: "setBrightness", value: get("mod_ambient_brightness", 2) });
      }

      const worldKeys = {
        mod_world_ambient: "ambient",
        mod_world_outdoor: "outdoor",
        mod_world_colorshift: "colorshift",
        mod_world_shadow: "shadow"
      };
      Object.entries(worldKeys).forEach(([key, target]) => {
        if (localStorage.getItem(key) !== null) {
          sendHost({ type: "setWorldColor", target, value: get(key, "#ffffff") });
        }
      });

      if (localStorage.getItem("mod_ambient_particles") !== null) {
        sendHost({ type: "setParticles", value: get("mod_ambient_particles", false) });
      }
      if (localStorage.getItem("mod_ambient_raindrops") !== null) {
        sendHost({ type: "setRaindrops", value: get("mod_ambient_raindrops", false) });
      }
      if (localStorage.getItem("mod_ambient_shader") !== null) {
        sendHost({ type: "setShaderFx", value: get("mod_ambient_shader", false) });
      }

      const avatarMap = getJson("mod_avatar_map", null);
      if (avatarMap && typeof avatarMap === "object") {
        Object.entries(avatarMap).forEach(([mod, enabled]) => {
          sendHost({ type: "setAvatarMod", mod, value: Boolean(enabled) });
        });
      }

      // Refreshes ClientSettings on disk and seeds the host's remembered flag
      // set, so a Roblox open re-runs the memory method with current flags.
      syncClientSettingsToHost();
    } catch {
    }
  }

  function computeFFlagCount() {
    const tableRows = getJson("leito_fflag_table", null);
    if (Array.isArray(tableRows)) {
      return tableRows.filter((r) => r && r.name && r.name.trim() !== "").length;
    }
    const files = getJson("leito_editor_files", null);
    if (!files) return 0;
    let total = 0;
    Object.values(files).forEach((folder) => {
      Object.entries(folder).forEach(([name, content]) => {
        if (!name.toLowerCase().endsWith(".json")) return;
        try {
          const parsed = JSON.parse(content);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            total += Object.keys(parsed).length;
          }
        } catch {
        }
      });
    });
    return total;
  }

  function syncRpcToHost(sectionName) {
    const tpls = window.I18N && window.I18N.getRpcTemplates ? window.I18N.getRpcTemplates() : {
      detailsTpl: "Active in {section}",
      playingTpl: "Playing {game}",
      robloxHomeTpl: "Roblox Home",
      fflagsTpl: "FFlags Imported: {count}",
      playingFFlagsTpl: "FFlags Imported: {count} - {version}"
    };
    sendHost({
      type: "rpcUpdate",
      section: sectionName || undefined,
      fflagsCount: computeFFlagCount(),
      enabled: Boolean(get("setting_discordRpc")),
      showGame: Boolean(get("setting_discordRpcShowGame")),
      showFFlags: Boolean(get("setting_discordRpcShowFFlags")),
      showTimestamp: Boolean(get("setting_discordRpcShowTime")),
      detailsTpl: tpls.detailsTpl,
      playingTpl: tpls.playingTpl,
      robloxHomeTpl: tpls.robloxHomeTpl || "Roblox Home",
      fflagsTpl: tpls.fflagsTpl,
      playingFFlagsTpl: tpls.playingFFlagsTpl
    });
  }

  function syncOverlayToHost() {
    sendHost({
      type: "overlayConfig",
      enabled: Boolean(get("overlay_enabled")),
      showKeystrokes: Boolean(get("overlay_keystrokes")),
      showStats: Boolean(get("overlay_stats")),
      showSpotify: Boolean(get("overlay_spotify")),
      scale: Number(get("overlay_scale") || 1),
      opacity: Number(get("overlay_opacity") || 0.90),
      accent: String(get("overlay_accent") || "#ef4444"),
      bgHex: String(get("overlay_bgHex") || "#0e1014"),
      fontFamily: String(get("overlay_font") || "Segoe UI"),
      animationStyle: String(get("overlay_anim") || "pulse"),
      editVkCode: Number(get("overlay_editVk") || 161),
      editKeyName: String(get("overlay_editKeyName") || "RightShift")
    });
  }

  return {
    THEMES,
    DEFAULTS,
    get,
    set,
    getJson,
    setJson,
    sendHost,
    syncRpcToHost,
    syncOverlayToHost,
    attachSmoothScroll,
    attachHorizontalSmoothScroll,
    saveCustomBgFile,
    clearCustomBgFile,
    loadCustomBgFile,
    createCustomSelect,
    closeAllDropdowns,
    applyAppearance,
    toast,
    openModal,
    closeModal,
    mountSidebar,
    get robloxVersion() { return robloxVersion; },
    setRobloxVersion(v) {
      robloxVersion = v || "Unavailable";
      window.dispatchEvent(new CustomEvent("leito:roblox-version", { detail: robloxVersion }));
    },
    get robloxVersionsInfo() { return robloxVersionsInfo; },
    setRobloxVersionsInfo(info) {
      robloxVersionsInfo = {
        latestVersion: (info && info.latestVersion) || "",
        fileVersion: (info && info.fileVersion) || "",
        installed: Array.isArray(info && info.installed) ? info.installed : [],
        history: Array.isArray(info && info.history) ? info.history : []
      };
      if (robloxVersionsInfo.latestVersion) robloxVersion = robloxVersionsInfo.latestVersion;
      window.dispatchEvent(new CustomEvent("leito:roblox-versions-info", { detail: robloxVersionsInfo }));
    },
    get leaderboardData() { return leaderboardData; },
    setLeaderboardData(data) {
      leaderboardData = {
        onlineMembers: Number(data && data.onlineMembers) || 0,
        totalMembers: Number(data && data.totalMembers) || 0,
        accounts: Array.isArray(data && data.accounts) ? data.accounts : []
      };
      window.dispatchEvent(new CustomEvent("leito:leaderboard-updated", { detail: leaderboardData }));
    },
    collectMergedFFlagsObject,
    syncClientSettingsToHost,
    pushModStateToHost,
    get fflagCount() {
      fflagCount = computeFFlagCount();
      return fflagCount;
    },
    notifyFFlagsChanged() {
      fflagCount = computeFFlagCount();
      syncRpcToHost();
      window.dispatchEvent(new CustomEvent("leito:fflags-changed", { detail: fflagCount }));
    },
    get offsetsData() { return offsetsData; },
    setOffsetsData(data) {
      offsetsData = {
        count: Number(data && data.count) || 0,
        clientVersion: (data && data.clientVersion) || "",
        items: Array.isArray(data && data.items) ? data.items : [],
        loading: Boolean(data && data.loading)
      };
      window.dispatchEvent(new CustomEvent("leito:offsets-updated", { detail: offsetsData }));
    },
    get trackedGamesData() { return trackedGamesData; },
    setTrackedGamesData(data) {
      trackedGamesData = {
        playingNow: Boolean(data && data.playingNow),
        games: Array.isArray(data && data.games) ? data.games : []
      };
      window.dispatchEvent(new CustomEvent("leito:tracked-games", { detail: trackedGamesData }));
    },
    get communityFFlags() { return communityFFlagsRows; },
    setCommunityFFlags(rows) {
      communityFFlagsRows = Array.isArray(rows) ? rows : [];
      window.dispatchEvent(new CustomEvent("leito:community-fflags", { detail: communityFFlagsRows }));
    }
  };
})();

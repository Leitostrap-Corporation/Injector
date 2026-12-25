window.COSMETICS = (function () {
  const FRAMES = [
    { id: "none", label: "None", rarity: "Default" },
    { id: "santa-hat", label: "Santa Hat", rarity: "Christmas" },
    { id: "snow-cap", label: "Snow Cap", rarity: "Christmas" },
    { id: "frost-wreath", label: "Frost Wreath", rarity: "Christmas" },
    { id: "candy-cane", label: "Candy Cane", rarity: "Christmas" },
    { id: "snowglobe-ring", label: "Snowglobe", rarity: "Christmas" },
    { id: "north-star", label: "North Star", rarity: "Christmas" },
    { id: "aurora-ring", label: "Aurora Halo", rarity: "Exclusive" },
    { id: "crimson-flame", label: "Crimson Ember", rarity: "Exclusive" },
    { id: "cyber-neon", label: "Cyber Pulse", rarity: "Exclusive" },
    { id: "royal-gold", label: "Royal Gold", rarity: "Legendary" },
    { id: "midnight-prism", label: "Midnight Prism", rarity: "Legendary" },
    { id: "emerald-crown", label: "Emerald Crown", rarity: "Rare" },
    { id: "void-obsidian", label: "Void Obsidian", rarity: "Exclusive" },
    { id: "sakura-blossom", label: "Sakura Blossom", rarity: "Rare" },
    { id: "cyber-katana", label: "Cyber Katana", rarity: "Exclusive" },
    { id: "celestial-wings", label: "Celestial Wings", rarity: "Legendary" },
    { id: "dragon-ember", label: "Dragon Ember", rarity: "Legendary" },
    { id: "newyear-eclipse", label: "New Year Eclipse", rarity: "Dec 31" },
    { id: "top1-time", label: "Top #1 Time Champion", rarity: "Top #1" },
    { id: "top2-time", label: "Top #2 Time Guardian", rarity: "Top #2" },
    { id: "top3-time", label: "Top #3 Time Contender", rarity: "Top #3" }
  ];

  const NAME_STYLES = [
    { id: "none", label: "Default", rarity: "Default", cls: "", badge: "" },
    { id: "santa-text", label: "Santa Claus", rarity: "Christmas", cls: "nstyle-santa", badge: "hat" },
    { id: "snowflake-shimmer", label: "Snowflake", rarity: "Christmas", cls: "nstyle-snow", badge: "snow" },
    { id: "festive-holly", label: "Festive Holly", rarity: "Christmas", cls: "nstyle-holly", badge: "holly" },
    { id: "frostbite-grad", label: "Frostbite", rarity: "Christmas", cls: "nstyle-frost", badge: "crystal" },
    { id: "candycane-text", label: "Candy Mint", rarity: "Christmas", cls: "nstyle-candy", badge: "candy" },
    { id: "aurora-grad", label: "Aurora", rarity: "Exclusive", cls: "nstyle-aurora", badge: "star" },
    { id: "solar-gold", label: "Solar Gold", rarity: "Legendary", cls: "nstyle-gold", badge: "crown" },
    { id: "plasma-pink", label: "Plasma Neon", rarity: "Rare", cls: "nstyle-plasma", badge: "bolt" },
    { id: "void-purple", label: "Void Eclipse", rarity: "Exclusive", cls: "nstyle-void", badge: "moon" },
    { id: "sakura-pink", label: "Sakura Bloom", rarity: "Rare", cls: "nstyle-sakura", badge: "cherry" },
    { id: "emerald-neon", label: "Venom Emerald", rarity: "Rare", cls: "nstyle-emerald", badge: "shield" },
    { id: "dragon-fire", label: "Dragon Flame", rarity: "Legendary", cls: "nstyle-dragon", badge: "flame" },
    { id: "newyear-gold", label: "2027 Royal Eve", rarity: "Dec 31", cls: "nstyle-newyear", badge: "wings" }
  ];

  const ADVENT_REWARDS = [
    { day: 1, type: "candy", amount: 60, title: "60 Candies", sub: "Day 1 Gift" },
    { day: 2, type: "frame", id: "santa-hat", title: "Santa Hat", sub: "Christmas Frame" },
    { day: 3, type: "candy", amount: 70, title: "70 Candies", sub: "Sweet Boost" },
    { day: 4, type: "name", id: "santa-text", title: "Santa Claus", sub: "Christmas Name" },
    { day: 5, type: "frame", id: "snow-cap", title: "Snow Cap", sub: "Christmas Frame" },
    { day: 6, type: "name", id: "snowflake-shimmer", title: "Snowflake", sub: "Christmas Name" },
    { day: 7, type: "candy", amount: 90, title: "90 Candies", sub: "Week 1 Bonus" },
    { day: 8, type: "frame", id: "frost-wreath", title: "Frost Wreath", sub: "Christmas Frame" },
    { day: 9, type: "name", id: "festive-holly", title: "Festive Holly", sub: "Christmas Name" },
    { day: 10, type: "frame", id: "candy-cane", title: "Candy Cane", sub: "Christmas Frame" },
    { day: 11, type: "candy", amount: 100, title: "100 Candies", sub: "Free Spin Pack" },
    { day: 12, type: "name", id: "frostbite-grad", title: "Frostbite", sub: "Christmas Name" },
    { day: 13, type: "candy", amount: 85, title: "85 Candies", sub: "Peppermint Stash" },
    { day: 14, type: "frame", id: "snowglobe-ring", title: "Snowglobe", sub: "Christmas Frame" },
    { day: 15, type: "candy", amount: 110, title: "110 Candies", sub: "Mid-Month Gift" },
    { day: 16, type: "name", id: "candycane-text", title: "Candy Mint", sub: "Christmas Name" },
    { day: 17, type: "candy", amount: 100, title: "100 Candies", sub: "Evening Cocoa" },
    { day: 18, type: "frame", id: "north-star", title: "North Star", sub: "Christmas Frame" },
    { day: 19, type: "candy", amount: 120, title: "120 Candies", sub: "Frost Pack" },
    { day: 20, type: "candy", amount: 130, title: "130 Candies", sub: "Sleigh Stash" },
    { day: 21, type: "frame", id: "aurora-ring", title: "Aurora Halo", sub: "Exclusive Frame" },
    { day: 22, type: "candy", amount: 140, title: "140 Candies", sub: "Winter Spark" },
    { day: 23, type: "candy", amount: 150, title: "150 Candies", sub: "Eve Prep" },
    { day: 24, type: "name", id: "solar-gold", title: "Solar Gold", sub: "Exclusive Name" },
    { day: 25, type: "frame", id: "royal-gold", title: "Royal Gold", sub: "Christmas Finale" }
  ];

  const ROULETTE_POOL = [
    { id: "r-c40", type: "candy", amount: 40, label: "40 Candies", rarity: "Common", chance: 16, color: "#5ac8fa" },
    { id: "r-c75", type: "candy", amount: 75, label: "75 Candies", rarity: "Common", chance: 14, color: "#60a5fa" },
    { id: "r-c110", type: "candy", amount: 110, label: "110 Candies", rarity: "Uncommon", chance: 10, color: "#38bdf8" },
    { id: "r-santa", type: "frame", itemId: "santa-hat", label: "Santa Hat", rarity: "Christmas", chance: 7, color: "#ef4444" },
    { id: "r-snowcap", type: "frame", itemId: "snow-cap", label: "Snow Cap", rarity: "Christmas", chance: 7, color: "#bae6fd" },
    { id: "r-sakura", type: "frame", itemId: "sakura-blossom", label: "Sakura Blossom", rarity: "Rare", chance: 5.5, color: "#f472b6" },
    { id: "r-n-sakura", type: "name", itemId: "sakura-pink", label: "Sakura Bloom", rarity: "Rare", chance: 5.5, color: "#fb7185" },
    { id: "r-emerald", type: "frame", itemId: "emerald-crown", label: "Emerald Crown", rarity: "Rare", chance: 5, color: "#10b981" },
    { id: "r-n-emerald", type: "name", itemId: "emerald-neon", label: "Venom Emerald", rarity: "Rare", chance: 5, color: "#34d399" },
    { id: "r-n-plasma", type: "name", itemId: "plasma-pink", label: "Plasma Neon", rarity: "Rare", chance: 4.5, color: "#ec4899" },
    { id: "r-c150", type: "candy", amount: 150, label: "150 Candies", rarity: "Rare", chance: 4.5, color: "#f472b6" },
    { id: "r-aurora", type: "frame", itemId: "aurora-ring", label: "Aurora Halo", rarity: "Exclusive", chance: 3, color: "#34d399" },
    { id: "r-crimson", type: "frame", itemId: "crimson-flame", label: "Crimson Ember", rarity: "Exclusive", chance: 2.5, color: "#f97316" },
    { id: "r-n-aurora", type: "name", itemId: "aurora-grad", label: "Aurora Name", rarity: "Exclusive", chance: 2.5, color: "#2dd4bf" },
    { id: "r-cyber", type: "frame", itemId: "cyber-neon", label: "Cyber Pulse", rarity: "Exclusive", chance: 2, color: "#a855f7" },
    { id: "r-void", type: "frame", itemId: "void-obsidian", label: "Void Obsidian", rarity: "Exclusive", chance: 1.8, color: "#8b5cf6" },
    { id: "r-n-void", type: "name", itemId: "void-purple", label: "Void Eclipse", rarity: "Exclusive", chance: 1.7, color: "#a78bfa" },
    { id: "r-katana", type: "frame", itemId: "cyber-katana", label: "Cyber Katana", rarity: "Exclusive", chance: 1.5, color: "#22d3ee" },
    { id: "r-prism", type: "frame", itemId: "midnight-prism", label: "Midnight Prism", rarity: "Legendary", chance: 1.2, color: "#f59e0b" },
    { id: "r-celestial", type: "frame", itemId: "celestial-wings", label: "Celestial Wings", rarity: "Legendary", chance: 0.9, color: "#fde047" },
    { id: "r-dragon", type: "frame", itemId: "dragon-ember", label: "Dragon Ember", rarity: "Legendary", chance: 0.8, color: "#dc2626" },
    { id: "r-n-dragon", type: "name", itemId: "dragon-fire", label: "Dragon Flame", rarity: "Legendary", chance: 0.8, color: "#fb923c" },
    { id: "r-c350", type: "candy", amount: 350, label: "350 Jackpot", rarity: "Legendary", chance: 0.6, color: "#facc15" }
  ];

  const MISSIONS = [
    { id: "daily-checkin", title: "Daily Check-In", desc: "Open Leitostrap to claim your 24h festive bonus", reward: 40, target: 1, key: "checkin" },
    { id: "play-roblox", title: "Play Roblox", desc: "Launch or play a Roblox experience while Leitostrap is running", reward: 60, target: 1, key: "roblox" },
    { id: "apply-fflags", title: "Apply FFlags", desc: "Apply any FFlag preset from Hub or FFlag Editor", reward: 50, target: 1, key: "fflags" },
    { id: "usage-30m", title: "Use Leitostrap 30m", desc: "Stay active in Leitostrap for 30 minutes", reward: 100, target: 30, key: "minutes" }
  ];

  const DAY_MS = 24 * 60 * 60 * 1000;
  let globalClock = {
    utcOffsetMs: 0,
    dayKey: "",
    weekKey: "",
    monthKey: "",
    nextUtcResetMs: 0,
    dayOfMonth: new Date().getUTCDate()
  };

  function utcNowMs() {
    return Date.now() + (globalClock.utcOffsetMs || 0);
  }

  function todayKey() {
    if (globalClock.dayKey) return globalClock.dayKey;
    const d = new Date(utcNowMs());
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  }

  function currentWeekKey() {
    if (globalClock.weekKey) return globalClock.weekKey;
    const d = new Date(utcNowMs());
    const dayIdx = (d.getUTCDay() + 6) % 7;
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dayIdx));
    return `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, "0")}-${String(monday.getUTCDate()).padStart(2, "0")}`;
  }

  function currentMonthKey() {
    if (globalClock.monthKey) return globalClock.monthKey;
    return todayKey().slice(0, 7);
  }

  function setGlobalClock(clock) {
    if (!clock) return;
    const srvNow = Number(clock.utc_now_ms || 0);
    if (srvNow > 0) globalClock.utcOffsetMs = srvNow - Date.now();
    if (clock.day_key) globalClock.dayKey = clock.day_key;
    if (clock.week_key) globalClock.weekKey = clock.week_key;
    if (clock.month_key) globalClock.monthKey = clock.month_key;
    if (clock.next_utc_reset_ms) globalClock.nextUtcResetMs = Number(clock.next_utc_reset_ms);
    if (clock.day_of_month) globalClock.dayOfMonth = Number(clock.day_of_month);
    ensure24hReset();
    window.dispatchEvent(new CustomEvent("leito:cosmetics-changed"));
  }

  function getUnlockedAdventDay() {
    if (globalClock.dayKey) {
      const m = Number(globalClock.dayKey.slice(5, 7));
      const d = Number(globalClock.dayKey.slice(8, 10));
      return m === 12 ? Math.min(25, Math.max(1, d)) : 25;
    }
    const now = new Date(utcNowMs());
    return now.getUTCMonth() === 11 ? Math.min(25, now.getUTCDate()) : 25;
  }

  // The host fetches the account state right after load. Until that answer
  // arrives (or a timeout proves it is never coming) local state must not be
  // pushed: on a fresh origin it is still the default state, and pushing it
  // would overwrite everything the account owns on the server.
  let hydrationDone = false;
  let hydrationTimer = 0;
  let pendingSync = false;

  function markHydrated() {
    if (hydrationDone) return;
    hydrationDone = true;
    if (hydrationTimer) {
      window.clearTimeout(hydrationTimer);
      hydrationTimer = 0;
    }
    if (pendingSync) {
      pendingSync = false;
      syncCurrentAccountStats();
    }
  }

  hydrationTimer = window.setTimeout(markHydrated, 10000);

  function getState() {
    const def = {
      candies: 0,
      lifetimeCandies: 0,
      equippedFrame: "none",
      equippedNameStyle: "none",
      unlockedFrames: ["none"],
      unlockedNames: ["none"],
      claimedAdvent: [],
      claimedDec31: false,
      knownFFlagKeys: [],
      missionProgress: { checkin: 1, roblox: 0, fflags: 0, minutes: 0 },
      claimedMissions: [],
      resetCycleDay: todayKey()
    };
    const saved = window.APP.getJson("leito_event_state", null);
    if (!saved) {
      window.APP.setJson("leito_event_state", def);
      return def;
    }
    const merged = Object.assign({}, def, saved);
    merged.unlockedFrames = Array.from(new Set(["none"].concat(saved.unlockedFrames || [])));
    merged.unlockedNames = Array.from(new Set(["none"].concat(saved.unlockedNames || [])));
    merged.claimedAdvent = Array.isArray(saved.claimedAdvent) ? saved.claimedAdvent : [];
    merged.knownFFlagKeys = Array.isArray(saved.knownFFlagKeys) ? saved.knownFFlagKeys : [];
    merged.claimedDec31 = Boolean(saved.claimedDec31);
    merged.claimedMissions = Array.isArray(saved.claimedMissions) ? saved.claimedMissions : [];
    merged.missionProgress = Object.assign({}, def.missionProgress, saved.missionProgress || {});
    if (!merged.resetCycleDay) merged.resetCycleDay = todayKey();
    return merged;
  }

  function recordUniqueFFlags(fflagsObj) {
    if (!fflagsObj || typeof fflagsObj !== "object") return 0;
    const keys = Object.keys(fflagsObj).filter((k) => k && k.trim() !== "");
    if (!keys.length) return 0;
    const st = getState();
    const seen = new Set(st.knownFFlagKeys || []);
    let added = 0;
    keys.forEach((k) => {
      if (!seen.has(k)) {
        seen.add(k);
        added++;
      }
    });
    if (added > 0) {
      st.knownFFlagKeys = Array.from(seen);
      window.APP.setJson("leito_event_state", st);
    }
    return (st.knownFFlagKeys || []).length;
  }

  function isDec31Today() {
    const dk = todayKey();
    return dk.endsWith("-12-31");
  }

  function claimDec31Gift() {
    if (!isDec31Today()) return null;
    const st = getState();
    if (st.claimedDec31) return null;
    st.claimedDec31 = true;
    st.candies = (st.candies || 0) + 250;
    st.lifetimeCandies = (st.lifetimeCandies || 0) + 250;
    if (!st.unlockedFrames.includes("newyear-eclipse")) st.unlockedFrames.push("newyear-eclipse");
    if (!st.unlockedNames.includes("newyear-gold")) st.unlockedNames.push("newyear-gold");
    st.equippedFrame = "newyear-eclipse";
    st.equippedNameStyle = "newyear-gold";
    saveState(st);
    return { frame: "New Year Eclipse", name: "2027 Royal Eve", candies: 250 };
  }

  function syncTopTimeFrames(accounts) {
    const acc = window.APP.getJson("leito_account", null);
    if (!acc || !acc.id || !Array.isArray(accounts) || !accounts.length) return;
    const sorted = [...accounts].sort((a, b) => Number(b.totalMinutes || 0) - Number(a.totalMinutes || 0));
    const idx = sorted.findIndex((x) => String(x.id) === String(acc.id));
    const earned = idx === 0 ? "top1-time" : idx === 1 ? "top2-time" : idx === 2 ? "top3-time" : null;
    const topIds = ["top1-time", "top2-time", "top3-time"];

    const st = getState();
    let changed = false;
    topIds.forEach((tid) => {
      const has = st.unlockedFrames.includes(tid);
      if (tid === earned && !has) {
        st.unlockedFrames.push(tid);
        changed = true;
      } else if (tid !== earned && has) {
        st.unlockedFrames = st.unlockedFrames.filter((f) => f !== tid);
        if (st.equippedFrame === tid) st.equippedFrame = "none";
        changed = true;
      }
    });
    if (changed) {
      window.APP.setJson("leito_event_state", st);
      window.dispatchEvent(new CustomEvent("leito:cosmetics-changed", { detail: st }));
    }
  }

  function saveState(st) {
    window.APP.setJson("leito_event_state", st);
    syncCurrentAccountStats();
    window.dispatchEvent(new CustomEvent("leito:cosmetics-changed", { detail: st }));
  }

  function ensure24hReset() {
    const st = getState();
    const curDay = todayKey();
    if (st.resetCycleDay !== curDay) {
      st.resetCycleDay = curDay;
      st.missionProgress = { checkin: 1, roblox: 0, fflags: 0, minutes: 0 };
      st.claimedMissions = [];
      saveState(st);
      return true;
    }
    return false;
  }

  function getResetCountdown() {
    const now = utcNowMs();
    let target = globalClock.nextUtcResetMs;
    if (!target || target <= now) {
      const d = new Date(now);
      target = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0);
      globalClock.nextUtcResetMs = target;
    }
    const diff = Math.max(0, target - now);
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function syncCurrentAccountStats() {
    if (!hydrationDone) {
      pendingSync = true;
      return;
    }
    const acc = window.APP.getJson("leito_account", null);
    if (!acc || !acc.signedIn || !acc.id) return;
    const st = getState();
    const usage = getUsageStats();
    const wSum = (usage.weeklyMinutes || []).reduce((a, b) => a + (b || 0), 0);
    const mergedFF = window.APP.collectMergedFFlagsObject ? window.APP.collectMergedFFlagsObject() : {};
    const uniqueFFCount = Math.max(recordUniqueFFlags(mergedFF), (st.knownFFlagKeys || []).length, window.APP.fflagCount || 0);
    window.APP.sendHost({
      type: "syncAccountStats",
      id: acc.id,
      username: acc.username || "",
      globalName: acc.globalName || acc.username || "",
      avatarUrl: acc.avatarUrl || "",
      frame: st.equippedFrame || "none",
      nameStyle: st.equippedNameStyle || "none",
      unlockedFrames: st.unlockedFrames || ["none"],
      unlockedNames: st.unlockedNames || ["none"],
      claimedAdvent: st.claimedAdvent || [],
      claimedMissions: st.claimedMissions || [],
      missionProgress: st.missionProgress || { checkin: 1, roblox: 0, fflags: 0, minutes: 0 },
      resetCycleDay: st.resetCycleDay || todayKey(),
      totalMinutes: Math.floor(usage.totalMinutes || 0),
      todayMinutes: Math.floor(usage.todayMinutes || 0),
      weeklyMinutes: Math.floor(wSum),
      monthlyMinutes: Math.floor(usage.monthlyMinutes || usage.totalMinutes || 0),
      totalMinutesExact: Number((usage.totalMinutes || 0).toFixed(2)),
      todayMinutesExact: Number((usage.todayMinutes || 0).toFixed(2)),
      weeklyMinutesExact: Number(wSum.toFixed(2)),
      monthlyMinutesExact: Number((usage.monthlyMinutes || usage.totalMinutes || 0).toFixed(2)),
      weeklyDailyMinutes: usage.weeklyMinutes || [0, 0, 0, 0, 0, 0, 0],
      dayKey: usage.lastTickKey || todayKey(),
      weekKey: usage.lastWeekKey || currentWeekKey(),
      monthKey: usage.lastMonthKey || currentMonthKey(),
      fflagsCount: uniqueFFCount,
      candiesCurrent: st.candies || 0,
      candies: st.lifetimeCandies || st.candies || 0
    });
  }

  function hydrateFromSupabase(row) {
    if (!row || !row.discord_id) return;
    const acc = window.APP.getJson("leito_account", null);
    if (acc && acc.id && String(acc.id) !== String(row.discord_id)) return;

    const st = getState();
    const curDay = todayKey();
    const rFrames = Array.isArray(row.unlocked_frames) ? row.unlocked_frames : [];
    const rNames = Array.isArray(row.unlocked_names) ? row.unlocked_names : [];
    const rAdvent = Array.isArray(row.claimed_advent) ? row.claimed_advent : [];

    st.unlockedFrames = Array.from(new Set(["none", ...st.unlockedFrames, ...rFrames]));
    st.unlockedNames = Array.from(new Set(["none", ...st.unlockedNames, ...rNames]));
    st.claimedAdvent = Array.from(new Set([...st.claimedAdvent, ...rAdvent]));
    // The server is only allowed to fill gaps, never to take something away
    // from the local state (an empty/stale row must not unequip or unearn).
    if (st.equippedFrame === "none" && row.equipped_frame && st.unlockedFrames.includes(row.equipped_frame)) st.equippedFrame = row.equipped_frame;
    if (st.equippedNameStyle === "none" && row.equipped_name_style && st.unlockedNames.includes(row.equipped_name_style)) st.equippedNameStyle = row.equipped_name_style;
    if (Number.isFinite(row.candies)) st.candies = Math.max(st.candies || 0, Number(row.candies));
    if (Number.isFinite(row.lifetime_candies)) st.lifetimeCandies = Math.max(st.lifetimeCandies || 0, Number(row.lifetime_candies));

    if (row.reset_cycle_day === curDay) {
      const rClaimedM = Array.isArray(row.claimed_missions) ? row.claimed_missions : [];
      st.claimedMissions = Array.from(new Set([...st.claimedMissions, ...rClaimedM]));
      const rProg = row.mission_progress && typeof row.mission_progress === "object" ? row.mission_progress : {};
      st.missionProgress = {
        checkin: Math.max(1, Number(rProg.checkin || 1), Number(st.missionProgress.checkin || 1)),
        roblox: Math.max(Number(rProg.roblox || 0), Number(st.missionProgress.roblox || 0)),
        fflags: Math.max(Number(rProg.fflags || 0), Number(st.missionProgress.fflags || 0)),
        minutes: Math.max(Number(rProg.minutes || 0), Number(st.missionProgress.minutes || 0))
      };
      st.resetCycleDay = curDay;
    }

    const usage = getUsageStats();
    const wKey = currentWeekKey();
    const mKey = currentMonthKey();
    if (Number.isFinite(row.total_minutes)) usage.totalMinutes = Math.max(usage.totalMinutes || 0, Number(row.total_minutes));
    if (row.day_key === curDay && Number.isFinite(row.today_minutes)) {
      usage.todayMinutes = Math.max(usage.todayMinutes || 0, Number(row.today_minutes));
    }
    if (row.month_key === mKey && Number.isFinite(row.monthly_minutes)) {
      usage.monthlyMinutes = Math.max(usage.monthlyMinutes || 0, Number(row.monthly_minutes));
    }
    if (row.week_key === wKey && Array.isArray(row.weekly_daily_minutes) && row.weekly_daily_minutes.length === 7) {
      usage.weeklyMinutes = usage.weeklyMinutes.map((v, i) => Math.max(v || 0, Number(row.weekly_daily_minutes[i] || 0)));
      usage.lastWeekKey = wKey;
    }
    window.APP.setJson("leito_usage_stats", usage);
    window.APP.setJson("leito_event_state", st);
    window.dispatchEvent(new CustomEvent("leito:cosmetics-changed", { detail: st }));
    window.dispatchEvent(new CustomEvent("leito:usage-updated", { detail: usage }));
  }

  function equipFrame(id) {
    const st = getState();
    if (!st.unlockedFrames.includes(id)) return false;
    st.equippedFrame = id;
    saveState(st);
    return true;
  }

  function equipNameStyle(id) {
    const st = getState();
    if (!st.unlockedNames.includes(id)) return false;
    st.equippedNameStyle = id;
    saveState(st);
    return true;
  }

  function recordMissionProgress(key, val, increment) {
    ensure24hReset();
    const st = getState();
    const prev = st.missionProgress[key] || 0;
    st.missionProgress[key] = increment ? prev + val : Math.max(prev, val);
    saveState(st);
  }

  function claimMission(id) {
    ensure24hReset();
    const st = getState();
    const m = MISSIONS.find((x) => x.id === id);
    if (!m || st.claimedMissions.includes(id)) return false;
    const prog = st.missionProgress[m.key] || 0;
    if (prog < m.target) return false;
    st.claimedMissions.push(id);
    st.candies = (st.candies || 0) + m.reward;
    st.lifetimeCandies = (st.lifetimeCandies || 0) + m.reward;
    saveState(st);
    return m.reward;
  }

  function claimAdventDay(day) {
    const st = getState();
    const entry = ADVENT_REWARDS.find((d) => d.day === day);
    if (!entry || st.claimedAdvent.includes(day)) return null;
    st.claimedAdvent.push(day);
    if (entry.type === "candy") {
      st.candies = (st.candies || 0) + entry.amount;
      st.lifetimeCandies = (st.lifetimeCandies || 0) + entry.amount;
    } else if (entry.type === "frame") {
      if (!st.unlockedFrames.includes(entry.id)) st.unlockedFrames.push(entry.id);
      st.equippedFrame = entry.id;
    } else if (entry.type === "name") {
      if (!st.unlockedNames.includes(entry.id)) st.unlockedNames.push(entry.id);
      st.equippedNameStyle = entry.id;
    }
    saveState(st);
    return entry;
  }

  function claimAllAdventDays() {
    const st = getState();
    const unlockedUntil = getUnlockedAdventDay();
    const claimed = [];
    ADVENT_REWARDS.forEach((entry) => {
      if (entry.day > unlockedUntil || st.claimedAdvent.includes(entry.day)) return;
      st.claimedAdvent.push(entry.day);
      if (entry.type === "candy") {
        st.candies = (st.candies || 0) + entry.amount;
        st.lifetimeCandies = (st.lifetimeCandies || 0) + entry.amount;
      } else if (entry.type === "frame") {
        if (!st.unlockedFrames.includes(entry.id)) st.unlockedFrames.push(entry.id);
        st.equippedFrame = entry.id;
      } else if (entry.type === "name") {
        if (!st.unlockedNames.includes(entry.id)) st.unlockedNames.push(entry.id);
        st.equippedNameStyle = entry.id;
      }
      claimed.push(entry);
    });
    if (claimed.length > 0) saveState(st);
    return claimed;
  }

  function pickWeightedRoulettePrize() {
    const total = ROULETTE_POOL.reduce((acc, it) => acc + (it.chance || 1), 0);
    let roll = Math.random() * total;
    for (const item of ROULETTE_POOL) {
      roll -= (item.chance || 1);
      if (roll <= 0) return item;
    }
    return ROULETTE_POOL[0];
  }

  function spinRoulette() {
    const st = getState();
    if (st.candies < 100) return null;
    st.candies -= 100;
    const prize = pickWeightedRoulettePrize();
    if (prize.type === "candy") {
      st.candies += prize.amount;
      st.lifetimeCandies = (st.lifetimeCandies || 0) + prize.amount;
    } else if (prize.type === "frame") {
      if (!st.unlockedFrames.includes(prize.itemId)) st.unlockedFrames.push(prize.itemId);
    } else if (prize.type === "name") {
      if (!st.unlockedNames.includes(prize.itemId)) st.unlockedNames.push(prize.itemId);
    }
    saveState(st);
    return prize;
  }

  function getUsageStats() {
    const curDay = todayKey();
    const curWeek = currentWeekKey();
    const curMonth = currentMonthKey();
    const def = {
      totalMinutes: 0,
      todayMinutes: 0,
      monthlyMinutes: 0,
      weeklyMinutes: [0, 0, 0, 0, 0, 0, 0],
      lastTickKey: curDay,
      lastWeekKey: curWeek,
      lastMonthKey: curMonth
    };
    const saved = window.APP.getJson("leito_usage_stats", null);
    if (!saved) {
      window.APP.setJson("leito_usage_stats", def);
      return def;
    }
    const merged = Object.assign({}, def, saved);
    if (!Array.isArray(merged.weeklyMinutes) || merged.weeklyMinutes.length !== 7) {
      merged.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
    }
    return merged;
  }

  let wholeMinuteAcc = 0;

  function tickUsageDelta(deltaMinutes, skipEvent) {
    ensure24hReset();
    const st = getUsageStats();
    const tKey = todayKey();
    const wKey = currentWeekKey();
    const mKey = currentMonthKey();
    const dNow = new Date(utcNowMs());
    const dayIdx = (dNow.getUTCDay() + 6) % 7;

    if (st.lastTickKey !== tKey) {
      st.todayMinutes = 0;
      st.lastTickKey = tKey;
    }
    if (st.lastWeekKey !== wKey) {
      st.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
      st.lastWeekKey = wKey;
    }
    if (st.lastMonthKey !== mKey) {
      st.monthlyMinutes = 0;
      st.lastMonthKey = mKey;
    }

    st.totalMinutes = Number((st.totalMinutes + deltaMinutes).toFixed(3));
    st.todayMinutes = Number((st.todayMinutes + deltaMinutes).toFixed(3));
    st.monthlyMinutes = Number((st.monthlyMinutes + deltaMinutes).toFixed(3));
    st.weeklyMinutes[dayIdx] = Number(((st.weeklyMinutes[dayIdx] || 0) + deltaMinutes).toFixed(3));
    window.APP.setJson("leito_usage_stats", st);

    wholeMinuteAcc += deltaMinutes;
    if (wholeMinuteAcc >= 1) {
      const whole = Math.floor(wholeMinuteAcc);
      wholeMinuteAcc -= whole;
      recordMissionProgress("minutes", whole, true);
    } else {
      syncCurrentAccountStats();
    }

    if (!skipEvent) {
      window.dispatchEvent(new CustomEvent("leito:usage-updated", { detail: st }));
    }
  }

  function formatMinutes(mins) {
    const m = Math.max(0, Math.round(mins || 0));
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
  }

  function getFrameSvg(frameId) {
    if (!frameId || frameId === "none") return "";
    if (frameId === "santa-hat") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgSanta" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ef4444"/><stop offset="100%" stop-color="#991b1b"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgSanta)" stroke-width="3.2"/>
        <circle cx="32" cy="32" r="29.5" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1" stroke-dasharray="3 4"/>
        <path d="M14 17 C18 2 37 -1 51 8 L50 17 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1"/>
        <path d="M48 7 C55 9 57 15 53 19" fill="none" stroke="#dc2626" stroke-width="4.2" stroke-linecap="round"/>
        <circle cx="54" cy="19" r="4.2" fill="#ffffff"/>
        <rect x="12" y="13" width="39" height="6.8" rx="3.4" fill="#ffffff"/>
      </svg>`;
    }
    if (frameId === "snow-cap") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgSnowCap" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgSnowCap)" stroke-width="2.8"/>
        <path d="M9 22 C13 8 23 4 32 4 C42 4 51 9 55 21 C49 24 46 19 41 23 C37 26 34 19 30 23 C25 26 21 19 16 23 Z" fill="#f0f9ff"/>
        <path d="M17 22 L19.5 30 L22 22 Z M41 22 L43.5 31 L46 22 Z M29 22 L31.5 29 L34 22 Z" fill="#bae6fd"/>
        <path d="M12 46 L16 46 M14 44 L14 48 M49 44 L53 44 M51 42 L51 46" stroke="#e0f2fe" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
    }
    if (frameId === "frost-wreath") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#16a34a" stroke-width="3.4"/>
        <circle cx="32" cy="32" r="29.5" fill="none" stroke="#86efac" stroke-width="1.2" stroke-dasharray="5 3"/>
        <path d="M19 9 Q9 12 7 22 Q15 19 19 9 Z M45 9 Q55 12 57 22 Q49 19 45 9 Z" fill="#22c55e"/>
        <path d="M19 55 Q9 52 7 42 Q15 45 19 55 Z M45 55 Q55 52 57 42 Q49 45 45 55 Z" fill="#15803d"/>
        <circle cx="32" cy="6" r="3" fill="#ef4444"/><circle cx="27.5" cy="8" r="2.2" fill="#dc2626"/><circle cx="36.5" cy="8" r="2.2" fill="#dc2626"/>
      </svg>`;
    }
    if (frameId === "candy-cane") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27.2" fill="none" stroke="#ffffff" stroke-width="3.8"/>
        <circle cx="32" cy="32" r="27.2" fill="none" stroke="#ef4444" stroke-width="3.8" stroke-dasharray="7 7"/>
        <path d="M22 54 L32 58 L42 54 L36 62 L28 62 Z" fill="#ef4444"/>
        <circle cx="32" cy="57" r="2.6" fill="#22c55e"/>
      </svg>`;
    }
    if (frameId === "snowglobe-ring") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27.5" fill="none" stroke="#bae6fd" stroke-width="2.8"/>
        <path d="M12 22 A21 21 0 0 1 28 10" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="49" cy="18" r="2" fill="#ffffff"/><circle cx="15" cy="43" r="1.8" fill="#ffffff"/>
        <path d="M17 55 H47 L44 61 H20 Z" fill="#b91c1c" stroke="#fca5a5" stroke-width="0.9"/>
      </svg>`;
    }
    if (frameId === "north-star") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#fde047" stroke-width="2.6"/>
        <circle cx="32" cy="32" r="29.8" fill="none" stroke="rgba(254,240,138,0.45)" stroke-width="1" stroke-dasharray="2 5"/>
        <path d="M32 -1 L35 7 L43 10 L35 13 L32 21 L29 13 L21 10 L29 7 Z" fill="#fef08a"/>
        <path d="M12 50 L14 54 L18 52 L14 50 Z M52 50 L50 54 L46 52 L50 50 Z" fill="#fde047"/>
      </svg>`;
    }
    if (frameId === "aurora-ring") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgAur" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#a78bfa"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgAur)" stroke-width="3.5"/>
        <path d="M8 26 C14 10 50 10 56 26" fill="none" stroke="#6ee7b7" stroke-width="1.6" opacity=".8"/>
        <path d="M10 40 C16 54 48 54 54 40" fill="none" stroke="#c4b5fd" stroke-width="1.6" opacity=".8"/>
      </svg>`;
    }
    if (frameId === "crimson-flame") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgFire" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#b91c1c"/><stop offset="55%" stop-color="#f97316"/><stop offset="100%" stop-color="#facc15"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgFire)" stroke-width="3.4"/>
        <path d="M32 0 C37 6 39 11 32 15 C25 11 27 6 32 0 Z" fill="#fb923c"/>
        <path d="M12 15 C15 9 20 11 19 16 Z M52 15 C49 9 44 11 45 16 Z" fill="#ef4444"/>
      </svg>`;
    }
    if (frameId === "cyber-neon") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#a855f7" stroke-width="2.6"/>
        <path d="M10 20 V10 H20 M44 10 H54 V20 M10 44 V54 H20 M44 54 H54 V44" fill="none" stroke="#22d3ee" stroke-width="2.4" stroke-linecap="square"/>
      </svg>`;
    }
    if (frameId === "royal-gold") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgRoy" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgRoy)" stroke-width="3.4"/>
        <path d="M19 13 L23 2 L32 8 L41 2 L45 13 Z" fill="#facc15" stroke="#92400e" stroke-width="0.9"/>
        <circle cx="32" cy="8.5" r="1.8" fill="#ef4444"/>
      </svg>`;
    }
    if (frameId === "midnight-prism") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgPrism" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f472b6"/><stop offset="50%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#34d399"/></linearGradient></defs>
        <polygon points="32,2 56,16 56,48 32,62 8,48 8,16" fill="none" stroke="url(#cgPrism)" stroke-width="3"/>
        <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
      </svg>`;
    }
    if (frameId === "emerald-crown") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgEmer" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgEmer)" stroke-width="3.2"/>
        <path d="M21 12 L25 3 L32 9 L39 3 L43 12 Z" fill="#34d399" stroke="#ecfdf5" stroke-width="0.9"/>
        <path d="M12 46 Q22 57 32 58 Q42 57 52 46" fill="none" stroke="#6ee7b7" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    }
    if (frameId === "void-obsidian") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#7c3aed" stroke-width="3.2"/>
        <path d="M15 17 C8 8 16 2 23 9 M49 17 C56 8 48 2 41 9" fill="#4c1d95" stroke="#c4b5fd" stroke-width="1.3"/>
        <circle cx="32" cy="32" r="30" fill="none" stroke="#a78bfa" stroke-width="1" stroke-dasharray="12 6"/>
      </svg>`;
    }
    if (frameId === "sakura-blossom") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#f472b6" stroke-width="2.8"/>
        <circle cx="15" cy="14" r="3.2" fill="#fbcfe8"/><circle cx="19" cy="11" r="2.6" fill="#f9a8d4"/>
        <circle cx="49" cy="49" r="3.2" fill="#fbcfe8"/><circle cx="45" cy="52" r="2.6" fill="#f9a8d4"/>
        <circle cx="48" cy="14" r="2.2" fill="#f472b6"/>
      </svg>`;
    }
    if (frameId === "cyber-katana") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#06b6d4" stroke-width="3"/>
        <path d="M6 56 L58 6" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M11 47 L17 53" stroke="#f43f5e" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }
    if (frameId === "celestial-wings") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#fde047" stroke-width="3"/>
        <path d="M7 30 C1 22 4 12 14 16 C9 22 11 27 14 33 Z" fill="#fef08a"/>
        <path d="M57 30 C63 22 60 12 50 16 C55 22 53 27 50 33 Z" fill="#fef08a"/>
        <ellipse cx="32" cy="5" rx="9" ry="2.4" fill="none" stroke="#fef08a" stroke-width="1.6"/>
      </svg>`;
    }
    if (frameId === "dragon-ember") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#dc2626" stroke-width="3.4"/>
        <path d="M12 18 L6 6 L20 12 Z M52 18 L58 6 L44 12 Z" fill="#f97316" stroke="#7f1d1d" stroke-width="1"/>
        <path d="M22 57 L32 63 L42 57" fill="none" stroke="#facc15" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
    }
    if (frameId === "newyear-eclipse") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgNy" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#fb7185"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgNy)" stroke-width="3.6"/>
        <circle cx="32" cy="32" r="30.2" fill="none" stroke="#fef08a" stroke-width="1.2" stroke-dasharray="6 4"/>
        <path d="M32 -1 L34.5 6 L41 8.5 L34.5 11 L32 18 L29.5 11 L23 8.5 L29.5 6 Z" fill="#fef08a"/>
      </svg>`;
    }
    if (frameId === "top1-time") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgTop1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#fde047"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgTop1)" stroke-width="3.8"/>
        <path d="M18 12 L23 1 L32 8 L41 1 L46 12 Z" fill="#facc15" stroke="#fffbeb" stroke-width="1"/>
        <path d="M10 44 Q20 58 32 59 Q44 58 54 44" fill="none" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`;
    }
    if (frameId === "top2-time") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgTop2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="50%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#94a3b8"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgTop2)" stroke-width="3.4"/>
        <path d="M22 11 L26 3 L32 8 L38 3 L42 11 Z" fill="#e2e8f0" stroke="#64748b" stroke-width="0.8"/>
      </svg>`;
    }
    if (frameId === "top3-time") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgTop3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fdba74"/><stop offset="50%" stop-color="#ea580c"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgTop3)" stroke-width="3.2"/>
        <path d="M23 11 L27 4 L32 8.5 L37 4 L41 11 Z" fill="#fb923c"/>
      </svg>`;
    }
    return "";
  }

  function getNameBadgeHtml(badgeKind) {
    if (!badgeKind) return "";
    if (badgeKind === "hat") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 15c1.5-6 7-10 14-7l2 7H4Z" fill="#ef4444"/><rect x="3" y="14" width="17" height="3.5" rx="1.7" fill="#fff"/><circle cx="20" cy="11" r="2.2" fill="#fff"/></svg></span>`;
    }
    if (badgeKind === "snow") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#bae6fd" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M4.5 7l15 10M19.5 7l-15 10"/></svg></span>`;
    }
    if (badgeKind === "holly") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3c4 3 4 8 0 11c-4-3-4-8 0-11Z" fill="#22c55e"/><circle cx="9.5" cy="15" r="2.8" fill="#ef4444"/><circle cx="14.5" cy="15" r="2.8" fill="#dc2626"/></svg></span>`;
    }
    if (badgeKind === "crystal") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><polygon points="12,2 20,9 12,22 4,9" fill="#38bdf8"/><polygon points="12,2 16,9 12,22" fill="#bae6fd" opacity=".7"/></svg></span>`;
    }
    if (badgeKind === "candy") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 20V9a4 4 0 0 1 8 0" fill="none" stroke="#fb7185" stroke-width="3.2" stroke-linecap="round"/><path d="M8 14h2" stroke="#fff" stroke-width="2.5"/></svg></span>`;
    }
    if (badgeKind === "crown") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#facc15"><path d="M3 18L2 7l5.5 4.5L12 5l4.5 6.5L22 7l-1 11H3Z"/></svg></span>`;
    }
    if (badgeKind === "star") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#34d399"><path d="M12 2l2.6 6.8L22 11l-7.4 2.2L12 22l-2.6-8.8L2 11l7.4-2.2Z"/></svg></span>`;
    }
    if (badgeKind === "bolt") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#f472b6"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8Z"/></svg></span>`;
    }
    if (badgeKind === "moon") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#a78bfa"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z"/></svg></span>`;
    }
    if (badgeKind === "cherry") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3c2 3 4 6 4 9" stroke="#4ade80" stroke-width="1.8" fill="none"/><circle cx="9" cy="15" r="3.5" fill="#f472b6"/><circle cx="16" cy="16" r="3.5" fill="#fb7185"/></svg></span>`;
    }
    if (badgeKind === "shield") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#10b981"><path d="M12 2l8 3.5V11c0 5.2-3.4 9.7-8 11-4.6-1.3-8-5.8-8-11V5.5L12 2Z"/></svg></span>`;
    }
    if (badgeKind === "flame") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#fb923c"><path d="M12 2c3 4 6 7 6 12a6 6 0 1 1-12 0c0-3 1.5-5.5 3-7 0 2.5 1.5 3.5 3 3.5 0-3 0-5.5 0-8.5Z"/></svg></span>`;
    }
    if (badgeKind === "wings") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#fde047"><path d="M2 8c3 0 6 2 8 5-2 2-5 3-8 2 2-2 1-5 0-7Zm20 0c-3 0-6 2-8 5 2 2 5 3 8 2-2-2-1-5 0-7Z"/></svg></span>`;
    }
    return "";
  }

  function renderAvatarHtml(acc, sizePx, frameOverride) {
    const st = getState();
    const frameId = frameOverride !== undefined ? frameOverride : st.equippedFrame;
    const hasUser = acc && acc.signedIn && (acc.globalName || acc.username);
    const label = hasUser ? (acc.globalName || acc.username) : "G";
    const initial = label.trim().charAt(0).toUpperCase();
    const inner = hasUser && acc.avatarUrl
      ? `<img src="${acc.avatarUrl}" alt="">`
      : hasUser
        ? `<span class="cos-av-initial">${initial}</span>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"/></svg>`;
    const svg = getFrameSvg(frameId);
    return `<span class="cos-avatar-wrap" style="width:${sizePx}px;height:${sizePx}px;"><span class="cos-avatar-core">${inner}</span>${svg}</span>`;
  }

  function applyNameStyle(el, text, styleOverride) {
    if (!el) return;
    const st = getState();
    const styleId = styleOverride !== undefined ? styleOverride : st.equippedNameStyle;
    const styleObj = NAME_STYLES.find((n) => n.id === styleId);
    NAME_STYLES.forEach((n) => { if (n.cls) el.classList.remove(n.cls); });
    el.textContent = "";
    const span = document.createElement("span");
    if (styleObj && styleObj.cls) span.className = styleObj.cls;
    span.textContent = text;
    el.appendChild(span);
    if (styleObj && styleObj.badge) {
      el.insertAdjacentHTML("beforeend", getNameBadgeHtml(styleObj.badge));
    }
  }

  function openCustomizeModal() {
    const acc = window.APP.getJson("leito_account", { signedIn: false, username: "", globalName: "" });
    const displayName = (acc && acc.signedIn && (acc.globalName || acc.username)) ? (acc.globalName || acc.username) : "Leitostrap User";

    function buildModalBody() {
      const st = getState();
      return `
        <div class="cos-preview-box">
          <div id="cosPrevAv">${renderAvatarHtml(acc, 64)}</div>
          <div>
            <div class="cos-prev-name streamer-blur" id="cosPrevName"></div>
            <div class="cos-prev-sub">Live profile appearance preview</div>
          </div>
        </div>
        <div class="cos-section-lbl">Avatar Frames</div>
        <div class="cos-grid">
          ${FRAMES.map((fr) => {
            const unlocked = st.unlockedFrames.includes(fr.id);
            const on = st.equippedFrame === fr.id;
            return `
              <button type="button" class="cos-item${on ? " is-on" : ""}${unlocked ? "" : " is-locked"}" data-pick-frame="${fr.id}" ${unlocked ? "" : "disabled"}>
                ${renderAvatarHtml(acc, 42, fr.id)}
                <span class="cos-item-name">${fr.label}</span>
                <span class="cos-item-tag">${unlocked ? (on ? "Equipped" : fr.rarity) : "Locked"}</span>
              </button>`;
          }).join("")}
        </div>
        <div class="cos-section-lbl" style="margin-top:16px;">Name Styles</div>
        <div class="cos-grid">
          ${NAME_STYLES.map((ns) => {
            const unlocked = st.unlockedNames.includes(ns.id);
            const on = st.equippedNameStyle === ns.id;
            return `
              <button type="button" class="cos-item${on ? " is-on" : ""}${unlocked ? "" : " is-locked"}" data-pick-name="${ns.id}" ${unlocked ? "" : "disabled"}>
                <span class="cos-name-sample"><span class="${ns.cls}">Abc</span>${getNameBadgeHtml(ns.badge)}</span>
                <span class="cos-item-name">${ns.label}</span>
                <span class="cos-item-tag">${unlocked ? (on ? "Equipped" : ns.rarity) : "Locked"}</span>
              </button>`;
          }).join("")}
        </div>`;
    }

    window.APP.openModal({
      title: "Customize Profile",
      subtitle: "Equip frames and name effects unlocked from Events and Roulette",
      bodyHtml: `<div id="cosModalContent">${buildModalBody()}</div>`,
      footerHtml: `<button type="button" class="btn btn-primary" id="cosDoneBtn">${window.ICONS.check}<span>Done</span></button>`,
      onMount(m) {
        const shell = m.querySelector(".modal-shell");
        if (shell) shell.classList.add("is-wide");
        const refresh = () => {
          const box = m.querySelector("#cosModalContent");
          box.innerHTML = buildModalBody();
          applyNameStyle(box.querySelector("#cosPrevName"), displayName);
          box.querySelectorAll("[data-pick-frame]").forEach((btn) => {
            btn.addEventListener("click", () => {
              if (equipFrame(btn.dataset.pickFrame)) {
                if (window.SOUNDS) window.SOUNDS.play("click");
                refresh();
              }
            });
          });
          box.querySelectorAll("[data-pick-name]").forEach((btn) => {
            btn.addEventListener("click", () => {
              if (equipNameStyle(btn.dataset.pickName)) {
                if (window.SOUNDS) window.SOUNDS.play("click");
                refresh();
              }
            });
          });
        };
        applyNameStyle(m.querySelector("#cosPrevName"), displayName);
        refresh();
        m.querySelector("#cosDoneBtn").addEventListener("click", window.APP.closeModal);
      }
    });
  }

  function openLeaderboardModal() {
    let period = "lifetime";
    let category = "usage";

    syncCurrentAccountStats();
    window.APP.sendHost({ type: "getLeaderboardData" });

    function buildRowsHtml() {
      const lb = window.APP.leaderboardData || { onlineMembers: 0, totalMembers: 0, accounts: [] };
      const acc = window.APP.getJson("leito_account", null);
      const st = getState();
      const usage = getUsageStats();

      const mapById = new Map();
      (lb.accounts || []).forEach((u) => {
        if (u && u.id) mapById.set(u.id, Object.assign({}, u));
      });

      if (acc && acc.signedIn && acc.id) {
        const wSum = (usage.weeklyMinutes || []).reduce((a, b) => a + (b || 0), 0);
        mapById.set(acc.id, {
          id: acc.id,
          username: acc.username || "",
          globalName: acc.globalName || acc.username || "",
          avatarUrl: acc.avatarUrl || "",
          frame: st.equippedFrame || "none",
          nameStyle: st.equippedNameStyle || "none",
          totalMinutes: usage.totalMinutes || 0,
          todayMinutes: usage.todayMinutes || 0,
          weeklyMinutes: wSum,
          monthlyMinutes: usage.monthlyMinutes || usage.totalMinutes || 0,
          fflagsCount: window.APP.fflagCount || 0,
          candies: st.lifetimeCandies || st.candies || 0
        });
      }

      const rows = Array.from(mapById.values()).map((u) => {
        let score = 0;
        if (category === "usage") {
          score = period === "today" ? (u.todayMinutes || 0) : period === "weekly" ? (u.weeklyMinutes || 0) : period === "monthly" ? (u.monthlyMinutes || 0) : (u.totalMinutes || 0);
        } else if (category === "flags") {
          score = u.fflagsCount || 0;
        } else {
          score = u.candies || 0;
        }
        return {
          id: u.id,
          name: u.globalName || u.username || "Discord User",
          username: u.username || "",
          avatarUrl: u.avatarUrl || "",
          frame: u.frame || "none",
          nstyle: u.nameStyle || "none",
          isSelf: Boolean(acc && acc.id && u.id === acc.id),
          val: score
        };
      });

      const t = (k, v) => (window.I18N ? window.I18N.t(k, v) : k);
      rows.sort((a, b) => b.val - a.val);
      const topRows = rows.slice(0, 100);

      const listHtml = topRows.length ? topRows.map((r, i) => {
        const fakeAcc = { signedIn: true, username: r.username || r.name, globalName: r.name, avatarUrl: r.avatarUrl };
        const nsObj = NAME_STYLES.find((n) => n.id === r.nstyle);
        const valText = category === "usage"
          ? formatMinutes(r.val)
          : category === "flags"
            ? `${Math.round(r.val).toLocaleString()} FFlags`
            : `${Math.round(r.val).toLocaleString()} ${t("candies")}`;
        return `
          <div class="lb-row${r.isSelf ? " is-self" : ""}">
            <span class="lb-rank lb-rank-${i + 1}">#${i + 1}</span>
            ${renderAvatarHtml(fakeAcc, 36, r.frame)}
            <div class="lb-user">
              <span class="lb-name"><span class="${nsObj?.cls || ""}">${r.name.replace(/</g, "&lt;")}</span>${getNameBadgeHtml(nsObj?.badge || "")}</span>
              ${r.isSelf ? `<span class="lb-you-pill">${t("you")}</span>` : ""}
            </div>
            <span class="lb-score">${valText}</span>
          </div>`;
      }).join("") : `
        <div class="custom-section-body" style="padding:28px;text-align:center;color:var(--fg3);">
          ${t("noAccounts")}
        </div>`;

      const catLabels = {
        usage: t("usageTime"),
        flags: t("fflagsImported"),
        candies: t("candies")
      };
      const perLabels = {
        today: t("today"),
        weekly: t("weekly"),
        monthly: t("monthly"),
        lifetime: t("lifetime")
      };

      return `
        <div class="lb-controls">
          <div class="seg-group">
            ${["usage", "flags", "candies"].map((cat) => `
              <button type="button" class="seg-btn${category === cat ? " is-on" : ""}" data-lb-cat="${cat}">
                ${catLabels[cat]}
              </button>`).join("")}
          </div>
          <div class="seg-group">
            ${["today", "weekly", "monthly", "lifetime"].map((p) => `
              <button type="button" class="seg-btn${period === p ? " is-on" : ""}" data-lb-per="${p}">
                ${perLabels[p]}
              </button>`).join("")}
          </div>
        </div>
        <div class="lb-list" style="max-height:360px;">${listHtml}</div>`;
    }

    const t = (k, v) => (window.I18N ? window.I18N.t(k, v) : k);
    window.APP.openModal({
      title: `${t("leaderboard")} · Top 100`,
      subtitle: t("leaderboardSub"),
      bodyHtml: `<div id="lbModalBody">${buildRowsHtml()}</div>`,
      footerHtml: `<button type="button" class="btn btn-secondary" id="lbRefreshBtn">${window.ICONS.arrowPath}<span>${t("refresh")}</span></button><button type="button" class="btn btn-primary" id="lbCloseBtn">${window.ICONS.xMark}<span>${t("close")}</span></button>`,
      onMount(m) {
        const shell = m.querySelector(".modal-shell");
        if (shell) shell.classList.add("is-wide");
        const box = m.querySelector("#lbModalBody");
        const wire = () => {
          box.querySelectorAll("[data-lb-cat]").forEach((b) => {
            b.addEventListener("click", () => {
              category = b.dataset.lbCat;
              if (window.SOUNDS) window.SOUNDS.play("click");
              box.innerHTML = buildRowsHtml();
              wire();
            });
          });
          box.querySelectorAll("[data-lb-per]").forEach((b) => {
            b.addEventListener("click", () => {
              period = b.dataset.lbPer;
              if (window.SOUNDS) window.SOUNDS.play("click");
              box.innerHTML = buildRowsHtml();
              wire();
            });
          });
        };
        const onLbUpdate = () => {
          if (!box.isConnected) {
            window.removeEventListener("leito:leaderboard-updated", onLbUpdate);
            return;
          }
          box.innerHTML = buildRowsHtml();
          wire();
        };
        window.addEventListener("leito:leaderboard-updated", onLbUpdate);
        wire();
        m.querySelector("#lbRefreshBtn").addEventListener("click", () => {
          syncCurrentAccountStats();
          window.APP.sendHost({ type: "getLeaderboardData" });
        });
        m.querySelector("#lbCloseBtn").addEventListener("click", () => {
          window.removeEventListener("leito:leaderboard-updated", onLbUpdate);
          window.APP.closeModal();
        });
      }
    });
  }

  ensure24hReset();
  let lastUsageFlush = Date.now();
  function flushElapsedUsage(skipEvent) {
    const now = Date.now();
    const diffMs = now - lastUsageFlush;
    if (diffMs < 1500) return;
    lastUsageFlush = now;
    if (!document.hidden) {
      tickUsageDelta(diffMs / 60000, skipEvent);
    }
  }
  window.setInterval(() => flushElapsedUsage(false), 15000);
  window.addEventListener("beforeunload", () => flushElapsedUsage(true));

  if (window.APP && window.APP.leaderboardData && Array.isArray(window.APP.leaderboardData.accounts)) {
    syncTopTimeFrames(window.APP.leaderboardData.accounts);
  }
  window.addEventListener("leito:leaderboard-updated", (e) => {
    const d = e.detail;
    if (d && Array.isArray(d.accounts)) syncTopTimeFrames(d.accounts);
  });
  window.addEventListener("leito:account-changed", () => {
    window.APP.sendHost({ type: "getLeaderboardData" });
  });

  window.addEventListener("leito:fflags-changed", () => {
    if (window.APP.collectMergedFFlagsObject) {
      recordUniqueFFlags(window.APP.collectMergedFFlagsObject());
    }
  });

  return {
    FRAMES,
    NAME_STYLES,
    ADVENT_REWARDS,
    ROULETTE_POOL,
    MISSIONS,
    getState,
    saveState,
    ensure24hReset,
    getResetCountdown,
    getUnlockedAdventDay,
    isDec31Today,
    claimDec31Gift,
    recordUniqueFFlags,
    setGlobalClock,
    hydrateFromSupabase,
    markHydrated,
    syncCurrentAccountStats,
    equipFrame,
    equipNameStyle,
    recordMissionProgress,
    claimMission,
    claimAdventDay,
    claimAllAdventDays,
    spinRoulette,
    getUsageStats,
    formatMinutes,
    renderAvatarHtml,
    applyNameStyle,
    openCustomizeModal,
    openLeaderboardModal
  };
})();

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
    { id: "emerald-crown", label: "Emerald Crown", rarity: "Rare" }
  ];

  const NAME_STYLES = [
    { id: "none", label: "Default", rarity: "Default", cls: "", badge: "" },
    { id: "santa-text", label: "Santa Claus", rarity: "Christmas", cls: "nstyle-santa", badge: "hat" },
    { id: "snowflake-shimmer", label: "Snowflake", rarity: "Christmas", cls: "nstyle-snow", badge: "snow" },
    { id: "festive-holly", label: "Festive Holly", rarity: "Christmas", cls: "nstyle-holly", badge: "holly" },
    { id: "frostbite-grad", label: "Frostbite", rarity: "Christmas", cls: "nstyle-frost", badge: "snow" },
    { id: "candycane-text", label: "Candy Mint", rarity: "Christmas", cls: "nstyle-candy", badge: "candy" },
    { id: "aurora-grad", label: "Aurora", rarity: "Exclusive", cls: "nstyle-aurora", badge: "star" },
    { id: "solar-gold", label: "Solar Gold", rarity: "Legendary", cls: "nstyle-gold", badge: "crown" },
    { id: "plasma-pink", label: "Plasma Neon", rarity: "Rare", cls: "nstyle-plasma", badge: "bolt" }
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
    { id: "r-c40", type: "candy", amount: 40, label: "40 Candies", rarity: "Common", color: "#5ac8fa" },
    { id: "r-santa", type: "frame", itemId: "santa-hat", label: "Santa Hat", rarity: "Christmas", color: "#ef4444" },
    { id: "r-aurora", type: "frame", itemId: "aurora-ring", label: "Aurora Halo", rarity: "Exclusive", color: "#34d399" },
    { id: "r-c75", type: "candy", amount: 75, label: "75 Candies", rarity: "Common", color: "#60a5fa" },
    { id: "r-snowcap", type: "frame", itemId: "snow-cap", label: "Snow Cap", rarity: "Christmas", color: "#bae6fd" },
    { id: "r-crimson", type: "frame", itemId: "crimson-flame", label: "Crimson Ember", rarity: "Exclusive", color: "#f97316" },
    { id: "r-n-aurora", type: "name", itemId: "aurora-grad", label: "Aurora Name", rarity: "Exclusive", color: "#2dd4bf" },
    { id: "r-cyber", type: "frame", itemId: "cyber-neon", label: "Cyber Pulse", rarity: "Exclusive", color: "#a855f7" },
    { id: "r-c150", type: "candy", amount: 150, label: "150 Candies", rarity: "Rare", color: "#f472b6" },
    { id: "r-emerald", type: "frame", itemId: "emerald-crown", label: "Emerald Crown", rarity: "Rare", color: "#10b981" },
    { id: "r-n-plasma", type: "name", itemId: "plasma-pink", label: "Plasma Name", rarity: "Rare", color: "#ec4899" },
    { id: "r-prism", type: "frame", itemId: "midnight-prism", label: "Midnight Prism", rarity: "Legendary", color: "#f59e0b" },
    { id: "r-c250", type: "candy", amount: 250, label: "250 Jackpot", rarity: "Legendary", color: "#facc15" }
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

  function getState() {
    const def = {
      candies: 0,
      lifetimeCandies: 0,
      equippedFrame: "none",
      equippedNameStyle: "none",
      unlockedFrames: ["none"],
      unlockedNames: ["none"],
      claimedAdvent: [],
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
    merged.claimedMissions = Array.isArray(saved.claimedMissions) ? saved.claimedMissions : [];
    merged.missionProgress = Object.assign({}, def.missionProgress, saved.missionProgress || {});
    if (!merged.resetCycleDay) merged.resetCycleDay = todayKey();
    return merged;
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
    const acc = window.APP.getJson("leito_account", null);
    if (!acc || !acc.signedIn || !acc.id) return;
    const st = getState();
    const usage = getUsageStats();
    const wSum = (usage.weeklyMinutes || []).reduce((a, b) => a + (b || 0), 0);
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
      fflagsCount: window.APP.fflagCount || 0,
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
    if (row.equipped_frame && st.unlockedFrames.includes(row.equipped_frame)) st.equippedFrame = row.equipped_frame;
    if (row.equipped_name_style && st.unlockedNames.includes(row.equipped_name_style)) st.equippedNameStyle = row.equipped_name_style;
    if (Number.isFinite(row.candies)) st.candies = Math.max(0, Number(row.candies));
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

  function spinRoulette() {
    const st = getState();
    if (st.candies < 100) return null;
    st.candies -= 100;
    const prize = ROULETTE_POOL[Math.floor(Math.random() * ROULETTE_POOL.length)];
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
        <circle cx="32" cy="32" r="27" fill="none" stroke="#ef4444" stroke-width="3"/>
        <circle cx="32" cy="32" r="24.5" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-dasharray="4 4"/>
        <path d="M16 14 C19 3 34 0 47 7 L49 14 Z" fill="#dc2626"/>
        <path d="M47 7 C52 9 54 14 52 17" fill="none" stroke="#dc2626" stroke-width="4" stroke-linecap="round"/>
        <circle cx="53" cy="17" r="4" fill="#ffffff"/>
        <rect x="13" y="11" width="36" height="6.5" rx="3.2" fill="#ffffff"/>
      </svg>`;
    }
    if (frameId === "snow-cap") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#7dd3fc" stroke-width="2.6"/>
        <path d="M10 21 C14 9 24 5 32 5 C41 5 50 10 54 20 C49 23 46 19 42 22 C38 25 35 19 31 22 C26 25 22 19 17 22 Z" fill="#f0f9ff"/>
        <path d="M18 21 L20 27 L22 21 Z M40 21 L42 28 L44 21 Z M29 21 L31 26 L33 21 Z" fill="#bae6fd"/>
        <circle cx="14" cy="48" r="2.1" fill="#ffffff"/>
        <circle cx="50" cy="46" r="1.8" fill="#e0f2fe"/>
      </svg>`;
    }
    if (frameId === "frost-wreath") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#38bdf8" stroke-width="2.8"/>
        <path d="M22 8 Q14 10 12 18 Q18 16 22 8 Z M42 8 Q50 10 52 18 Q46 16 42 8 Z" fill="#22c55e"/>
        <path d="M22 56 Q14 54 12 46 Q18 48 22 56 Z M42 56 Q50 54 52 46 Q46 48 42 56 Z" fill="#16a34a"/>
        <circle cx="32" cy="7" r="2.6" fill="#ef4444"/><circle cx="28" cy="8.5" r="2" fill="#dc2626"/><circle cx="36" cy="8.5" r="2" fill="#dc2626"/>
        <path d="M51 12 L55 12 M53 10 L53 14" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`;
    }
    if (frameId === "candy-cane") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#ffffff" stroke-width="3.2"/>
        <circle cx="32" cy="32" r="27" fill="none" stroke="#ef4444" stroke-width="3.2" stroke-dasharray="6 6"/>
        <circle cx="32" cy="57" r="3" fill="#ef4444"/>
        <path d="M26 57 L32 53 L38 57 L32 61 Z" fill="#22c55e"/>
      </svg>`;
    }
    if (frameId === "snowglobe-ring") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27.5" fill="none" stroke="#bae6fd" stroke-width="2.4"/>
        <path d="M13 22 A21 21 0 0 1 28 11" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>
        <circle cx="48" cy="18" r="2" fill="#ffffff"/>
        <circle cx="15" cy="44" r="1.8" fill="#ffffff"/>
        <rect x="20" y="55" width="24" height="5" rx="2.5" fill="#dc2626"/>
      </svg>`;
    }
    if (frameId === "north-star") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#fde047" stroke-width="2.4"/>
        <path d="M32 0 L34.6 6.4 L41 9 L34.6 11.6 L32 18 L29.4 11.6 L23 9 L29.4 6.4 Z" fill="#fef08a"/>
        <circle cx="13" cy="50" r="1.8" fill="#fde047"/><circle cx="51" cy="50" r="1.8" fill="#fde047"/>
      </svg>`;
    }
    if (frameId === "aurora-ring") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgAur" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#a78bfa"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgAur)" stroke-width="3.2"/>
      </svg>`;
    }
    if (frameId === "crimson-flame") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgFire" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#dc2626"/><stop offset="55%" stop-color="#f97316"/><stop offset="100%" stop-color="#facc15"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgFire)" stroke-width="3.2"/>
        <path d="M32 2 C35 6 37 10 32 13 C27 10 29 6 32 2 Z" fill="#fb923c"/>
      </svg>`;
    }
    if (frameId === "cyber-neon") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#c084fc" stroke-width="2.6"/>
        <circle cx="32" cy="32" r="29.5" fill="none" stroke="#22d3ee" stroke-width="1.2" stroke-dasharray="10 6"/>
      </svg>`;
    }
    if (frameId === "royal-gold") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#facc15" stroke-width="3"/>
        <path d="M21 12 L24 3 L32 8 L40 3 L43 12 Z" fill="#facc15"/>
      </svg>`;
    }
    if (frameId === "midnight-prism") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="cgPrism" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f472b6"/><stop offset="50%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#34d399"/></linearGradient></defs>
        <circle cx="32" cy="32" r="27" fill="none" stroke="url(#cgPrism)" stroke-width="3.2"/>
      </svg>`;
    }
    if (frameId === "emerald-crown") {
      return `<svg class="cos-frame-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" stroke="#10b981" stroke-width="3"/>
        <path d="M23 11 L26 4 L32 9 L38 4 L41 11 Z" fill="#34d399"/>
      </svg>`;
    }
    return "";
  }

  function getNameBadgeHtml(badgeKind) {
    if (!badgeKind) return "";
    if (badgeKind === "hat") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 14c1-5 6-9 12-7l2 6H5Z" fill="#ef4444"/><rect x="4" y="13" width="16" height="3.2" rx="1.6" fill="#ffffff"/><circle cx="19" cy="10" r="2" fill="#ffffff"/></svg></span>`;
    }
    if (badgeKind === "snow") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#bae6fd" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/></svg></span>`;
    }
    if (badgeKind === "holly") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10" cy="13" r="3" fill="#ef4444"/><circle cx="15" cy="13" r="3" fill="#dc2626"/><path d="M12 4c3 3 3 7 0 9c-3-2-3-6 0-9Z" fill="#22c55e"/></svg></span>`;
    }
    if (badgeKind === "candy") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="#fb7185"/><path d="M8 8l8 8" stroke="#ffffff" stroke-width="2.5"/></svg></span>`;
    }
    if (badgeKind === "crown") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#facc15"><path d="M4 17L2.5 8l5.5 4 4-6 4 6 5.5-4L20 17H4Z"/></svg></span>`;
    }
    if (badgeKind === "star") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#34d399"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4Z"/></svg></span>`;
    }
    if (badgeKind === "bolt") {
      return `<span class="cos-nbadge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#f472b6"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8Z"/></svg></span>`;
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
    setGlobalClock,
    hydrateFromSupabase,
    syncCurrentAccountStats,
    equipFrame,
    equipNameStyle,
    recordMissionProgress,
    claimMission,
    claimAdventDay,
    spinRoulette,
    getUsageStats,
    formatMinutes,
    renderAvatarHtml,
    applyNameStyle,
    openCustomizeModal,
    openLeaderboardModal
  };
})();

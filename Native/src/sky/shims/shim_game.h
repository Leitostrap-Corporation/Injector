#pragma once
// Game-state shim for the sky pipeline. The upstream host exposed live game
// values here; the Leitostrap build keeps the surface empty because the
// pipeline itself reads everything it needs through g_Memory.

namespace game {

inline constexpr const char* kProcessName = "RobloxPlayerBeta.exe";

} // namespace game

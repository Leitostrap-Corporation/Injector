#pragma once
// Cached view of the current Roblox module base (filled by the sky API layer).

#include <cstdint>

namespace runtime {

inline std::uintptr_t g_moduleBase = 0;

inline std::uintptr_t ModuleBase() {
    return g_moduleBase;
}

} // namespace runtime

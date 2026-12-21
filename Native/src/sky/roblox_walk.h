#pragma once
// Minimal instance-tree walker over external Roblox memory. Offsets come from
// the shared MemoryOffsets store (dump first, static fallback second).

#include "../driver.hpp"
#include "../memory_offsets.hpp"
#include "shims/shim_memory.h"

#include <cstdint>
#include <string>
#include <vector>

namespace lsinst {

inline std::uint64_t off(const char* key) {
    std::uint64_t value = 0;
    if (leito::MemoryOffsets::instance().offsetLookup(key, value)) {
        return value;
    }
    return 0;
}

inline std::uint64_t base() {
    return g_Memory.GetModuleBase(L"RobloxPlayerBeta.exe");
}

inline std::uint64_t dataModel() {
    const std::uint64_t moduleBase = base();
    if (moduleBase == 0) {
        return 0;
    }
    const std::uint64_t fake = g_Memory.Read<std::uint64_t>(moduleBase + off("FakeDataModel.Pointer"));
    if (!g_Memory.IsValid(fake)) {
        return 0;
    }
    const std::uint64_t real = g_Memory.Read<std::uint64_t>(fake + off("FakeDataModel.RealDataModel"));
    return g_Memory.IsValid(real) ? real : 0;
}

// Children walk: ChildrenStart points at the array object, ChildrenEnd is the
// end pointer field inside it, entries are 0x10-stride slots.
inline std::vector<std::uint64_t> children(std::uint64_t instance) {
    std::vector<std::uint64_t> out;
    if (instance == 0) {
        return out;
    }
    const std::uint64_t start = g_Memory.Read<std::uint64_t>(instance + off("Instance.ChildrenStart"));
    if (!g_Memory.IsValid(start)) {
        return out;
    }
    const std::uint64_t endField = g_Memory.Read<std::uint64_t>(start + off("Instance.ChildrenEnd"));
    const std::uint64_t begin = g_Memory.Read<std::uint64_t>(start);
    if (!g_Memory.IsValid(begin) || endField < begin) {
        return out;
    }

    constexpr std::uint64_t kMaxBytes = 65536ull * 0x10ull;
    std::uint64_t end = endField;
    if (end - begin > kMaxBytes) {
        end = begin + kMaxBytes;
    }

    int zeroRun = 0;
    for (std::uint64_t cursor = begin; cursor <= end; cursor += 0x10) {
        const std::uint64_t child = g_Memory.Read<std::uint64_t>(cursor);
        if (child == 0) {
            if (++zeroRun >= 256) {
                break;
            }
            continue;
        }
        zeroRun = 0;
        out.push_back(child);
        if (out.size() >= 4096) {
            break;
        }
    }
    return out;
}

inline std::string name(std::uint64_t instance) {
    if (instance == 0) {
        return std::string();
    }
    const std::uint64_t container = g_Memory.Read<std::uint64_t>(instance + off("Instance.NameContainer"));
    if (!g_Memory.IsValid(container)) {
        return std::string();
    }
    std::string out = g_Memory.ReadRobloxString(container);
    if (!out.empty()) {
        return out;
    }
    const std::uint64_t nameOff = off("Instance.Name");
    if (nameOff != 0 && nameOff != off("Instance.NameContainer")) {
        out = g_Memory.ReadRobloxString(container + nameOff);
    }
    return out;
}

inline std::uint64_t findChild(std::uint64_t instance, const char* wanted) {
    for (const std::uint64_t child : children(instance)) {
        if (name(child) == wanted) {
            return child;
        }
    }
    return 0;
}

inline std::uint64_t findDescendant(std::uint64_t instance, const char* wanted, int maxDepth = 4) {
    if (instance == 0 || maxDepth < 0) {
        return 0;
    }
    for (const std::uint64_t child : children(instance)) {
        if (name(child) == wanted) {
            return child;
        }
    }
    if (maxDepth == 0) {
        return 0;
    }
    for (const std::uint64_t child : children(instance)) {
        if (const std::uint64_t hit = findDescendant(child, wanted, maxDepth - 1)) {
            return hit;
        }
    }
    return 0;
}

// Players -> LocalPlayer, with the model resolved through ModelInstance and a
// Character fallback for builds where ModelInstance is not populated.
inline std::uint64_t localPlayer() {
    const std::uint64_t dm = dataModel();
    if (dm == 0) {
        return 0;
    }
    const std::uint64_t players = findChild(dm, "Players");
    if (players == 0) {
        return 0;
    }
    const std::uint64_t lpOff = off("Player.LocalPlayer");
    if (lpOff != 0) {
        const std::uint64_t lp = g_Memory.Read<std::uint64_t>(players + lpOff);
        if (g_Memory.IsValid(lp)) {
            return lp;
        }
    }
    return findChild(players, "LocalPlayer");
}

inline std::uint64_t localModel() {
    const std::uint64_t lp = localPlayer();
    if (lp == 0) {
        return 0;
    }
    const std::uint64_t character = g_Memory.Read<std::uint64_t>(lp + off("Player.Character"));
    if (g_Memory.IsValid(character)) {
        return character;
    }
    const std::uint64_t model = g_Memory.Read<std::uint64_t>(lp + off("Player.ModelInstance"));
    return g_Memory.IsValid(model) ? model : 0;
}

inline std::uint64_t lighting() {
    const std::uint64_t dm = dataModel();
    if (dm != 0) {
        const std::uint64_t found = findChild(dm, "Lighting");
        if (found != 0) {
            return found;
        }
    }
    const std::uint64_t moduleBase = base();
    if (moduleBase != 0) {
        const std::uint64_t ve = g_Memory.Read<std::uint64_t>(moduleBase + off("VisualEngine.Pointer"));
        if (g_Memory.IsValid(ve)) {
            const std::uint64_t direct = g_Memory.Read<std::uint64_t>(ve + off("VisualEngine.Lighting"));
            if (g_Memory.IsValid(direct)) {
                return direct;
            }
        }
    }
    return 0;
}

} // namespace lsinst

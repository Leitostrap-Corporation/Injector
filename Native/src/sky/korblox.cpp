// Korblox leg: hides RightFoot/RightLowerLeg (transparency 1.0) and swaps the
// RightUpperLeg mesh for the Korblox leg asset. 100 ms reapply loop so
// character resets / respawn put it straight back.

#include "roblox_walk.h"
#include "sky_common.h"

#include <atomic>
#include <mutex>
#include <string>
#include <thread>

namespace {

constexpr const char* kKorbloxMesh =
    "https://assetdelivery.roblox.com/v1/asset/?id=9598310133";

std::atomic<bool> g_korbloxOn{ false };
std::atomic<bool> g_korbloxRun{ false };
std::mutex g_korbloxMutex;
std::thread g_korbloxThread;

void applyOnce() {
    const std::uint64_t model = lsinst::localModel();
    if (model == 0) {
        return;
    }

    static const char* kHideParts[] = { "RightFoot", "RightLowerLeg" };
    for (const char* partName : kHideParts) {
        const std::uint64_t part = lsinst::findDescendant(model, partName);
        if (part == 0) {
            continue;
        }
        const std::uint64_t transparency = lsinst::off("BasePart.Transparency");
        if (transparency == 0) {
            continue;
        }
        g_Memory.Write<float>(part + transparency, 1.0f);
    }

    const std::uint64_t upperLeg = lsinst::findDescendant(model, "RightUpperLeg");
    if (upperLeg == 0) {
        return;
    }
    const std::uint64_t meshId = lsinst::off("MeshPart.MeshId");
    if (meshId == 0) {
        return;
    }
    const std::uint64_t field = upperLeg + meshId;
    if (!g_Memory.IsValid(field)) {
        return;
    }
    g_Memory.WriteRobloxString(field, kKorbloxMesh);
}

void korbloxWorker() {
    while (g_korbloxRun.load(std::memory_order_relaxed)) {
        if (g_korbloxOn.load(std::memory_order_relaxed)) {
            try {
                if (g_Memory.IsAttached()) {
                    applyOnce();
                }
            }
            catch (...) {
                // One bad read must not kill the loop; next tick retries.
            }
        }
        for (int slept = 0; slept < 10 && g_korbloxRun.load(std::memory_order_relaxed); ++slept) {
            std::this_thread::sleep_for(std::chrono::milliseconds(10));
        }
    }
}

} // namespace

extern "C" __declspec(dllexport) int __cdecl Korblox_SetEnabled(int enabled) {
    if (enabled != 0) {
        if (!skybridge::prepare()) {
            return 0;
        }
        std::lock_guard<std::mutex> guard(g_korbloxMutex);
        g_korbloxOn.store(true, std::memory_order_release);
        if (g_korbloxRun.load(std::memory_order_acquire)) {
            return 1;
        }
        g_korbloxRun.store(true, std::memory_order_release);
        try {
            g_korbloxThread = std::thread(korbloxWorker);
            g_korbloxThread.detach();
        }
        catch (...) {
            g_korbloxRun.store(false, std::memory_order_release);
            g_korbloxOn.store(false, std::memory_order_release);
            return 0;
        }
        return 1;
    }

    // Stop applying; the worker thread itself outlives the call and exits on
    // the next tick boundary - the DLL is process-lifetime in practice, so no
    // join is needed (a join from a bridged call could stall the UI).
    std::lock_guard<std::mutex> guard(g_korbloxMutex);
    g_korbloxOn.store(false, std::memory_order_release);
    return 1;
}

extern "C" __declspec(dllexport) int __cdecl Korblox_IsEnabled() {
    return g_korbloxOn.load(std::memory_order_acquire) ? 1 : 0;
}

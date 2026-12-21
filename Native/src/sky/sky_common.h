#pragma once
// Shared bring-up for the sky.dll bridge: offset engine bootstrap, shim
// synchronization, and the small buffer helper every export uses.

#include "../driver.hpp"
#include "../json.hpp"
#include "../memory_offsets.hpp"
#include "../offsets_loader.hpp"
#include "shims/shim_memory.h"
#include "shims/shim_offsets.h"
#include "shims/shim_runtime.h"

#include <atomic>
#include <cstring>
#include <string>
#include <thread>

namespace skybridge {

inline std::atomic<bool> g_engineStarted{ false };
inline std::atomic<bool> g_localOffsetsReady{ false };

// Seeds static fallbacks immediately, then merges the local/remote dump in the
// background. Callers that need offsets right now use whatever has landed.
inline void ensureEngine() {
    if (g_engineStarted.exchange(true, std::memory_order_acq_rel)) {
        return;
    }
    leito::MemoryOffsets::instance().seedDefaultOffsets();
    leito::dump::seedFallbacks();
    try {
        std::thread([]() {
            leito::dump::loadForRunningVersion(&g_localOffsetsReady);
        }).detach();
    }
    catch (...) {
        g_localOffsetsReady.store(true, std::memory_order_release);
        leito::logMessage(leito::LogLevel::Warning, "sky: offset loader thread unavailable");
    }
}

// Mirrors the loaded store into the constants the shader pipeline reads.
inline void syncShimOffsets() {
    leito::MemoryOffsets& store = leito::MemoryOffsets::instance();
    std::uint64_t value = 0;

    if (store.offsetLookup("Sky.DrawCube", value) || store.offsetLookup("Sky.DrawCubeCallB", value)) {
        Offsets::Sky::DrawCube = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("Sky.DrawAdv", value)) {
        Offsets::Sky::DrawAdv = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("Sky.RangeLo", value)) {
        Offsets::Sky::RangeLo = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("Sky.RangeHi", value)) {
        Offsets::Sky::RangeHi = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("VisualEngine.Pointer", value)) {
        Offsets::VisualEngine::Pointer = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("VisualEngine.ViewMatrix", value)) {
        Offsets::VisualEngine::ViewMatrix = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("VisualEngine.Dimensions", value)) {
        Offsets::VisualEngine::Dimensions = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("VisualEngine.RenderView", value)) {
        Offsets::VisualEngine::RenderView = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("FakeDataModel.Pointer", value)) {
        Offsets::FakeDataModel::Pointer = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("FakeDataModel.RealDataModel", value)) {
        Offsets::FakeDataModel::RealDataModel = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("DataModel.ToRenderView1", value) || store.offsetLookup("FakeDataModel.ToRenderView1", value)) {
        Offsets::DataModel::ToRenderView1 = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("DataModel.ToRenderView2", value) || store.offsetLookup("FakeDataModel.ToRenderView2", value)) {
        Offsets::DataModel::ToRenderView2 = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("DataModel.ToRenderView3", value)) {
        Offsets::DataModel::ToRenderView3 = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("RenderView.DeviceD3D11", value) || store.offsetLookup("FakeDataModel.DeviceD3D11", value)) {
        Offsets::RenderView::DeviceD3D11 = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("RenderView.VisualEngine", value) || store.offsetLookup("FakeDataModel.VisualEngine", value)) {
        Offsets::RenderView::VisualEngine = static_cast<std::uintptr_t>(value);
    }
    if (store.offsetLookup("Render.RenderViewToDevice", value)) {
        Offsets::Render::RenderViewToDevice = static_cast<std::uintptr_t>(value);
    }
    else if (store.offsetLookup("RenderView.DeviceD3D11", value) || store.offsetLookup("FakeDataModel.DeviceD3D11", value)) {
        Offsets::Render::RenderViewToDevice = static_cast<std::uintptr_t>(value);
    }

    runtime::g_moduleBase = g_Memory.GetModuleBase(L"RobloxPlayerBeta.exe");
}

inline bool copyToBuffer(const std::string& text, char* out, int outSize) {
    if (out == nullptr || outSize <= 1) {
        return false;
    }
    const std::size_t capacity = static_cast<std::size_t>(outSize);
    if (text.size() >= capacity) {
        std::memcpy(out, text.data(), capacity - 1);
        out[capacity - 1] = '\0';
        return false;
    }
    std::memcpy(out, text.data(), text.size());
    out[text.size()] = '\0';
    return true;
}

// Standard bridge entry: engine up, shims fresh, memory attached.
inline bool prepare() {
    ensureEngine();
    if (!g_Memory.IsAttached()) {
        return false;
    }
    syncShimOffsets();
    return true;
}

} // namespace skybridge

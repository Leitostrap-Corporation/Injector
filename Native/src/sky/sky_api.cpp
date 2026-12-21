// sky.dll bridge: SkyShader pipeline control + module lifecycle.
//
// Exported surface (cdecl, C linkage):
//   Sky_SetMode(int)        -1 reset / 0..15 preset index
//   Sky_GetStatus(char*,int)
//   Sky_Stop()

#include "SkyShader.h"
#include "sky_common.h"
#include "shims/shim_settings.h"

#include <string>

namespace {

int g_lastMode = -1;

} // namespace

extern "C" __declspec(dllexport) int __cdecl Sky_SetMode(int mode) {
    if (!skybridge::prepare()) {
        return 0;
    }

    if (mode < 0) {
        // Reset: tear the hook down, the original sky shaders come back.
        Cheat::Features::SkyShader::SetEnabled(false);
        layout::world_skybox_shader = -1;
        g_lastMode = -1;
        return 1;
    }

    if (mode > 15) {
        mode = 15;
    }
    layout::world_skybox_shader = mode;
    Cheat::Features::SkyShader::Tick();
    Cheat::Features::SkyShader::SetEnabled(true);
    g_lastMode = mode;
    return 1;
}

extern "C" __declspec(dllexport) int __cdecl Sky_GetMode() {
    return g_lastMode;
}

extern "C" __declspec(dllexport) int __cdecl Sky_GetStatus(char* out, int outSize) {
    std::string status;
    try {
        status = Cheat::Features::SkyShader::Status();
    }
    catch (...) {
        status = "unavailable";
    }
    if (status.empty()) {
        status = "disabled";
    }
    skybridge::copyToBuffer(status, out, outSize);
    return 1;
}

extern "C" __declspec(dllexport) int __cdecl Sky_Stop() {
    try {
        Cheat::Features::SkyShader::Stop();
    }
    catch (...) {
        return 0;
    }
    layout::world_skybox_shader = -1;
    g_lastMode = -1;
    return 1;
}

extern "C" __declspec(dllexport) int __cdecl Sky_Dump() {
    try {
        Cheat::Features::SkyShader::Dump();
    }
    catch (...) {
        return 0;
    }
    return 1;
}

BOOL APIENTRY DllMain(HMODULE module, DWORD reason, LPVOID reserved) {
    UNREFERENCED_PARAMETER(reserved);
    switch (reason) {
    case DLL_PROCESS_ATTACH:
        DisableThreadLibraryCalls(module);
        skyshader_shim::Bind(&g_Memory);
        skybridge::ensureEngine();
        break;
    case DLL_PROCESS_DETACH:
        // Skipping the shader teardown join here: DllMain runs under the
        // loader lock, and the worker join would deadlock. The process is
        // going away with us; the OS reclaims the remote allocations.
        break;
    default:
        break;
    }
    return TRUE;
}

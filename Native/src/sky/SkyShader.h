#pragma once

#include "memory.hpp"

namespace Cheat {
namespace Features {
namespace SkyShader {

    void Tick();
    void Stop();
    void Dump();
    const char* Status();
    void SetEnabled(bool enabled);
    void SetSunOcclusion(float sunVis) noexcept;

}
}
}

namespace skyshader_shim {

    inline Memory* g_memPtr = nullptr;

    inline void Bind(Memory* memory) noexcept {
        g_memPtr = memory;
    }

    inline Memory& Ref() noexcept {
        return *g_memPtr;
    }

}

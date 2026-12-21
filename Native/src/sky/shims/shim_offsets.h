#pragma once
// Runtime-populated RVAs for the sky pipeline. Values are refreshed from the
// loaded offset dump (leito::MemoryOffsets) before the shader install runs; a
// zero value disables the code path that depends on it.

#include <cstdint>

namespace Offsets {

namespace Sky {
    inline std::uintptr_t DrawCube = 0x42fec75;
    inline std::uintptr_t DrawAdv = 0x4304bea;
    inline std::uintptr_t RangeLo = 0x42f8000;
    inline std::uintptr_t RangeHi = 0x4320000;
}

namespace VisualEngine {
    inline std::uintptr_t Pointer = 0x8e87878;
    inline std::uintptr_t ViewMatrix = 0x1b0;
    inline std::uintptr_t Dimensions = 0xb10;
    inline std::uintptr_t RenderView = 0xc50;
}

namespace FakeDataModel {
    inline std::uintptr_t Pointer = 0x940d350;
    inline std::uintptr_t RealDataModel = 0x1f8;
}

namespace DataModel {
    inline std::uintptr_t ToRenderView1 = 0x38;
    inline std::uintptr_t ToRenderView2 = 0x8;
    inline std::uintptr_t ToRenderView3 = 0x18;
}

namespace Render {
    inline std::uintptr_t RenderViewToDevice = 0x10;
}

namespace RenderView {
    inline std::uintptr_t DeviceD3D11 = 0x10;
    inline std::uintptr_t VisualEngine = 0x20;
}

} // namespace Offsets

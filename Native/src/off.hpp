#pragma once
// Static fallback offsets for RobloxPlayerBeta.exe.
//
// These are the values the loader keeps when no per-version dump can be
// reached (offline, no dump in %LocalAppData%\Leitostrap, fetch failed).
// Everything here is RVA from the RobloxPlayerBeta.exe module base unless the
// name says otherwise. Anything discovered at runtime overrides these through
// MemoryOffsets::mergeOffsets(), so a stale entry never wins over a live dump.

#include <cstdint>

namespace off {

namespace FakeDataModel {
	inline constexpr std::uintptr_t Pointer = 0x940d350;
	inline constexpr std::uintptr_t RealDataModel = 0x1f8;
}

namespace VisualEngine {
	inline constexpr std::uintptr_t Pointer = 0x8e87878;
	inline constexpr std::uintptr_t ViewMatrix = 0x1b0;
	inline constexpr std::uintptr_t Dimensions = 0xb10;
	inline constexpr std::uintptr_t FakeDataModel = 0xaf0;
	inline constexpr std::uintptr_t RenderView = 0xc50;
	inline constexpr std::uintptr_t Lighting = 0xc68;
}

namespace RenderView {
	inline constexpr std::uintptr_t VisualEngine = 0x20;
	inline constexpr std::uintptr_t DeviceD3D11 = 0x10;
	inline constexpr std::uintptr_t LightingValid = 0x150;
	inline constexpr std::uintptr_t SkyValid = 0x28d;
}

namespace DeviceD3D11Gfx {
	inline constexpr std::uintptr_t SwapChainPtr = 0x80;
	inline constexpr std::uintptr_t DevicePtr = 0x198;
	inline constexpr std::uintptr_t ContextPtr = 0x1a0;
}

namespace Instance {
	inline constexpr std::uintptr_t ChildrenStart = 0x70;
	inline constexpr std::uintptr_t ChildrenEnd = 0x8;
	inline constexpr std::uintptr_t ChildrenStride = 0x10;
	inline constexpr std::uintptr_t Name = 0x68;
	inline constexpr std::uintptr_t Parent = 0x60;
	inline constexpr std::uintptr_t NameContainer = 0x68;
	inline constexpr std::uintptr_t ClassName = 0x8;
	inline constexpr std::uintptr_t ClassBase = 0x7560358;
	inline constexpr std::uintptr_t ClassDescriptor = 0x18;
	inline constexpr uintptr_t This = 0x8;
}

namespace DataModel {
	inline constexpr std::uintptr_t Workspace = 0x168;
	inline constexpr std::uintptr_t GameLoaded = 0x670;
	inline constexpr std::uintptr_t ScriptContext = 0x440;
	inline constexpr std::uintptr_t ServerIP = 0x5d0;
	inline constexpr std::uintptr_t ServerRegion = 0x318;
	inline constexpr std::uintptr_t ToRenderView1 = 0x38;
	inline constexpr std::uintptr_t ToRenderView2 = 0x8;
}

namespace Workspace {
	inline constexpr std::uintptr_t CurrentCamera = 0x4c0;
	inline constexpr std::uintptr_t World = 0x418;
	inline constexpr std::uintptr_t DistributedGameTime = 0x4e0;
	inline constexpr std::uintptr_t ReadOnlyGravity = 0x9d0;
}

namespace BasePart {
	inline constexpr std::uintptr_t Primitive = 0x178;
	inline constexpr std::uintptr_t Transparency = 0x118;
	inline constexpr std::uintptr_t Reflectance = 0xf4;
	inline constexpr std::uintptr_t Color3 = 0x11c;
	inline constexpr std::uintptr_t CastShadow = 0x120;
	inline constexpr std::uintptr_t Locked = 0x121;
	inline constexpr std::uintptr_t Massless = 0x122;
	inline constexpr std::uintptr_t Shape = 0x1c0;
	inline constexpr std::uintptr_t MeshId = 0x310;
}

namespace MeshPart {
	inline constexpr std::uintptr_t MeshId = 0x310;
}

namespace Primitive {
	inline constexpr std::uintptr_t Position = 0xec;
	inline constexpr std::uintptr_t Rotation = 0xc8;
	inline constexpr std::uintptr_t Size = 0x1b8;
	inline constexpr std::uintptr_t AssemblyLinearVelocity = 0xf8;
	inline constexpr std::uintptr_t AssemblyAngularVelocity = 0x104;
	inline constexpr std::uintptr_t Owner = 0x208;
	inline constexpr std::uintptr_t Flags = 0x1b6;
}

namespace Player {
	inline constexpr std::uintptr_t LocalPlayer = 0x118;
	inline constexpr std::uintptr_t Character = 0x2d0;
	inline constexpr std::uintptr_t ModelInstance = 0x2d0;
	inline constexpr std::uintptr_t DisplayName = 0x120;
	inline constexpr std::uintptr_t UserId = 0xc0;
}

namespace Humanoid {
	inline constexpr std::uintptr_t Health = 0x194;
	inline constexpr std::uintptr_t MaxHealth = 0x1b4;
	inline constexpr std::uintptr_t Walkspeed = 0x1dc;
	inline constexpr std::uintptr_t HumanoidRootPart = 0x480;
}

namespace Lighting {
	inline constexpr std::uintptr_t Ambient = 0xb8;
	inline constexpr std::uintptr_t OutdoorAmbient = 0xe8;
	inline constexpr std::uintptr_t Brightness = 0x104;
	inline constexpr std::uintptr_t ClockTime = 0xb0;
	inline constexpr std::uintptr_t ColorShift_Bottom = 0xc4;
	inline constexpr std::uintptr_t ColorShift_Top = 0xd0;
	inline constexpr std::uintptr_t FogColor = 0xdc;
	inline constexpr std::uintptr_t FogEnd = 0x118;
	inline constexpr std::uintptr_t FogStart = 0x11c;
	inline constexpr std::uintptr_t ShadowColor = 0xf4;
	inline constexpr std::uintptr_t GlobalShadows = 0x134;
	inline constexpr std::uintptr_t Sky = 0x1b8;
}

namespace Stats {
	inline constexpr std::uintptr_t FrameTime = 0x1e8;
	inline constexpr std::uintptr_t RenderCPUFrameTime = 0x1ec;
	inline constexpr std::uintptr_t RenderGPUFrameTime = 0x1f0;
}

namespace Sky {
	inline constexpr std::uintptr_t DrawCubeCallB = 0x42fec75;
	inline constexpr std::uintptr_t DrawAdv = 0x4304bea;
}

namespace TaskScheduler {
	inline constexpr std::uintptr_t Pointer = 0x939d9e8;
	inline constexpr std::uintptr_t JobStart = 0xc8;
	inline constexpr std::uintptr_t JobEnd = 0xd0;
	inline constexpr std::uintptr_t JobName = 0x18;
	inline constexpr std::uintptr_t MaxFPS = 0x328;
}

namespace FFlagList {
	inline constexpr std::uintptr_t Pointer = 0x462AD8;
	inline constexpr std::uintptr_t ToFlag = 0x30;
	inline constexpr std::uintptr_t ToValue = 0x20;
}

inline constexpr std::size_t kFallbackCount = 0;

} // namespace off

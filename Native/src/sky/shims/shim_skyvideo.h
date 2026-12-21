#pragma once
// Video skybox slot. No decoder ships with this build: List() reports no
// files, so mode 3 (video sky) falls back to mode 0 exactly the way the
// pipeline already handles a missing video.

#include <string>
#include <vector>

namespace SkyVideo {

inline constexpr int k_w = 1024;
inline constexpr int k_h = 1024;

inline void Ensure() {}
inline void Play(const std::string&) {}
inline std::vector<std::string> List() { return {}; }
inline bool Frame(const void**, int*, int*) { return false; }

} // namespace SkyVideo

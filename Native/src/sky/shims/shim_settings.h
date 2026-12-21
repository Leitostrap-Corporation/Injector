#pragma once
// User-facing sky configuration written by the Leitostrap bridge. The shader
// readback uses layout::world_skybox_shader as the active preset index
// (-1 reset, 0..15 presets).

#include <cstring>

namespace layout {

inline int world_skybox_shader = -1;
inline int world_skybox_video = 0;
inline char world_skybox_video_file[260] = {};

} // namespace layout

namespace skyconfig {

struct Config {
    bool skyShaderCustomColor = false;
    float skyShaderColor[3] = { 1.0f, 1.0f, 1.0f };
    float skyShaderIntensity = 1.0f;
    float skyShaderSpeed = 1.0f;
    float skyRotationSpeed = 0.0f;
    bool skyShaderMeteors = false;
    bool cloudsRainSky = false;
    bool cloudsRainRain = false;
    bool cloudsRainLightning = false;
    bool cloudsRainWater = false;
    bool cloudsRainFog = false;
};

inline Config g_cfgStorage;

} // namespace skyconfig

// The pipeline reads `g_cfg` directly.
inline skyconfig::Config& g_cfg = skyconfig::g_cfgStorage;

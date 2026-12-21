// Ambient control surface: fog, brightness, world colors, weather/particle
// state. Everything with a real Lighting property gets written into the live
// game; state without a global memory target (raindrops, particles, shader fx)
// is recorded so the bridge can report it back.

#include "roblox_walk.h"
#include "sky_common.h"
#include "shims/shim_settings.h"
#include "SkyShader.h"

#include <atomic>
#include <cstring>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace {

struct AmbState {
    bool fogColorSet = false;
    unsigned fogColor = 0xFFFFFF;
    bool fogEndSet = false;
    int fogEnd = 100000;
    bool brightnessSet = false;
    float brightness = 2.0f;
    bool worldSet[4] = {};
    unsigned world[4] = {};
    std::string weather = "none";
    int particles = 0;
    int raindrops = 0;
    int shader = 0;
    bool dirty = false;
};

std::mutex g_ambMutex;
AmbState g_amb;
std::atomic<bool> g_ambRun{ false };
std::atomic<bool> g_ambStarted{ false };
std::thread g_ambThread;

void toRgb(unsigned rgb, float& r, float& g, float& b) {
    r = static_cast<float>((rgb >> 16) & 0xFF) / 255.0f;
    g = static_cast<float>((rgb >> 8) & 0xFF) / 255.0f;
    b = static_cast<float>(rgb & 0xFF) / 255.0f;
}

bool writeFloat(const char* key, float value) {
    const std::uint64_t lighting = lsinst::lighting();
    if (lighting == 0) {
        return false;
    }
    const std::uint64_t offset = lsinst::off(key);
    if (offset == 0) {
        return false;
    }
    return g_Memory.Write<float>(lighting + offset, value);
}

bool writeColor3(const char* key, unsigned rgb) {
    const std::uint64_t lighting = lsinst::lighting();
    if (lighting == 0) {
        return false;
    }
    const std::uint64_t offset = lsinst::off(key);
    if (offset == 0) {
        return false;
    }
    float channels[3] = {};
    toRgb(rgb, channels[0], channels[1], channels[2]);
    return g_Memory.WriteRaw(lighting + offset, channels, sizeof(channels)) == sizeof(channels);
}

void syncShaderConfigLocked(const AmbState& state) {
    const std::string& w = state.weather;
    const bool isRain = (w == "rain" || w == "heavyrain" || w == "thunder");
    const bool isStorm = (w == "thunder");
    const bool isFog = (w == "fog" || w == "snow" || w == "blizzard");
    const bool isMeteorWeather = (w == "petals" || w == "embers");

    g_cfg.cloudsRainSky = isRain || state.shader != 0;
    g_cfg.cloudsRainRain = (isRain || state.raindrops != 0) && w != "none";
    g_cfg.cloudsRainLightning = isStorm;
    g_cfg.cloudsRainWater = isRain && state.raindrops != 0;
    g_cfg.cloudsRainFog = isFog || isRain || (state.fogEndSet && state.fogEnd < 6000);
    g_cfg.skyShaderMeteors = isMeteorWeather || state.particles != 0;
    g_cfg.skyShaderIntensity = state.shader != 0 ? 1.15f : 1.0f;

    if (state.worldSet[0]) {
        g_cfg.skyShaderCustomColor = true;
        toRgb(state.world[0], g_cfg.skyShaderColor[0], g_cfg.skyShaderColor[1], g_cfg.skyShaderColor[2]);
    } else if (state.fogColorSet) {
        g_cfg.skyShaderCustomColor = true;
        toRgb(state.fogColor, g_cfg.skyShaderColor[0], g_cfg.skyShaderColor[1], g_cfg.skyShaderColor[2]);
    } else {
        g_cfg.skyShaderCustomColor = false;
    }

    const bool needShaderHook = isRain || isStorm || isMeteorWeather || state.raindrops != 0 || state.shader != 0 || state.particles != 0;
    if (needShaderHook && layout::world_skybox_shader < 0) {
        if (w == "thunder") layout::world_skybox_shader = 10;
        else if (w == "blizzard" || w == "snow") layout::world_skybox_shader = 9;
        else layout::world_skybox_shader = 15;
        Cheat::Features::SkyShader::Tick();
        Cheat::Features::SkyShader::SetEnabled(true);
    }
}

bool applyWeatherLocked(const std::string& weather, AmbState& state) {
    if (weather == "fog") {
        writeFloat("Lighting.FogEnd", state.fogEndSet ? static_cast<float>(state.fogEnd) : 1500.0f);
        writeFloat("Lighting.FogStart", 0.0f);
        writeColor3("Lighting.FogColor", state.fogColorSet ? state.fogColor : 0xB8BCC4u);
        return true;
    }
    if (weather == "snow" || weather == "blizzard") {
        writeFloat("Lighting.FogEnd", state.fogEndSet ? static_cast<float>(state.fogEnd) : (weather == "blizzard" ? 2500.0f : 6000.0f));
        writeFloat("Lighting.FogStart", 0.0f);
        writeColor3("Lighting.FogColor", state.fogColorSet ? state.fogColor : 0xD9E1EAu);
        if (!state.worldSet[0]) writeColor3("Lighting.Ambient", 0xDCE6F2u);
        if (!state.worldSet[1]) writeColor3("Lighting.OutdoorAmbient", 0xC8D8EBu);
        return true;
    }
    if (weather == "rain" || weather == "heavyrain" || weather == "thunder") {
        writeFloat("Lighting.FogEnd", state.fogEndSet ? static_cast<float>(state.fogEnd) : (weather == "heavyrain" ? 4000.0f : 7000.0f));
        writeFloat("Lighting.FogStart", 0.0f);
        writeColor3("Lighting.FogColor", state.fogColorSet ? state.fogColor : (weather == "thunder" ? 0x5B6678u : 0x8C949Eu));
        if (!state.worldSet[0]) writeColor3("Lighting.Ambient", 0x6E7889u);
        if (!state.worldSet[1]) writeColor3("Lighting.OutdoorAmbient", 0x5B6779u);
        return true;
    }
    if (weather == "petals") {
        writeColor3("Lighting.FogColor", state.fogColorSet ? state.fogColor : 0xF5C2D7u);
        writeFloat("Lighting.FogEnd", state.fogEndSet ? static_cast<float>(state.fogEnd) : 9500.0f);
        if (!state.worldSet[0]) writeColor3("Lighting.Ambient", 0xE7B8CDu);
        return true;
    }
    if (weather == "embers") {
        writeColor3("Lighting.FogColor", state.fogColorSet ? state.fogColor : 0xCC5828u);
        writeFloat("Lighting.FogEnd", state.fogEndSet ? static_cast<float>(state.fogEnd) : 8500.0f);
        if (!state.worldSet[0]) writeColor3("Lighting.Ambient", 0x9C4426u);
        return true;
    }
    if (weather == "none") {
        writeFloat("Lighting.FogEnd", 100000.0f);
        writeFloat("Lighting.FogStart", 0.0f);
        return true;
    }
    return false;
}

void ambWorker() {
    while (g_ambRun.load(std::memory_order_relaxed)) {
        AmbState snapshot;
        {
            std::lock_guard<std::mutex> guard(g_ambMutex);
            if (!g_amb.dirty) {
                snapshot = g_amb;
                snapshot.dirty = false;
            }
            else {
                snapshot = g_amb;
                g_amb.dirty = false;
            }
        }

        // Re-apply so server replication that stomps our writes gets pushed
        // back down within half a second.
        if (snapshot.fogColorSet) {
            writeColor3("Lighting.FogColor", snapshot.fogColor);
        }
        if (snapshot.fogEndSet) {
            writeFloat("Lighting.FogEnd", static_cast<float>(snapshot.fogEnd));
        }
        if (snapshot.brightnessSet) {
            writeFloat("Lighting.Brightness", snapshot.brightness);
        }
        static const char* kWorldKeys[4] = {
            "Lighting.Ambient", "Lighting.OutdoorAmbient",
            "Lighting.ColorShift_Top", "Lighting.ShadowColor"
        };
        for (int slot = 0; slot < 4; ++slot) {
            if (snapshot.worldSet[slot]) {
                writeColor3(kWorldKeys[slot], snapshot.world[slot]);
            }
        }
        if (snapshot.weather != "none") {
            applyWeatherLocked(snapshot.weather, snapshot);
        }

        for (int slept = 0; slept < 50 && g_ambRun.load(std::memory_order_relaxed); ++slept) {
            std::this_thread::sleep_for(std::chrono::milliseconds(10));
        }
    }
}

void ensureAmbWorker() {
    if (g_ambStarted.exchange(true, std::memory_order_acq_rel)) {
        return;
    }
    g_ambRun.store(true, std::memory_order_relaxed);
    try {
        g_ambThread = std::thread(ambWorker);
    }
    catch (...) {
        g_ambRun.store(false, std::memory_order_relaxed);
        g_ambStarted.store(false, std::memory_order_relaxed);
    }
}

bool validWeather(const std::string& value) {
    static const char* kKnown[] = {
        "none", "rain", "heavyrain", "snow", "blizzard",
        "thunder", "fog", "petals", "embers"
    };
    for (const char* entry : kKnown) {
        if (value == entry) {
            return true;
        }
    }
    return false;
}

} // namespace

extern "C" __declspec(dllexport) int __cdecl Amb_SetWeather(const char* value) {
    if (value == nullptr) {
        return 0;
    }
    const std::string weather(value);
    if (!validWeather(weather)) {
        return 0;
    }
    if (!skybridge::prepare()) {
        return 0;
    }
    ensureAmbWorker();
    {
        std::lock_guard<std::mutex> guard(g_ambMutex);
        g_amb.weather = weather;
        g_amb.dirty = true;
        syncShaderConfigLocked(g_amb);
        applyWeatherLocked(weather, g_amb);
    }
    return 1;
}

extern "C" __declspec(dllexport) int __cdecl Amb_GetWeather(char* out, int outSize) {
    std::string weather;
    {
        std::lock_guard<std::mutex> guard(g_ambMutex);
        weather = g_amb.weather;
    }
    skybridge::copyToBuffer(weather, out, outSize);
    return 1;
}

extern "C" __declspec(dllexport) int __cdecl Amb_SetFogColor(unsigned rgb) {
    if (!skybridge::prepare()) {
        return 0;
    }
    ensureAmbWorker();
    {
        std::lock_guard<std::mutex> guard(g_ambMutex);
        g_amb.fogColorSet = true;
        g_amb.fogColor = rgb & 0xFFFFFFu;
        g_amb.dirty = true;
    }
    return writeColor3("Lighting.FogColor", rgb & 0xFFFFFFu) ? 1 : 0;
}

extern "C" __declspec(dllexport) int __cdecl Amb_SetFogEnd(int studs) {
    if (!skybridge::prepare()) {
        return 0;
    }
    ensureAmbWorker();
    if (studs < 0) {
        studs = 0;
    }
    {
        std::lock_guard<std::mutex> guard(g_ambMutex);
        g_amb.fogEndSet = true;
        g_amb.fogEnd = studs;
        g_amb.dirty = true;
    }
    return writeFloat("Lighting.FogEnd", static_cast<float>(studs)) ? 1 : 0;
}

extern "C" __declspec(dllexport) int __cdecl Amb_SetBrightness(float value) {
    if (!skybridge::prepare()) {
        return 0;
    }
    ensureAmbWorker();
    if (value < 0.0f) {
        value = 0.0f;
    }
    if (value > 5.0f) {
        value = 5.0f;
    }
    {
        std::lock_guard<std::mutex> guard(g_ambMutex);
        g_amb.brightnessSet = true;
        g_amb.brightness = value;
        g_amb.dirty = true;
    }
    return writeFloat("Lighting.Brightness", value) ? 1 : 0;
}

// slot: 0 ambient, 1 outdoor ambient, 2 color shift top, 3 shadow color.
extern "C" __declspec(dllexport) int __cdecl Amb_SetWorldColor(int slot, unsigned rgb) {
    if (slot < 0 || slot > 3) {
        return 0;
    }
    if (!skybridge::prepare()) {
        return 0;
    }
    ensureAmbWorker();
    static const char* kWorldKeys[4] = {
        "Lighting.Ambient", "Lighting.OutdoorAmbient",
        "Lighting.ColorShift_Top", "Lighting.ShadowColor"
    };
    {
        std::lock_guard<std::mutex> guard(g_ambMutex);
        g_amb.worldSet[slot] = true;
        g_amb.world[slot] = rgb & 0xFFFFFFu;
        g_amb.dirty = true;
    }
    return writeColor3(kWorldKeys[slot], rgb & 0xFFFFFFu) ? 1 : 0;
}

extern "C" __declspec(dllexport) int __cdecl Amb_SetParticles(int enabled) {
    std::lock_guard<std::mutex> guard(g_ambMutex);
    g_amb.particles = enabled ? 1 : 0;
    syncShaderConfigLocked(g_amb);
    return 1;
}

extern "C" __declspec(dllexport) int __cdecl Amb_SetRaindrops(int enabled) {
    std::lock_guard<std::mutex> guard(g_ambMutex);
    g_amb.raindrops = enabled ? 1 : 0;
    syncShaderConfigLocked(g_amb);
    return 1;
}

extern "C" __declspec(dllexport) int __cdecl Amb_SetShader(int enabled) {
    std::lock_guard<std::mutex> guard(g_ambMutex);
    g_amb.shader = enabled ? 1 : 0;
    syncShaderConfigLocked(g_amb);
    return 1;
}

extern "C" __declspec(dllexport) int __cdecl Amb_GetStateJson(char* out, int outSize) {
    AmbState snapshot;
    {
        std::lock_guard<std::mutex> guard(g_ambMutex);
        snapshot = g_amb;
    }

    char weather[32];
    std::snprintf(weather, sizeof(weather), "%s", snapshot.weather.c_str());

    std::string json;
    json.reserve(320);
    json += "{\"weather\":\"";
    json += weather;
    json += "\",\"fogColor\":";
    json += snapshot.fogColorSet ? std::to_string(snapshot.fogColor) : "null";
    json += ",\"fogEnd\":";
    json += snapshot.fogEndSet ? std::to_string(snapshot.fogEnd) : "null";
    json += ",\"brightness\":";
    json += snapshot.brightnessSet ? std::to_string(snapshot.brightness) : "null";
    json += ",\"world\":[";
    for (int slot = 0; slot < 4; ++slot) {
        if (slot > 0) {
            json += ",";
        }
        json += snapshot.worldSet[slot] ? std::to_string(snapshot.world[slot]) : "null";
    }
    json += "],\"particles\":";
    json += snapshot.particles ? "true" : "false";
    json += ",\"raindrops\":";
    json += snapshot.raindrops ? "true" : "false";
    json += ",\"shader\":";
    json += snapshot.shader ? "true" : "false";
    json += "}";

    skybridge::copyToBuffer(json, out, outSize);
    return 1;
}

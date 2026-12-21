#include "fflags/offsets.h"
#include "fflags/config.h"
#include "fflags/utils.h"
#include "fflags/roblox.h"
#include <regex>
#include <fstream>
#include <filesystem>
#include <nlohmann/json.hpp>

namespace fflags {

std::optional<OffsetMap> parse_hpp_offsets(const std::string& hpp_text) {
    std::regex pattern(R"(constexpr\s+uintptr_t\s+(\w+)\s*=\s*(0x[0-9A-Fa-f]+)\s*;)");
    auto begin = std::sregex_iterator(hpp_text.begin(), hpp_text.end(), pattern);
    auto end = std::sregex_iterator();

    if (begin == end) return std::nullopt;

    OffsetMap offsets;
    for (auto it = begin; it != end; ++it) {
        std::string name = (*it)[1].str();
        std::string hex  = (*it)[2].str();
        offsets[name] = std::stoull(hex, nullptr, 16);
    }

    return offsets.empty() ? std::nullopt : std::make_optional(offsets);
}

namespace {

std::optional<OffsetMap> load_from_cache(const std::string& version) {
    auto cache_dir = get_offsets_dir();
    if (!std::filesystem::exists(cache_dir)) return std::nullopt;

    // Try both full and stripped names
    std::vector<std::string> names = {version};
    auto hash = extract_version_hash(version);
    if (hash)
        names.push_back(*hash);

    for (auto& name : names) {
        auto path = cache_dir / (name + ".json");
        if (!std::filesystem::exists(path)) continue;

        try {
            std::ifstream f(path);
            nlohmann::json j;
            f >> j;
            if (j.contains("offsets") && j["offsets"].is_object()) {
                OffsetMap offsets;
                for (auto& [k, v] : j["offsets"].items())
                    offsets[k] = v.get<uintptr_t>();
                if (!offsets.empty()) return offsets;
            }
        } catch (...) {}
    }
    return std::nullopt;
}

void save_to_cache(const std::string& version, const OffsetMap& offsets) {
    auto cache_dir = get_offsets_dir();
    std::error_code ec;
    std::filesystem::create_directories(cache_dir, ec);

    nlohmann::json j;
    j["version"] = version;
    j["offsets"] = nlohmann::json::object();
    for (auto& [k, v] : offsets)
        j["offsets"][k] = v;

    auto path = cache_dir / (version + ".json");
    std::ofstream f(path);
    if (f.is_open()) {
        f << j.dump(4);
    }
}

} // anonymous namespace

std::optional<OffsetMap> fetch_offsets(const std::string& version) {
    // 1. Check local cache
    auto cached = load_from_cache(version);
    if (cached) return cached;

    // 2. Download .hpp from remote
    std::string hpp_url = std::string(OFFSETS_SOURCE_URL) + "/" + version + "/fflags.hpp";
    std::string hpp_text = http_get(hpp_url, 15000);
    if (hpp_text.empty()) return std::nullopt;

    // 3. Parse
    auto offsets = parse_hpp_offsets(hpp_text);
    if (!offsets) return std::nullopt;

    // 4. Cache locally
    save_to_cache(version, *offsets);

    return offsets;
}

} // namespace fflags

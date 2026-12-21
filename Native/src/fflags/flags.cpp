#include "fflags/flags.h"
#include "fflags/config.h"
#include <algorithm>
#include <fstream>
#include <nlohmann/json.hpp>
#include <cstdlib>
#include <filesystem>

namespace fflags {

InjectResult inject_flags(
    ProcessMemory& pm,
    const OffsetMap& offsets,
    const std::unordered_map<std::string, std::string>& flags)
{
    InjectResult result;

    if (!pm.is_attached()) {
        result.errors.push_back("Not connected to Roblox");
        return result;
    }
    if (offsets.empty()) {
        result.errors.push_back("No offsets loaded");
        return result;
    }
    if (flags.empty()) {
        result.errors.push_back("No flags to inject");
        return result;
    }

    for (auto& [name, desired] : flags) {
        std::string clean = clean_flag_prefix(name);

        auto it = offsets.find(clean);
        if (it == offsets.end()) {
            result.failed++;
            result.errors.push_back(name + ": offset not found");
            continue;
        }

        uintptr_t address = pm.base_address() + it->second;

        int32_t val = 0;
        std::string lower = desired;
        std::transform(lower.begin(), lower.end(), lower.begin(), ::tolower);

        if (lower == "true" || lower == "1") val = 1;
        else if (lower == "false" || lower == "0") val = 0;
        else {
            try { val = std::stoi(desired); }
            catch (...) {
                result.failed++;
                result.errors.push_back(name + ": invalid value '" + desired + "'");
                continue;
            }
        }

        auto [ok, err] = pm.write_flag(address, val);
        if (ok) result.success++;
        else {
            result.failed++;
            result.errors.push_back(name + ": " + err);
        }
    }

    if (result.errors.size() > 5) {
        std::string extra = " ... and " + std::to_string(result.errors.size() - 5) + " more";
        result.errors.resize(5);
        result.errors.push_back(extra);
    }

    if (result.success > 0) {
        try {
            const char* local = std::getenv("LOCALAPPDATA");
            if (local) {
                std::filesystem::path dir = std::filesystem::path(local) / "fflags";
                std::filesystem::create_directories(dir);
                std::string path = (dir / "injected_flags.json").string();
                nlohmann::json j;
                j["flags"] = flags;
                j["pid"] = pm.pid();
                std::ofstream ofs(path);
                if (ofs.is_open()) { ofs << j.dump(4); ofs.close(); }
            }
        } catch (...) {}
    }

    return result;
}

} // namespace fflags

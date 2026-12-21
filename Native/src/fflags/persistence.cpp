#include "fflags/persistence.h"
#include "fflags/config.h"
#include <nlohmann/json.hpp>
#include <fstream>
#include <filesystem>

using json = nlohmann::json;

namespace fflags {

void save_flags(const std::unordered_map<std::string, std::string>& flags) {
    auto path = get_flags_file();
    auto dir = path.parent_path();
    if (!std::filesystem::exists(dir))
        std::filesystem::create_directories(dir);

    json j = json::object();
    for (auto& [k, v] : flags)
        j[k] = v;

    auto tmp = path;
    tmp += ".tmp";
    {
        std::ofstream f(tmp);
        if (!f.is_open()) return;
        f << j.dump(4);
    }
    std::error_code ec;
    std::filesystem::rename(tmp, path, ec);
}

std::unordered_map<std::string, std::string> load_flags() {
    std::unordered_map<std::string, std::string> flags;
    auto path = get_flags_file();
    if (!std::filesystem::exists(path)) return flags;

    try {
        std::ifstream f(path);
        if (!f.is_open()) return flags;
        json j;
        f >> j;
        if (j.is_object()) {
            for (auto& [k, v] : j.items())
                flags[k] = v.is_string() ? v.get<std::string>() : v.dump();
        }
    } catch (...) {}
    return flags;
}

} // namespace fflags

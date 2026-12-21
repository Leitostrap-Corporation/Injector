#pragma once

#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <optional>
#include <string>

namespace fflags {

// "version-0123456789abcdef" -> "version-0123456789abcdef"
std::optional<std::string> extract_version_hash(const std::string& name);

// First live RobloxPlayerBeta.exe pid, if any.
std::optional<std::uint32_t> find_roblox_pid();

// Registry-resolved version folder, falling back to a Versions\ scan.
std::optional<std::filesystem::path> find_roblox_version_folder();

// 16 hex chars of the running/installed version folder name.
std::optional<std::string> get_roblox_version_string();

} // namespace fflags
